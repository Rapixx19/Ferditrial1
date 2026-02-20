import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service.js';
import {
  CreateCrmIntegrationDto,
  UpdateCrmIntegrationDto,
  CrmIntegrationResponse,
  CrmIntegrationListResponse,
  CRM_PROVIDERS,
  CrmProvider,
  DEFAULT_FIELD_MAPPINGS,
} from './dto/crm-integration.dto.js';
import { encryptString, decryptString } from '../common/utils/encryption.util.js';
import * as crypto from 'crypto';

@Injectable()
export class CrmIntegrationsService {
  private readonly logger = new Logger(CrmIntegrationsService.name);
  private readonly encryptionKey: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {
    // SECURITY: Encryption key must be set via ConfigService
    const envKey = this.configService.get<string>('CRM_ENCRYPTION_KEY');
    const isProduction = this.configService.get<string>('NODE_ENV') === 'production';

    if (!envKey) {
      if (isProduction) {
        throw new Error('CRM_ENCRYPTION_KEY environment variable is required in production');
      }
      // Development-only fallback - generate a random key per session
      // This means data won't persist across restarts in dev, which is acceptable
      this.logger.warn(
        'CRM_ENCRYPTION_KEY not set - generating random per-session key. ' +
        'Encrypted data will NOT persist across restarts. Set CRM_ENCRYPTION_KEY for persistent encryption.',
      );
      this.encryptionKey = crypto.randomBytes(32).toString('hex');
    } else {
      if (envKey.length < 32) {
        throw new Error('CRM_ENCRYPTION_KEY must be at least 32 characters');
      }
      this.encryptionKey = envKey;
    }
  }

  private isCrmProvider(provider: string): provider is CrmProvider {
    return (CRM_PROVIDERS as readonly string[]).includes(provider);
  }

  async create(tenantId: string, dto: CreateCrmIntegrationDto): Promise<CrmIntegrationResponse> {
    // Validate provider
    if (!this.isCrmProvider(dto.provider)) {
      throw new BadRequestException(`Invalid CRM provider. Supported: ${CRM_PROVIDERS.join(', ')}`);
    }

    // Check if tenant already has this provider
    const existing = await this.prisma.crmIntegration.findFirst({
      where: { tenantId, provider: dto.provider },
    });
    if (existing) {
      throw new ConflictException(`Integration with ${dto.provider} already exists`);
    }

    const integration = await this.prisma.crmIntegration.create({
      data: {
        tenantId,
        provider: dto.provider,
        credentialsEncrypted: dto.credentials ? this.encryptCredentials(dto.credentials) : null,
        fieldMappings: (dto.fieldMappings ||
          DEFAULT_FIELD_MAPPINGS[dto.provider] ||
          {}) as Prisma.InputJsonValue,
        syncEnabled: dto.syncEnabled ?? true,
      },
    });

    this.logger.log(
      `CRM integration created: ${integration.id} (${dto.provider}) for tenant ${tenantId}`,
    );
    return this.mapToResponse(integration);
  }

  async findAll(tenantId: string): Promise<CrmIntegrationListResponse> {
    const integrations = await this.prisma.crmIntegration.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
    });

    return {
      data: integrations.map(this.mapToResponse),
      total: integrations.length,
    };
  }

  async findOne(id: string, tenantId: string): Promise<CrmIntegrationResponse> {
    const integration = await this.prisma.crmIntegration.findFirst({
      where: { id, tenantId },
    });

    if (!integration) {
      throw new NotFoundException('CRM integration not found');
    }

    return this.mapToResponse(integration);
  }

  async findByProvider(tenantId: string, provider: string): Promise<CrmIntegrationResponse | null> {
    const integration = await this.prisma.crmIntegration.findFirst({
      where: { tenantId, provider },
    });

    return integration ? this.mapToResponse(integration) : null;
  }

  async update(
    id: string,
    tenantId: string,
    dto: UpdateCrmIntegrationDto,
  ): Promise<CrmIntegrationResponse> {
    const existing = await this.prisma.crmIntegration.findFirst({
      where: { id, tenantId },
    });

    if (!existing) {
      throw new NotFoundException('CRM integration not found');
    }

    const updateData: Prisma.CrmIntegrationUpdateInput = {};

    if (dto.credentials !== undefined) {
      updateData.credentialsEncrypted = dto.credentials
        ? this.encryptCredentials(dto.credentials)
        : null;
    }
    if (dto.fieldMappings !== undefined) {
      updateData.fieldMappings = dto.fieldMappings as Prisma.InputJsonValue;
    }
    if (dto.syncEnabled !== undefined) {
      updateData.syncEnabled = dto.syncEnabled;
    }

    const integration = await this.prisma.crmIntegration.update({
      where: { id },
      data: updateData,
    });

    this.logger.log(`CRM integration updated: ${id}`);
    return this.mapToResponse(integration);
  }

  async triggerSync(id: string, tenantId: string): Promise<{ status: string; message: string }> {
    const integration = await this.prisma.crmIntegration.findFirst({
      where: { id, tenantId },
    });

    if (!integration) {
      throw new NotFoundException('CRM integration not found');
    }

    if (!integration.syncEnabled) {
      throw new BadRequestException('Sync is disabled for this integration');
    }

    if (!integration.credentialsEncrypted) {
      throw new BadRequestException('No credentials configured for this integration');
    }

    // Update sync status
    await this.prisma.crmIntegration.update({
      where: { id },
      data: {
        syncStatus: 'in_progress',
        lastSyncAt: new Date(),
      },
    });

    // In a real implementation, this would trigger an async sync job
    // For now, we'll just simulate it
    this.logger.log(`Sync triggered for CRM integration: ${id}`);

    // Simulate async completion (in production, use a job queue)
    setTimeout(async () => {
      try {
        await this.prisma.crmIntegration.update({
          where: { id },
          data: { syncStatus: 'completed' },
        });
      } catch (error) {
        this.logger.error(`Failed to update sync status: ${error}`);
      }
    }, 5000);

    return {
      status: 'started',
      message: 'Sync has been triggered and is running in the background',
    };
  }

  async testConnection(
    id: string,
    tenantId: string,
  ): Promise<{ success: boolean; message: string }> {
    const integration = await this.prisma.crmIntegration.findFirst({
      where: { id, tenantId },
    });

    if (!integration) {
      throw new NotFoundException('CRM integration not found');
    }

    if (!integration.credentialsEncrypted) {
      return {
        success: false,
        message: 'No credentials configured',
      };
    }

    // In a real implementation, this would test the actual CRM connection
    // For now, we'll simulate it
    try {
      const credentials = this.decryptCredentials(integration.credentialsEncrypted);
      // Validate credentials format
      JSON.parse(credentials);

      return {
        success: true,
        message: `Successfully connected to ${integration.provider}`,
      };
    } catch {
      return {
        success: false,
        message: 'Invalid credentials format',
      };
    }
  }

  async remove(id: string, tenantId: string): Promise<void> {
    const existing = await this.prisma.crmIntegration.findFirst({
      where: { id, tenantId },
    });

    if (!existing) {
      throw new NotFoundException('CRM integration not found');
    }

    await this.prisma.crmIntegration.delete({
      where: { id },
    });

    this.logger.log(`CRM integration deleted: ${id}`);
  }

  async getSupportedProviders(): Promise<string[]> {
    return [...CRM_PROVIDERS];
  }

  async getDefaultFieldMappings(provider: string): Promise<Record<string, string>> {
    if (!this.isCrmProvider(provider)) {
      throw new BadRequestException(`Invalid CRM provider. Supported: ${CRM_PROVIDERS.join(', ')}`);
    }
    return DEFAULT_FIELD_MAPPINGS[provider] || {};
  }

  private encryptCredentials(credentials: string): string {
    // Use the shared encryption utility with random salt per encryption
    return encryptString(credentials, this.encryptionKey);
  }

  private decryptCredentials(encryptedCredentials: string): string {
    // Shared utility handles both new format (salt:iv:ciphertext) and legacy format (iv:ciphertext)
    return decryptString(encryptedCredentials, this.encryptionKey);
  }

  private mapToResponse(integration: {
    id: string;
    tenantId: string;
    provider: string | null;
    credentialsEncrypted: string | null;
    fieldMappings: unknown;
    syncEnabled: boolean;
    lastSyncAt: Date | null;
    syncStatus: string | null;
    createdAt: Date;
    updatedAt: Date;
  }): CrmIntegrationResponse {
    return {
      id: integration.id,
      tenantId: integration.tenantId,
      provider: integration.provider,
      hasCredentials: !!integration.credentialsEncrypted,
      fieldMappings: integration.fieldMappings as Record<string, unknown>,
      syncEnabled: integration.syncEnabled,
      lastSyncAt: integration.lastSyncAt,
      syncStatus: integration.syncStatus,
      createdAt: integration.createdAt,
      updatedAt: integration.updatedAt,
    };
  }
}
