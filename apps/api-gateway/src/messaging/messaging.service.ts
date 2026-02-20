import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import {
  TwilioService,
  TenantTwilioSettings,
} from '../integrations/twilio.service.js';
import { SendSmsDto, BulkSmsDto, SmsResult, BulkSmsResult } from '../integrations/dto/sms.dto.js';
import { SendWhatsAppDto, WhatsAppResult } from '../integrations/dto/whatsapp.dto.js';
import { MessageTemplatesService } from './message-templates.service.js';
import {
  SendWhatsAppTemplateDto,
  SendTemplateResult,
  TemplateCategory,
} from './dto/message-template.dto.js';
// Note: Service provides IMessagingService contract via symbol-based DI
// but uses local DTOs for implementation flexibility

@Injectable()
export class MessagingService {
  private readonly logger = new Logger(MessagingService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly twilioService: TwilioService,
    private readonly templateService: MessageTemplatesService,
  ) {}

  /**
   * Get tenant settings including Twilio configuration
   */
  private async getTenantSettings(tenantId: string): Promise<{
    tenant: { id: string; name: string; phoneNumber: string | null; whatsappNumber: string | null };
    twilioSettings: TenantTwilioSettings;
  }> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        id: true,
        name: true,
        phoneNumber: true,
        whatsappNumber: true,
        settings: true,
        active: true,
      },
    });

    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    if (!tenant.active) {
      throw new BadRequestException('Tenant is not active');
    }

    const settings = (tenant.settings || {}) as Record<string, unknown>;

    return {
      tenant: {
        id: tenant.id,
        name: tenant.name,
        phoneNumber: tenant.phoneNumber,
        whatsappNumber: tenant.whatsappNumber,
      },
      twilioSettings: {
        twilioAccountSid: settings.twilioAccountSid as string | undefined,
        twilioAuthToken: settings.twilioAuthToken as string | undefined,
        twilioPhoneNumber:
          (settings.twilioPhoneNumber as string | undefined) || tenant.phoneNumber || undefined,
        twilioWhatsAppNumber:
          (settings.twilioWhatsAppNumber as string | undefined) ||
          tenant.whatsappNumber ||
          undefined,
      },
    };
  }

  /**
   * Log outbound message to database
   */
  private async logOutboundMessage(
    tenantId: string,
    channel: 'sms' | 'whatsapp',
    to: string,
    from: string | null,
    content: string,
    externalMessageId: string | null,
    status: string,
    customerId?: string,
  ): Promise<void> {
    try {
      await this.prisma.message.create({
        data: {
          tenantId,
          customerId: customerId || null,
          channel,
          direction: 'outbound',
          content,
          status,
          externalMessageId,
          metadata: {
            to,
            from,
            sentAt: new Date().toISOString(),
          },
        },
      });
    } catch (error) {
      // Log error but don't fail the main operation
      this.logger.error(`Failed to log outbound message: ${error}`);
    }
  }

  /**
   * Find customer by phone number
   */
  private async findCustomerByPhone(tenantId: string, phone: string): Promise<string | undefined> {
    const customer = await this.prisma.customer.findFirst({
      where: {
        tenantId,
        phone,
      },
      select: { id: true },
    });
    return customer?.id;
  }

  /**
   * Validate Twilio credentials for a tenant before attempting to send messages
   * This provides early validation with tenant-context-aware error messages
   *
   * @param type - 'sms' or 'whatsapp'
   * @param twilioSettings - The tenant's Twilio settings
   * @param from - Optional explicit 'from' number override
   * @throws BadRequestException with descriptive error message if validation fails
   */
  private validateTwilioCredentialsForTenant(
    type: 'sms' | 'whatsapp',
    twilioSettings: TenantTwilioSettings,
    from?: string,
  ): void {
    // Delegate to TwilioService for the actual validation
    // This will throw BadRequestException if credentials are missing
    this.twilioService.validateTwilioCredentials(type, twilioSettings, from);
  }

  /**
   * Send SMS message
   */
  async sendSms(tenantId: string, dto: SendSmsDto): Promise<SmsResult> {
    this.logger.log(`Sending SMS for tenant ${tenantId} to ${dto.to}`);

    const { twilioSettings } = await this.getTenantSettings(tenantId);

    // Validate credentials before attempting to send
    this.validateTwilioCredentialsForTenant('sms', twilioSettings, dto.from);

    const result = await this.twilioService.sendSms(dto.to, dto.body, dto.from, twilioSettings);

    // Find customer by phone number for logging
    const customerId = await this.findCustomerByPhone(tenantId, dto.to);

    // Log the message
    await this.logOutboundMessage(
      tenantId,
      'sms',
      dto.to,
      result.from,
      dto.body,
      result.messageSid,
      result.status,
      customerId,
    );

    return result;
  }

  /**
   * Send WhatsApp message
   */
  async sendWhatsApp(tenantId: string, dto: SendWhatsAppDto): Promise<WhatsAppResult> {
    this.logger.log(`Sending WhatsApp message for tenant ${tenantId} to ${dto.to}`);

    const { twilioSettings } = await this.getTenantSettings(tenantId);

    // Validate credentials before attempting to send
    this.validateTwilioCredentialsForTenant('whatsapp', twilioSettings, dto.from);

    const result = await this.twilioService.sendWhatsApp(
      dto.to,
      dto.body,
      dto.from,
      twilioSettings,
      dto.mediaUrl,
    );

    // Find customer by phone number for logging
    const customerId = await this.findCustomerByPhone(tenantId, dto.to);

    // Log the message
    await this.logOutboundMessage(
      tenantId,
      'whatsapp',
      dto.to,
      result.from,
      dto.body,
      result.messageSid,
      result.status,
      customerId,
    );

    return result;
  }

  /**
   * Send bulk SMS messages
   */
  async sendBulkSms(tenantId: string, dto: BulkSmsDto): Promise<BulkSmsResult> {
    this.logger.log(
      `Sending bulk SMS for tenant ${tenantId} to ${dto.recipients.length} recipients`,
    );

    const { twilioSettings } = await this.getTenantSettings(tenantId);

    // Validate credentials before attempting to send any messages
    // This prevents partial sends where some messages fail due to config issues
    this.validateTwilioCredentialsForTenant('sms', twilioSettings, dto.from);

    const result = await this.twilioService.sendBulkSms(
      dto.recipients,
      dto.body,
      dto.from,
      twilioSettings,
    );

    // Log each message
    for (const smsResult of result.results) {
      const customerId = await this.findCustomerByPhone(tenantId, smsResult.to);
      await this.logOutboundMessage(
        tenantId,
        'sms',
        smsResult.to,
        smsResult.from,
        dto.body,
        smsResult.messageSid,
        smsResult.status,
        customerId,
      );
    }

    return result;
  }

  /**
   * Get message status by SID
   */
  async getMessageStatus(
    tenantId: string,
    messageSid: string,
  ): Promise<{
    status: string;
    errorCode?: number;
    errorMessage?: string;
  } | null> {
    const { twilioSettings } = await this.getTenantSettings(tenantId);
    return this.twilioService.getMessageStatus(messageSid, twilioSettings);
  }

  // ============================================================================
  // TEMPLATE-BASED MESSAGING
  // ============================================================================

  /**
   * Send a WhatsApp message using a template
   */
  async sendWhatsAppWithTemplate(
    tenantId: string,
    dto: SendWhatsAppTemplateDto,
  ): Promise<SendTemplateResult> {
    this.logger.log(
      `Sending templated WhatsApp for tenant ${tenantId} to ${dto.to} using template ${dto.templateId}`,
    );

    const { twilioSettings } = await this.getTenantSettings(tenantId);

    // Validate credentials before attempting to send
    this.validateTwilioCredentialsForTenant('whatsapp', twilioSettings, dto.from);

    // Render the template
    const { template, renderedContent } = await this.templateService.renderById(
      tenantId,
      dto.templateId,
      dto.variables || {},
    );

    // Send via Twilio
    const result = await this.twilioService.sendWhatsApp(
      dto.to,
      renderedContent,
      dto.from,
      twilioSettings,
      dto.mediaUrl,
    );

    // Find customer by phone number for logging
    const customerId = await this.findCustomerByPhone(tenantId, dto.to);

    // Log the message with template reference
    await this.logOutboundTemplateMessage(
      tenantId,
      'whatsapp',
      dto.to,
      result.from,
      renderedContent,
      result.messageSid,
      result.status,
      template.id,
      customerId,
    );

    return {
      success: result.success,
      messageSid: result.messageSid,
      to: result.to,
      from: result.from,
      status: result.status,
      templateId: template.id,
      templateName: template.name,
      renderedContent,
      error: result.error,
      errorCode: result.errorCode,
    };
  }

  /**
   * Send a WhatsApp message using a template by category
   * Useful for automated messages like appointment reminders
   */
  async sendWhatsAppByCategory(
    tenantId: string,
    to: string,
    category: TemplateCategory,
    variables: Record<string, string>,
    from?: string,
    mediaUrl?: string,
  ): Promise<SendTemplateResult> {
    this.logger.log(`Sending WhatsApp by category ${category} for tenant ${tenantId} to ${to}`);

    // Find template by category
    const template = await this.templateService.findByCategory(tenantId, category);

    if (!template) {
      throw new NotFoundException(`No active template found for category: ${category}`);
    }

    return this.sendWhatsAppWithTemplate(tenantId, {
      templateId: template.id,
      to,
      from,
      variables,
      mediaUrl,
    });
  }

  /**
   * Send appointment confirmation message
   */
  async sendAppointmentConfirmation(
    tenantId: string,
    to: string,
    variables: {
      customer_name: string;
      business_name: string;
      appointment_date: string;
      appointment_time: string;
      service_name: string;
      appointment_id: string;
    },
  ): Promise<SendTemplateResult> {
    return this.sendWhatsAppByCategory(
      tenantId,
      to,
      TemplateCategory.APPOINTMENT_CONFIRMATION,
      variables,
    );
  }

  /**
   * Send appointment reminder message
   */
  async sendAppointmentReminder(
    tenantId: string,
    to: string,
    variables: {
      customer_name: string;
      business_name: string;
      appointment_date: string;
      appointment_time: string;
      service_name: string;
    },
  ): Promise<SendTemplateResult> {
    return this.sendWhatsAppByCategory(
      tenantId,
      to,
      TemplateCategory.APPOINTMENT_REMINDER,
      variables,
    );
  }

  /**
   * Send appointment cancellation message
   */
  async sendAppointmentCancellation(
    tenantId: string,
    to: string,
    variables: {
      customer_name: string;
      business_name: string;
      appointment_date: string;
      appointment_time: string;
      service_name: string;
    },
  ): Promise<SendTemplateResult> {
    return this.sendWhatsAppByCategory(
      tenantId,
      to,
      TemplateCategory.APPOINTMENT_CANCELLATION,
      variables,
    );
  }

  /**
   * Log outbound message with template reference to database
   */
  private async logOutboundTemplateMessage(
    tenantId: string,
    channel: 'sms' | 'whatsapp',
    to: string,
    from: string | null,
    content: string,
    externalMessageId: string | null,
    status: string,
    templateId: string,
    customerId?: string,
  ): Promise<void> {
    try {
      await this.prisma.message.create({
        data: {
          tenantId,
          customerId: customerId || null,
          channel,
          direction: 'outbound',
          content,
          status,
          externalMessageId,
          templateId,
          metadata: {
            to,
            from,
            sentAt: new Date().toISOString(),
            templateId,
          },
        },
      });
    } catch (error) {
      // Log error but don't fail the main operation
      this.logger.error(`Failed to log outbound template message: ${error}`);
    }
  }
}
