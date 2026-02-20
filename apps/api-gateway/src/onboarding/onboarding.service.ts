import { Injectable, BadRequestException, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service.js';
import {
  CompleteOnboardingDto,
  OnboardingStatusResponse,
  OnboardingCompleteResponse,
} from './dto/onboarding.dto.js';
import { PhoneNumbersService } from '../phone-numbers/phone-numbers.service.js';
import { VapiService } from '../vapi/vapi.service.js';
import { IndustriesService } from '../industries/industries.service.js';
import { LocationsService } from '../locations/locations.service.js';
import { secureRandomString, CHARSETS } from '../common/utils/secure-random.js';

/**
 * Service for handling the business onboarding flow.
 *
 * The onboarding flow allows newly registered users to:
 * 1. Create their business (tenant)
 * 2. Become the business owner of that tenant
 * 3. Provision a phone number from the pool
 * 4. Import the phone number into VAPI for call routing
 * 5. Apply industry template settings
 * 6. Create a default location with business hours
 * 7. Seed initial knowledge base from industry defaults
 */
@Injectable()
export class OnboardingService {
  private readonly logger = new Logger(OnboardingService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    @Optional() private readonly phoneNumbersService?: PhoneNumbersService,
    @Optional() private readonly vapiService?: VapiService,
    @Optional() private readonly industriesService?: IndustriesService,
    @Optional() private readonly locationsService?: LocationsService,
  ) {}

  /**
   * Gets the onboarding status for a user.
   * A user needs onboarding if they have no tenant associated.
   *
   * @param userId - The ID of the user
   * @returns Onboarding status with user and tenant info
   */
  async getStatus(userId: string): Promise<OnboardingStatusResponse> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        tenantId: true,
        tenant: {
          select: {
            id: true,
            name: true,
            subdomain: true,
          },
        },
      },
    });

    if (!user) {
      throw new BadRequestException('User not found');
    }

    const needsOnboarding = !user.tenantId;
    const hasCompletedOnboarding = !!user.tenantId;

    return {
      needsOnboarding,
      hasCompletedOnboarding,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        tenantId: user.tenantId,
      },
      tenant: user.tenant
        ? {
            id: user.tenant.id,
            name: user.tenant.name,
            subdomain: user.tenant.subdomain,
          }
        : undefined,
    };
  }

  /**
   * Completes the onboarding flow for a user.
   * Creates a new tenant, assigns the user as the business owner,
   * provisions phone number, imports to VAPI, creates default location,
   * and seeds industry knowledge.
   *
   * @param userId - The ID of the user completing onboarding
   * @param dto - The business/tenant information
   * @returns Completion response with user and tenant details
   * @throws BadRequestException if user already has a tenant
   */
  async completeOnboarding(
    userId: string,
    dto: CompleteOnboardingDto,
  ): Promise<OnboardingCompleteResponse> {
    // Check if user exists and doesn't already have a tenant
    const existingUser = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        tenantId: true,
      },
    });

    if (!existingUser) {
      throw new BadRequestException('User not found');
    }

    if (existingUser.tenantId) {
      throw new BadRequestException(
        'You have already completed onboarding. You are associated with a business.',
      );
    }

    // Generate subdomain if not provided
    const subdomain = dto.subdomain || this.generateSubdomain(dto.businessName);

    // Check if subdomain is already taken
    if (subdomain) {
      const existingTenant = await this.prisma.tenant.findFirst({
        where: { subdomain },
      });

      if (existingTenant) {
        throw new BadRequestException(
          `The subdomain "${subdomain}" is already taken. Please choose a different one.`,
        );
      }
    }

    // Step 1: Look up industry template if selected
    let industrySettings: Record<string, unknown> = {};
    let industryCallFlowConfig: Record<string, unknown> = {};
    if (dto.industryId && this.industriesService) {
      try {
        const industry = await this.industriesService.findOne(dto.industryId);
        industrySettings = industry.defaultSettings || {};
        industryCallFlowConfig = industry.callFlowConfig || {};
        this.logger.log(`Loaded industry template: ${industry.name} (${industry.code})`);
      } catch (error) {
        this.logger.warn(`Failed to load industry template ${dto.industryId}: ${error}`);
      }
    }

    // Build merged tenant settings
    const tenantSettings: Record<string, unknown> = {
      ...industrySettings,
      callFlowConfig: industryCallFlowConfig,
      onboardedAt: new Date().toISOString(),
      onboardedBy: userId,
      ...(dto.businessHours ? { businessHours: dto.businessHours } : {}),
      ...(dto.timezone ? { timezone: dto.timezone } : {}),
      ...(dto.transferNumber ? { transferNumber: dto.transferNumber } : {}),
      ...(dto.language ? { language: dto.language } : {}),
      ...(dto.greeting ? { greeting: dto.greeting } : {}),
      ...(dto.tone ? { tone: dto.tone } : {}),
      ...(dto.email ? { email: dto.email } : {}),
      ...(dto.website ? { website: dto.website } : {}),
    };

    // Step 2: Create tenant and update user in a transaction
    const result = await this.prisma.$transaction(async (tx) => {
      // Create the tenant
      const tenant = await tx.tenant.create({
        data: {
          name: dto.businessName,
          subdomain,
          industryId: dto.industryId || null,
          phoneNumber: dto.phoneNumber || null,
          settings: tenantSettings as Prisma.InputJsonValue,
        },
      });

      // Update the user to be the business owner of this tenant
      const updatedUser = await tx.user.update({
        where: { id: userId },
        data: {
          tenantId: tenant.id,
          role: 'business_owner',
        },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          tenantId: true,
        },
      });

      return { tenant, user: updatedUser };
    });

    const tenantId = result.tenant.id;

    this.logger.log(
      `Onboarding core: User ${existingUser.email} created business "${dto.businessName}" (tenant: ${tenantId})`,
    );

    // Step 3: Post-transaction provisioning (non-blocking for the core flow)
    // These steps run after the tenant is created so they can reference tenantId.
    // Failures here are logged but do not block onboarding completion.

    // 3a. Create default location
    await this.createDefaultLocation(tenantId, dto);

    // 3b. Assign phone number from pool
    const assignedPhone = await this.assignPhoneNumber(tenantId);

    // 3c. Import phone number into VAPI and create assistant
    if (assignedPhone) {
      await this.provisionVapi(tenantId, dto.businessName, tenantSettings, assignedPhone, dto.language);
    }

    // 3d. Seed knowledge base from industry defaults
    if (dto.industryId) {
      await this.seedIndustryKnowledge(tenantId, dto.industryId);
    }

    return {
      success: true,
      message: `Welcome to ${dto.businessName}! Your account is now set up.`,
      user: {
        id: result.user.id,
        email: result.user.email,
        name: result.user.name,
        role: result.user.role,
        tenantId: result.user.tenantId!,
      },
      tenant: {
        id: result.tenant.id,
        name: result.tenant.name,
        subdomain: result.tenant.subdomain,
      },
    };
  }

  // ============================================================================
  // PROVISIONING HELPERS
  // ============================================================================

  /**
   * Creates a default location for the tenant using onboarding data.
   */
  private async createDefaultLocation(
    tenantId: string,
    dto: CompleteOnboardingDto,
  ): Promise<void> {
    if (!this.locationsService) {
      this.logger.warn('LocationsService not available, skipping default location creation');
      return;
    }

    try {
      await this.locationsService.create(tenantId, {
        name: `${dto.businessName} - Main`,
        address: dto.address || undefined,
        timezone: dto.timezone || undefined,
        settings: {
          ...(dto.businessHours ? { businessHours: dto.businessHours } : {}),
          isDefault: true,
        },
      });

      this.logger.log(`Created default location for tenant ${tenantId}`);
    } catch (error) {
      this.logger.error(`Failed to create default location for tenant ${tenantId}: ${error}`);
    }
  }

  /**
   * Assigns an available phone number from the pool to the tenant.
   * Returns the assigned phone number string, or null if none available.
   */
  private async assignPhoneNumber(tenantId: string): Promise<string | null> {
    if (!this.phoneNumbersService) {
      this.logger.warn('PhoneNumbersService not available, skipping phone assignment');
      return null;
    }

    try {
      // Get available voice numbers
      const available = await this.phoneNumbersService.getAvailableNumbers('voice');

      if (!available || available.length === 0) {
        this.logger.warn('No available phone numbers in pool, skipping phone assignment');
        return null;
      }

      // Assign the first available number
      const phoneNumber = available[0].phoneNumber;
      await this.phoneNumbersService.assignNumberToTenant(phoneNumber, tenantId);

      // Update tenant record with the assigned phone number
      await this.prisma.tenant.update({
        where: { id: tenantId },
        data: { phoneNumber },
      });

      this.logger.log(`Assigned phone number ${phoneNumber} to tenant ${tenantId}`);
      return phoneNumber;
    } catch (error) {
      this.logger.error(`Failed to assign phone number to tenant ${tenantId}: ${error}`);
      return null;
    }
  }

  /**
   * Provisions VAPI for the tenant:
   * 1. Creates an AI assistant with tenant/industry settings
   * 2. Imports the assigned Twilio phone number into VAPI
   * 3. Links the assistant to the phone number
   * 4. Stores vapiAssistantId and vapiPhoneNumberId on the tenant
   */
  private async provisionVapi(
    tenantId: string,
    tenantName: string,
    settings: Record<string, unknown>,
    phoneNumber: string,
    lang?: string,
  ): Promise<void> {
    if (!this.vapiService || !this.vapiService.isConfigured()) {
      this.logger.warn('VapiService not available or not configured, skipping VAPI provisioning');
      return;
    }

    try {
      const baseUrl =
        this.configService.get<string>('VAPI_SERVER_URL') ||
        this.configService.get<string>('WEBHOOK_BASE_URL') ||
        this.configService.get<string>('API_BASE_URL');

      if (!baseUrl) {
        this.logger.error('VAPI provisioning failed: API_BASE_URL, WEBHOOK_BASE_URL, or VAPI_SERVER_URL must be configured');
        throw new Error('Server URL not configured for VAPI provisioning');
      }

      const serverUrl = baseUrl.includes('/api/vapi/webhook') ? baseUrl : baseUrl + '/api/vapi/webhook';

      // Build and create assistant
      const voiceSettings = (settings.voiceSettings || {}) as Record<string, unknown>;
      const assistantConfig = await this.vapiService.buildAssistantConfig(
        tenantName,
        {
          greeting: (voiceSettings.greeting || settings.greeting) as string | undefined,
          voiceId: voiceSettings.voiceId as string | undefined,
          transferNumber: settings.transferNumber as string | undefined,
          businessHours: settings.businessHours
            ? JSON.stringify(settings.businessHours)
            : undefined,
          tone: settings.tone as string | undefined,
        },
        serverUrl,
        lang || null,
        tenantId,
      );

      const assistantId = await this.vapiService.createAssistant(assistantConfig);
      this.logger.log(`Created VAPI assistant ${assistantId} for tenant ${tenantId}`);

      // Import Twilio number into VAPI
      const twilioSid = this.configService.get<string>('TWILIO_ACCOUNT_SID', '');
      const twilioToken = this.configService.get<string>('TWILIO_AUTH_TOKEN', '');

      let vapiPhoneNumberId: string | undefined;

      if (twilioSid && twilioToken) {
        const vapiPhone = await this.vapiService.importTwilioNumber(
          twilioSid,
          twilioToken,
          phoneNumber,
          assistantId,
        );
        vapiPhoneNumberId = vapiPhone.id;
        this.logger.log(`Imported phone ${phoneNumber} to VAPI as ${vapiPhoneNumberId}`);
      } else {
        this.logger.warn(
          'Twilio credentials not configured, skipping phone number import to VAPI',
        );
      }

      // Update tenant with VAPI IDs
      await this.prisma.tenant.update({
        where: { id: tenantId },
        data: {
          vapiAssistantId: assistantId,
          ...(vapiPhoneNumberId ? { vapiPhoneNumberId } : {}),
          voiceProvider: 'vapi',
        },
      });

      this.logger.log(`VAPI provisioning complete for tenant ${tenantId}`);
    } catch (error) {
      this.logger.error(`Failed to provision VAPI for tenant ${tenantId}: ${error}`);
    }
  }

  /**
   * Seeds the tenant's knowledge base with industry-specific default entries.
   * Copies IndustryKnowledge entries as KnowledgeDocuments for the tenant.
   */
  private async seedIndustryKnowledge(
    tenantId: string,
    industryId: string,
  ): Promise<void> {
    try {
      // Fetch industry knowledge entries
      const knowledgeEntries = await this.prisma.industryKnowledge.findMany({
        where: { industryId },
      });

      if (knowledgeEntries.length === 0) {
        this.logger.log(`No industry knowledge entries found for industry ${industryId}`);
        return;
      }

      // Create knowledge documents for the tenant from industry defaults
      const docsToCreate = knowledgeEntries.map((entry) => ({
        tenantId,
        industryId,
        title: entry.question || `${entry.category} - ${entry.answer.slice(0, 50)}`,
        type: entry.category === 'faq' ? 'faq' : entry.category,
        extractedText: entry.question
          ? `Q: ${entry.question}\nA: ${entry.answer}`
          : entry.answer,
        active: true,
      }));

      await this.prisma.knowledgeDocument.createMany({
        data: docsToCreate,
      });

      this.logger.log(
        `Seeded ${docsToCreate.length} knowledge documents for tenant ${tenantId} from industry ${industryId}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to seed industry knowledge for tenant ${tenantId}: ${error}`,
      );
    }
  }

  // ============================================================================
  // UTILITY HELPERS
  // ============================================================================

  /**
   * Generates a URL-safe subdomain from a business name.
   * @param businessName - The business name to convert
   * @returns A URL-safe subdomain string
   */
  private generateSubdomain(businessName: string): string {
    let subdomain = businessName
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '') // Remove special characters
      .replace(/\s+/g, '-') // Replace spaces with hyphens
      .replace(/-+/g, '-') // Replace multiple hyphens with single hyphen
      .replace(/^-|-$/g, '') // Remove leading/trailing hyphens
      .slice(0, 50); // Limit length

    // Pad with secure random characters if too short
    if (subdomain.length < 3) {
      const paddingNeeded = 3 - subdomain.length;
      subdomain += secureRandomString(paddingNeeded, CHARSETS.ALPHANUMERIC_LOWER);
    }

    return subdomain;
  }
}
