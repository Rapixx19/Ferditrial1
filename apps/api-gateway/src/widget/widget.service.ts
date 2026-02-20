/**
 * apps/api-gateway/src/widget/widget.service.ts
 *
 * Purpose: Core widget business logic service
 * Responsibilities:
 *   - Handle widget initialization
 *   - Validate tenant and domain
 *   - Manage widget installations
 *   - Coordinate with audit logging
 */

import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { WidgetTokenService } from './services/widget-token.service.js';
import { WidgetConfigService } from './services/widget-config.service.js';
import { isAllowedDomain, validateDomainList } from './utils/validate-domain.util.js';
import type {
  WidgetInitResponseDto,
  UpdateWidgetInstallationDto,
  WidgetInstallationResponseDto,
} from './dto/widget.dto.js';
import { AuditAction, AuditResource } from '../audit/dto/audit.dto.js';

/** Audit resource for widget operations */
const WIDGET_RESOURCE = AuditResource.WIDGET;
import { ConfigService } from '@nestjs/config';

/**
 * Service handling all widget-related operations.
 */
@Injectable()
export class WidgetService {
  private readonly logger = new Logger(WidgetService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly widgetTokenService: WidgetTokenService,
    private readonly widgetConfigService: WidgetConfigService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Initializes a widget session for a tenant.
   *
   * Security flow:
   * 1. Validate tenant exists
   * 2. Load widget installation
   * 3. Verify widget is active
   * 4. Validate origin against allowed domains
   * 5. Generate signed session token
   * 6. Return token and configuration
   *
   * @param tenantId - The tenant ID requesting widget init
   * @param origin - The Origin header from the request
   * @param ipAddress - Client IP for audit logging
   * @param userAgent - User agent for audit logging
   * @returns Widget init response with token and config
   */
  async initializeWidget(
    tenantId: string,
    origin: string | undefined,
    ipAddress: string | undefined,
    userAgent: string | undefined,
  ): Promise<WidgetInitResponseDto> {
    // Step 1: Validate tenant exists
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        id: true,
        name: true,
        active: true,
        settings: true,
      },
    });

    if (!tenant) {
      this.logWidgetInitAttempt(tenantId, origin, 'tenant_not_found', ipAddress, userAgent);
      throw new NotFoundException('Tenant not found');
    }

    if (!tenant.active) {
      this.logWidgetInitAttempt(tenantId, origin, 'tenant_inactive', ipAddress, userAgent);
      throw new ForbiddenException('Tenant is not active');
    }

    // Step 2: Load widget installation
    const installation = await this.prisma.widgetInstallation.findUnique({
      where: { tenantId },
    });

    if (!installation) {
      this.logWidgetInitAttempt(tenantId, origin, 'no_installation', ipAddress, userAgent);
      throw new NotFoundException('Widget not configured for this tenant');
    }

    // Step 3: Verify widget is active
    if (!installation.isActive) {
      this.logWidgetInitAttempt(tenantId, origin, 'widget_inactive', ipAddress, userAgent);
      throw new ForbiddenException('Widget is currently disabled');
    }

    // Step 4: Validate origin against allowed domains
    const domainValidation = isAllowedDomain(origin, installation.allowedDomains);
    if (!domainValidation.valid) {
      this.logWidgetInitAttempt(
        tenantId,
        origin,
        'invalid_domain',
        ipAddress,
        userAgent,
        domainValidation.error,
      );
      this.logger.warn(
        `Widget init rejected for tenant ${tenantId}: ${domainValidation.error} (origin: ${origin})`,
      );
      throw new ForbiddenException('Domain not allowed');
    }

    // Step 5: Generate signed session token
    const sessionId = this.widgetTokenService.generateSessionId();
    const token = this.widgetTokenService.signWidgetToken(tenantId, sessionId, origin as string);

    // Step 6: Build configuration
    const config = this.widgetConfigService.getWidgetConfig(
      {
        id: tenant.id,
        name: tenant.name,
        settings: (tenant.settings as Record<string, unknown>) || {},
      },
      {
        theme: installation.theme,
        settings: (installation.settings as Record<string, unknown>) || {},
      },
    );

    // Log successful init
    this.logWidgetInitAttempt(tenantId, origin, 'success', ipAddress, userAgent);

    this.logger.log(
      `Widget initialized for tenant ${tenantId} from ${domainValidation.hostname}, session ${sessionId.substring(0, 8)}...`,
    );

    return {
      token,
      config,
    };
  }

  /**
   * Gets widget installation for a tenant (dashboard use).
   */
  async getWidgetInstallation(tenantId: string): Promise<WidgetInstallationResponseDto | null> {
    const installation = await this.prisma.widgetInstallation.findUnique({
      where: { tenantId },
    });

    if (!installation) {
      return null;
    }

    return this.mapInstallationToResponse(installation);
  }

  /**
   * Creates or updates widget installation for a tenant.
   */
  async upsertWidgetInstallation(
    tenantId: string,
    dto: UpdateWidgetInstallationDto,
    userId: string,
  ): Promise<WidgetInstallationResponseDto> {
    // Validate domains if provided
    if (dto.allowedDomains && dto.allowedDomains.length > 0) {
      const domainErrors = validateDomainList(dto.allowedDomains);
      if (domainErrors.length > 0) {
        throw new BadRequestException(
          `Invalid domains: ${domainErrors.map((e) => `${e.domain} (${e.error})`).join(', ')}`,
        );
      }
    }

    const existing = await this.prisma.widgetInstallation.findUnique({
      where: { tenantId },
    });

    let installation;

    if (existing) {
      // Update existing
      installation = await this.prisma.widgetInstallation.update({
        where: { tenantId },
        data: {
          allowedDomains: dto.allowedDomains ?? existing.allowedDomains,
          isActive: dto.isActive ?? existing.isActive,
          theme: dto.theme ?? existing.theme,
        },
      });

      this.logger.log(`Widget installation updated for tenant ${tenantId} by user ${userId}`);
    } else {
      // Create new
      installation = await this.prisma.widgetInstallation.create({
        data: {
          tenantId,
          allowedDomains: dto.allowedDomains || [],
          isActive: dto.isActive ?? true,
          theme: dto.theme || 'light',
        },
      });

      this.logger.log(`Widget installation created for tenant ${tenantId} by user ${userId}`);
    }

    // Audit log
    await this.auditService.create({
      tenantId,
      userId,
      action: existing ? AuditAction.UPDATE : AuditAction.CREATE,
      resource: WIDGET_RESOURCE,
      resourceId: installation.id,
      requestPath: '/api/widget/installation',
      requestMethod: existing ? 'PATCH' : 'POST',
      responseStatus: 200,
    });

    return this.mapInstallationToResponse(installation);
  }

  /**
   * Maps installation to response DTO.
   */
  private mapInstallationToResponse(
    installation: {
      id: string;
      tenantId: string;
      allowedDomains: string[];
      isActive: boolean;
      theme: string;
      settings: unknown;
      createdAt: Date;
      updatedAt: Date;
    },
  ): WidgetInstallationResponseDto {
    const apiUrl = this.configService.get<string>('API_BASE_URL', 'http://localhost:3000');

    return {
      id: installation.id,
      tenantId: installation.tenantId,
      allowedDomains: installation.allowedDomains,
      isActive: installation.isActive,
      theme: installation.theme,
      settings: (installation.settings as Record<string, unknown>) || {},
      embedScript: `<script async src="${apiUrl}/widget.js" data-restaurant-id="${installation.tenantId}"></script>`,
      createdAt: installation.createdAt,
      updatedAt: installation.updatedAt,
    };
  }

  /**
   * Logs widget initialization attempts for audit trail.
   */
  private logWidgetInitAttempt(
    tenantId: string,
    origin: string | undefined,
    status: string,
    ipAddress: string | undefined,
    userAgent: string | undefined,
    errorMessage?: string,
  ): void {
    // Use createImmediate for security-relevant events
    this.auditService.createImmediate({
      tenantId,
      action: AuditAction.READ,
      resource: WIDGET_RESOURCE,
      requestPath: '/widget/init',
      requestMethod: 'POST',
      responseStatus: status === 'success' ? 200 : 403,
      ipAddress: ipAddress || null,
      userAgent: userAgent || null,
      errorMessage: errorMessage || null,
      metadata: {
        event: 'widget_init',
        status,
        origin: origin || 'unknown',
      },
    });
  }
}
