import {
  Injectable,
  Logger,
  BadRequestException,
  NotFoundException,
  Optional,
  InternalServerErrorException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service.js';
import { VapiService } from '../vapi/vapi.service.js';
import { EmailService } from '../notifications/email.service.js';
import { QaSimulationService } from './qa-simulation.service.js';
import {
  CreateTenantShellDto,
  ConfigureTenantDto,
  UpdateAiConfigDto,
  QaSimulationRequestDto,
  TenantShellResponse,
  DeploymentStatusResponse,
  DeploymentStatus,
  QaSimulationResultDto,
  PreviewTokenResponse,
  TenantPreviewData,
} from './dto/admin-onboarding.dto.js';
import {
  secureRandomString,
  generateSecureTempPassword,
  CHARSETS,
} from '../common/utils/secure-random.js';

@Injectable()
export class AdminOnboardingService {
  private readonly logger = new Logger(AdminOnboardingService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly jwtService: JwtService,
    private readonly qaSimulationService: QaSimulationService,
    @Optional() private readonly vapiService?: VapiService,
    @Optional() private readonly emailService?: EmailService,
  ) {}

  // ===========================================================================
  // CREATE TENANT SHELL
  // ===========================================================================

  /**
   * Creates a tenant shell with an owner user.
   * Sets deploymentStatus to 'draft'. Does NOT provision VAPI or assign phone.
   */
  async createTenantShell(
    dto: CreateTenantShellDto,
  ): Promise<TenantShellResponse> {
    // Check if owner email already exists
    const existingUser = await this.prisma.user.findUnique({
      where: { email: dto.ownerEmail },
    });
    if (existingUser) {
      throw new BadRequestException(
        `A user with email ${dto.ownerEmail} already exists`,
      );
    }

    const subdomain = this.generateSubdomain(dto.businessName);

    // Check subdomain uniqueness
    const existingTenant = await this.prisma.tenant.findFirst({
      where: { subdomain },
    });
    if (existingTenant) {
      throw new BadRequestException(
        `The subdomain "${subdomain}" is already taken`,
      );
    }

    // Generate a temporary password (owner will set their own on first login)
    const tempPassword = this.generateTempPassword();
    const { hashSync } = await import('bcryptjs');
    const passwordHash = hashSync(tempPassword, 10);

    const result = await this.prisma.$transaction(async (tx) => {
      const tenant = await tx.tenant.create({
        data: {
          name: dto.businessName,
          subdomain,
          industryId: dto.industryId || null,
          phoneNumber: dto.phoneNumber || null,
          active: false, // Not active until launched
          settings: {
            deploymentStatus: 'draft' as DeploymentStatus,
            createdByAdmin: true,
            createdAt: new Date().toISOString(),
          } as Prisma.InputJsonValue,
        },
      });

      const user = await tx.user.create({
        data: {
          email: dto.ownerEmail,
          name: dto.ownerName,
          passwordHash,
          role: 'business_owner',
          tenantId: tenant.id,
          active: false, // Will be activated on launch
        },
      });

      return { tenant, user };
    });

    this.logger.log(
      `Admin created tenant shell "${dto.businessName}" (${result.tenant.id}) with owner ${dto.ownerEmail}`,
    );

    return {
      id: result.tenant.id,
      name: result.tenant.name,
      subdomain: result.tenant.subdomain,
      ownerEmail: dto.ownerEmail,
      ownerName: dto.ownerName,
      deploymentStatus: 'draft',
      createdAt: result.tenant.createdAt.toISOString(),
    };
  }

  // ===========================================================================
  // CONFIGURE TENANT
  // ===========================================================================

  /**
   * Updates tenant settings. Only allowed in 'draft' or 'qa_ready' status.
   */
  async configureTenant(
    tenantId: string,
    dto: ConfigureTenantDto,
  ): Promise<{ success: boolean; message: string }> {
    const tenant = await this.getTenantOrThrow(tenantId);
    const currentStatus = this.getDeploymentStatusFromSettings(tenant.settings);

    if (currentStatus !== 'draft' && currentStatus !== 'qa_ready') {
      throw new BadRequestException(
        `Cannot configure tenant in '${currentStatus}' status. Must be 'draft' or 'qa_ready'.`,
      );
    }

    const currentSettings = (tenant.settings as Record<string, unknown>) || {};
    const updatedSettings: Record<string, unknown> = {
      ...currentSettings,
      ...(dto.businessHours !== undefined
        ? { businessHours: dto.businessHours }
        : {}),
      ...(dto.timezone !== undefined ? { timezone: dto.timezone } : {}),
      ...(dto.language !== undefined ? { language: dto.language } : {}),
      ...(dto.tone !== undefined ? { tone: dto.tone } : {}),
      ...(dto.greeting !== undefined ? { greeting: dto.greeting } : {}),
      ...(dto.transferNumber !== undefined
        ? { transferNumber: dto.transferNumber }
        : {}),
      ...(dto.escalationRules !== undefined
        ? { escalationRules: dto.escalationRules }
        : {}),
      ...(dto.toolToggles !== undefined
        ? { toolToggles: dto.toolToggles }
        : {}),
      ...(dto.website !== undefined ? { website: dto.website } : {}),
      ...(dto.address !== undefined ? { address: dto.address } : {}),
      configuredAt: new Date().toISOString(),
    };

    await this.prisma.tenant.update({
      where: { id: tenantId },
      data: { settings: updatedSettings as Prisma.InputJsonValue },
    });

    this.logger.log(`Admin configured tenant ${tenantId}`);

    return { success: true, message: 'Tenant configuration updated' };
  }

  // ===========================================================================
  // PROVISION AI ASSISTANT
  // ===========================================================================

  /**
   * Provisions VAPI assistant and optionally imports phone number.
   * Transitions deploymentStatus from 'draft' to 'qa_ready'.
   * Idempotent: if already provisioned, updates instead.
   */
  async provisionAiAssistant(
    tenantId: string,
  ): Promise<{ success: boolean; assistantId: string | null; message: string }> {
    if (!this.vapiService || !this.vapiService.isConfigured()) {
      throw new BadRequestException(
        'VAPI service is not configured. Cannot provision AI assistant.',
      );
    }

    const tenant = await this.getTenantOrThrow(tenantId);
    const settings = (tenant.settings as Record<string, unknown>) || {};

    const baseUrl =
      this.configService.get<string>('VAPI_SERVER_URL') ||
      this.configService.get<string>('WEBHOOK_BASE_URL') ||
      this.configService.get<string>('API_BASE_URL');

    if (!baseUrl) {
      throw new BadRequestException(
        'Server URL not configured. Please set API_BASE_URL, WEBHOOK_BASE_URL, or VAPI_SERVER_URL environment variable.',
      );
    }

    const serverUrl = baseUrl.includes('/api/vapi/webhook') ? baseUrl : baseUrl + '/api/vapi/webhook';

    let assistantId = tenant.vapiAssistantId;

    if (assistantId) {
      // Update existing assistant
      await this.vapiService.updateAssistant(assistantId, {
        name: tenant.name,
      });
      this.logger.log(`Updated existing VAPI assistant ${assistantId} for tenant ${tenantId}`);
    } else {
      // Create new assistant
      const assistantConfig = await this.vapiService.buildAssistantConfig(
        tenant.name,
        {
          greeting: settings.greeting as string | undefined,
          voiceId: (settings.voiceSettings as Record<string, unknown>)?.voiceId as string | undefined,
          transferNumber: settings.transferNumber as string | undefined,
          businessHours: settings.businessHours
            ? JSON.stringify(settings.businessHours)
            : undefined,
          tone: settings.tone as string | undefined,
        },
        serverUrl,
        (settings.language as string) || null,
        tenantId,
      );

      assistantId = await this.vapiService.createAssistant(assistantConfig);
      this.logger.log(`Created VAPI assistant ${assistantId} for tenant ${tenantId}`);
    }

    // Import phone number to VAPI if available
    let vapiPhoneNumberId = tenant.vapiPhoneNumberId;
    if (tenant.phoneNumber && !vapiPhoneNumberId) {
      const twilioSid = this.configService.get<string>('TWILIO_ACCOUNT_SID', '');
      const twilioToken = this.configService.get<string>('TWILIO_AUTH_TOKEN', '');

      if (twilioSid && twilioToken) {
        try {
          const vapiPhone = await this.vapiService.importTwilioNumber(
            twilioSid,
            twilioToken,
            tenant.phoneNumber,
            assistantId,
          );
          vapiPhoneNumberId = vapiPhone.id;
          this.logger.log(
            `Imported phone ${tenant.phoneNumber} to VAPI as ${vapiPhoneNumberId}`,
          );
        } catch (error) {
          this.logger.error(`Failed to import phone to VAPI: ${error}`);
        }
      }
    }

    // Update tenant with VAPI IDs and transition to qa_ready
    const updatedSettings = {
      ...settings,
      deploymentStatus: 'qa_ready' as DeploymentStatus,
      provisionedAt: new Date().toISOString(),
    };

    await this.prisma.tenant.update({
      where: { id: tenantId },
      data: {
        vapiAssistantId: assistantId,
        ...(vapiPhoneNumberId ? { vapiPhoneNumberId } : {}),
        voiceProvider: 'vapi',
        settings: updatedSettings as Prisma.InputJsonValue,
      },
    });

    return {
      success: true,
      assistantId,
      message: 'AI assistant provisioned successfully',
    };
  }

  // ===========================================================================
  // UPDATE AI ASSISTANT CONFIG
  // ===========================================================================

  /**
   * Updates VAPI assistant config (system prompt, voice, tools).
   */
  async updateAiAssistant(
    tenantId: string,
    dto: UpdateAiConfigDto,
  ): Promise<{ success: boolean; message: string }> {
    const tenant = await this.getTenantOrThrow(tenantId);

    if (!tenant.vapiAssistantId) {
      throw new BadRequestException(
        'Tenant does not have a provisioned AI assistant. Provision first.',
      );
    }

    if (!this.vapiService || !this.vapiService.isConfigured()) {
      throw new BadRequestException('VAPI service is not configured');
    }

    const updates: Record<string, unknown> = {};
    if (dto.systemPromptOverride) {
      updates.firstMessage = dto.systemPromptOverride;
    }
    if (dto.voiceId) {
      updates.voice = { voiceId: dto.voiceId, ...(dto.voiceSettings || {}) };
    }

    if (Object.keys(updates).length > 0) {
      await this.vapiService.updateAssistant(tenant.vapiAssistantId, updates);
    }

    // Store tool toggles in tenant settings
    if (dto.toolsEnabled) {
      const settings = (tenant.settings as Record<string, unknown>) || {};
      settings.toolsEnabled = dto.toolsEnabled;
      await this.prisma.tenant.update({
        where: { id: tenantId },
        data: { settings: settings as Prisma.InputJsonValue },
      });
    }

    this.logger.log(`Admin updated AI config for tenant ${tenantId}`);

    return { success: true, message: 'AI assistant configuration updated' };
  }

  // ===========================================================================
  // RUN QA SIMULATION
  // ===========================================================================

  /**
   * Runs call simulation scenarios against the tenant's AI config.
   */
  async runQaSimulation(
    tenantId: string,
    dto: QaSimulationRequestDto,
  ): Promise<QaSimulationResultDto> {
    await this.getTenantOrThrow(tenantId);

    return this.qaSimulationService.runScenarios(
      tenantId,
      dto.scenarioIds,
      dto.accuracyThreshold || 85,
    );
  }

  // ===========================================================================
  // GENERATE PREVIEW TOKEN
  // ===========================================================================

  /**
   * Creates a short-lived JWT (72h) for business owner to preview the setup.
   * Sets deploymentStatus to 'preview'.
   */
  async generatePreviewToken(
    tenantId: string,
  ): Promise<PreviewTokenResponse> {
    const tenant = await this.getTenantOrThrow(tenantId);
    const settings = (tenant.settings as Record<string, unknown>) || {};

    const token = this.jwtService.sign(
      {
        tenantId,
        purpose: 'preview',
      },
      {
        expiresIn: '72h',
        audience: 'preview',
      },
    );

    const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString();

    // Transition to preview status
    settings.deploymentStatus = 'preview' as DeploymentStatus;
    settings.previewGeneratedAt = new Date().toISOString();

    await this.prisma.tenant.update({
      where: { id: tenantId },
      data: { settings: settings as Prisma.InputJsonValue },
    });

    const dashboardUrl = this.configService.get<string>('BUSINESS_DASHBOARD_URL');
    const isProduction = process.env['NODE_ENV'] === 'production';

    if (!dashboardUrl && isProduction) {
      this.logger.error('CRITICAL: BUSINESS_DASHBOARD_URL not configured in production');
      throw new InternalServerErrorException('Server configuration error');
    }

    const finalDashboardUrl = dashboardUrl || 'http://localhost:3002';
    const previewUrl = `${finalDashboardUrl}/preview?token=${token}`;

    this.logger.log(`Generated preview token for tenant ${tenantId}`);

    return { token, expiresAt, previewUrl };
  }

  /**
   * Validates a preview token and returns tenant preview data.
   */
  async getPreviewData(token: string): Promise<TenantPreviewData> {
    let payload: { tenantId: string; purpose: string };
    try {
      payload = this.jwtService.verify(token, { audience: 'preview' });
    } catch {
      throw new BadRequestException('Invalid or expired preview token');
    }

    if (payload.purpose !== 'preview') {
      throw new BadRequestException('Invalid token purpose');
    }

    const tenant = await this.prisma.tenant.findUnique({
      where: { id: payload.tenantId },
      include: {
        _count: { select: { users: true } },
      },
    });

    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    const settings = (tenant.settings as Record<string, unknown>) || {};

    // Fetch services
    const services = await this.prisma.service.findMany({
      where: { tenantId: tenant.id, deletedAt: null },
      select: { id: true, name: true, durationMinutes: true, price: true },
    });

    // Fetch staff count
    const staffCount = await this.prisma.staff.count({
      where: { tenantId: tenant.id, deletedAt: null },
    });

    return {
      tenantId: tenant.id,
      businessName: tenant.name,
      industryId: tenant.industryId,
      phoneNumber: tenant.phoneNumber,
      language: (settings.language as string) || null,
      tone: (settings.tone as string) || null,
      greeting: (settings.greeting as string) || null,
      businessHours: (settings.businessHours as Record<
        string,
        { open: string; close: string }
      >) || null,
      services: services.map((s) => ({
        id: s.id,
        name: s.name,
        duration: s.durationMinutes,
        price: Number(s.price),
      })),
      staffCount,
    };
  }

  // ===========================================================================
  // ACTIVATE TENANT
  // ===========================================================================

  /**
   * Sets deploymentStatus to 'live', marks tenant as active.
   * Sends welcome email to owner.
   */
  async activateTenant(
    tenantId: string,
  ): Promise<{ success: boolean; message: string }> {
    const tenant = await this.getTenantOrThrow(tenantId);
    const settings = (tenant.settings as Record<string, unknown>) || {};

    settings.deploymentStatus = 'live' as DeploymentStatus;
    settings.activatedAt = new Date().toISOString();

    // Find owner user
    const owner = await this.prisma.user.findFirst({
      where: { tenantId, role: 'business_owner' },
    });

    await this.prisma.$transaction(async (tx) => {
      // Activate tenant
      await tx.tenant.update({
        where: { id: tenantId },
        data: {
          active: true,
          settings: settings as Prisma.InputJsonValue,
        },
      });

      // Activate owner user
      if (owner) {
        await tx.user.update({
          where: { id: owner.id },
          data: { active: true },
        });
      }
    });

    // Send welcome email (non-blocking)
    if (owner && this.emailService) {
      try {
        await this.emailService.sendEmail({
          to: [owner.email],
          subject: `Welcome to ${tenant.name} on VecteraAI!`,
          html: `
            <h1>Welcome to VecteraAI!</h1>
            <p>Hi ${owner.name || 'there'},</p>
            <p>Your business <strong>${tenant.name}</strong> is now live on the VecteraAI platform.</p>
            <p>You can log in to your dashboard to manage your appointments, customers, and AI assistant.</p>
            <p>If you have any questions, our support team is here to help.</p>
            <p>Best regards,<br>The VecteraAI Team</p>
          `,
        });
        this.logger.log(`Sent welcome email to ${owner.email}`);
      } catch (error) {
        this.logger.error(`Failed to send welcome email: ${error}`);
      }
    }

    this.logger.log(`Tenant ${tenantId} activated and set to live`);

    return { success: true, message: 'Tenant activated successfully' };
  }

  // ===========================================================================
  // GET DEPLOYMENT STATUS
  // ===========================================================================

  /**
   * Returns current deployment status and checklist.
   */
  async getDeploymentStatus(
    tenantId: string,
  ): Promise<DeploymentStatusResponse> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      include: {
        _count: {
          select: {
            users: true,
            customers: true,
          },
        },
      },
    });

    if (!tenant) {
      throw new NotFoundException(`Tenant ${tenantId} not found`);
    }

    const settings = (tenant.settings as Record<string, unknown>) || {};
    const deploymentStatus = this.getDeploymentStatusFromSettings(settings);

    // Determine checklist
    const hasOwner = await this.prisma.user.findFirst({
      where: { tenantId, role: 'business_owner' },
    });

    const knowledgeCount = await this.prisma.knowledgeDocument.count({
      where: { tenantId },
    });

    return {
      tenantId: tenant.id,
      tenantName: tenant.name,
      deploymentStatus,
      checklist: {
        tenantCreated: true,
        ownerAssigned: !!hasOwner,
        settingsConfigured: !!settings.configuredAt,
        aiProvisioned: !!tenant.vapiAssistantId,
        phoneAssigned: !!tenant.phoneNumber,
        knowledgeSeeded: knowledgeCount > 0,
        qaCompleted: !!settings.qaCompletedAt,
        previewGenerated: !!settings.previewGeneratedAt,
      },
      vapiAssistantId: tenant.vapiAssistantId,
      phoneNumber: tenant.phoneNumber,
      lastUpdated: tenant.updatedAt.toISOString(),
    };
  }

  // ===========================================================================
  // PRIVATE HELPERS
  // ===========================================================================

  private async getTenantOrThrow(tenantId: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
    });
    if (!tenant) {
      throw new NotFoundException(`Tenant ${tenantId} not found`);
    }
    return tenant;
  }

  private getDeploymentStatusFromSettings(
    settings: unknown,
  ): DeploymentStatus {
    const s = settings as Record<string, unknown> | null;
    const status = s?.deploymentStatus as string | undefined;
    if (
      status === 'draft' ||
      status === 'qa_ready' ||
      status === 'preview' ||
      status === 'live'
    ) {
      return status;
    }
    return 'live'; // Legacy tenants without status are assumed live
  }

  private generateSubdomain(businessName: string): string {
    let subdomain = businessName
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 50);

    // Pad with secure random characters if too short
    if (subdomain.length < 3) {
      const paddingNeeded = 3 - subdomain.length;
      subdomain += secureRandomString(paddingNeeded, CHARSETS.ALPHANUMERIC_LOWER);
    }

    return subdomain;
  }

  private generateTempPassword(): string {
    // Use cryptographically secure password generation
    return generateSecureTempPassword(16);
  }
}
