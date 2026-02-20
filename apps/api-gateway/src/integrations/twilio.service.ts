import { Injectable, Logger, BadRequestException, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import twilio from 'twilio';
import { SmsResult, BulkSmsResult } from './dto/sms.dto.js';
import { WhatsAppResult } from './dto/whatsapp.dto.js';
import { E164_PHONE_REGEX } from '../common/validators/phone.validator.js';
import { IntegrationRateLimiterService, RateLimitExceededError } from './integration-rate-limiter.service.js';

/**
 * Error messages for missing Twilio credentials
 */
export const TWILIO_CREDENTIAL_ERRORS = {
  SMS_NO_CREDENTIALS: 'Twilio SMS not configured. Please configure Twilio credentials (Account SID and Auth Token) in settings.',
  SMS_NO_PHONE_NUMBER: 'Twilio SMS phone number not configured. Please configure a Twilio phone number in settings.',
  SMS_NO_TENANT_CREDENTIALS: 'Twilio SMS not configured for this tenant. Please configure Twilio credentials in settings or contact your administrator.',
  WHATSAPP_NO_CREDENTIALS: 'Twilio WhatsApp not configured. Please configure Twilio credentials (Account SID and Auth Token) in settings.',
  WHATSAPP_NO_PHONE_NUMBER: 'Twilio WhatsApp phone number not configured. Please configure a WhatsApp-enabled Twilio phone number in settings.',
  WHATSAPP_NO_TENANT_CREDENTIALS: 'Twilio WhatsApp not configured for this tenant. Please configure Twilio credentials in settings or contact your administrator.',
} as const;

/**
 * Result of credential validation
 */
export interface TwilioCredentialValidationResult {
  isValid: boolean;
  hasClient: boolean;
  hasPhoneNumber: boolean;
  usingTenantCredentials: boolean;
  errorMessage?: string;
}

/**
 * Tenant-specific Twilio credentials stored in tenant.settings
 */
export interface TenantTwilioSettings {
  twilioAccountSid?: string;
  twilioAuthToken?: string;
  twilioPhoneNumber?: string;
  twilioWhatsAppNumber?: string;
}

@Injectable()
export class TwilioService {
  private readonly logger = new Logger(TwilioService.name);
  private client: twilio.Twilio | null = null;
  private readonly phoneNumber: string | undefined;
  private readonly whatsAppNumber: string | undefined;
  private readonly accountSid: string | undefined;
  private readonly authToken: string | undefined;
  private readonly webhookBaseUrl: string | undefined;

  constructor(
    private readonly configService: ConfigService,
    @Optional() private readonly rateLimiter?: IntegrationRateLimiterService,
  ) {
    this.accountSid = this.configService.get<string>('TWILIO_ACCOUNT_SID');
    this.authToken = this.configService.get<string>('TWILIO_AUTH_TOKEN');
    this.phoneNumber = this.configService.get<string>('TWILIO_PHONE_NUMBER');
    this.whatsAppNumber = this.configService.get<string>('TWILIO_WHATSAPP_NUMBER');
    this.webhookBaseUrl = this.configService.get<string>('WEBHOOK_BASE_URL');

    if (this.accountSid && this.authToken) {
      this.client = twilio(this.accountSid, this.authToken);
      this.logger.log('Twilio client initialized');
    } else {
      this.logger.warn('Twilio credentials not configured');
    }
  }

  isConfigured(): boolean {
    return !!this.client;
  }

  /**
   * Get a Twilio client - either tenant-specific or default
   */
  private getClient(tenantSettings?: TenantTwilioSettings): twilio.Twilio | null {
    // If tenant has their own Twilio credentials, use those
    if (tenantSettings?.twilioAccountSid && tenantSettings?.twilioAuthToken) {
      return twilio(tenantSettings.twilioAccountSid, tenantSettings.twilioAuthToken);
    }
    // Fall back to default client
    return this.client;
  }

  /**
   * Get the 'from' phone number - tenant-specific or default
   */
  private getFromNumber(from?: string, tenantSettings?: TenantTwilioSettings): string | undefined {
    return from || tenantSettings?.twilioPhoneNumber || this.phoneNumber;
  }

  /**
   * Get the 'from' WhatsApp number - tenant-specific or default
   */
  private getWhatsAppFromNumber(
    from?: string,
    tenantSettings?: TenantTwilioSettings,
  ): string | undefined {
    return from || tenantSettings?.twilioWhatsAppNumber || this.whatsAppNumber || this.phoneNumber;
  }

  /**
   * Validate E.164 phone number format
   */
  private validateE164(phoneNumber: string): boolean {
    return E164_PHONE_REGEX.test(phoneNumber);
  }

  /**
   * Validate Twilio credentials are properly configured for SMS or WhatsApp
   * Throws BadRequestException if credentials are missing or incomplete
   *
   * @param type - 'sms' or 'whatsapp'
   * @param tenantSettings - Optional tenant-specific Twilio settings
   * @param from - Optional explicit 'from' number override
   * @throws BadRequestException with descriptive error message if validation fails
   */
  validateTwilioCredentials(
    type: 'sms' | 'whatsapp',
    tenantSettings?: TenantTwilioSettings,
    from?: string,
  ): void {
    const validation = this.checkTwilioCredentials(type, tenantSettings, from);

    if (!validation.isValid && validation.errorMessage) {
      throw new BadRequestException(validation.errorMessage);
    }
  }

  /**
   * Check Twilio credentials without throwing an exception
   * Returns a validation result object with details about the configuration
   *
   * @param type - 'sms' or 'whatsapp'
   * @param tenantSettings - Optional tenant-specific Twilio settings
   * @param from - Optional explicit 'from' number override
   * @returns TwilioCredentialValidationResult with validation details
   */
  checkTwilioCredentials(
    type: 'sms' | 'whatsapp',
    tenantSettings?: TenantTwilioSettings,
    from?: string,
  ): TwilioCredentialValidationResult {
    const hasTenantCredentials = !!(
      tenantSettings?.twilioAccountSid &&
      tenantSettings?.twilioAuthToken
    );
    const hasGlobalCredentials = !!(this.accountSid && this.authToken);
    const hasClient = hasTenantCredentials || hasGlobalCredentials;

    // Determine which phone number to use based on type
    let hasPhoneNumber: boolean;
    if (type === 'sms') {
      hasPhoneNumber = !!(
        from ||
        tenantSettings?.twilioPhoneNumber ||
        this.phoneNumber
      );
    } else {
      hasPhoneNumber = !!(
        from ||
        tenantSettings?.twilioWhatsAppNumber ||
        this.whatsAppNumber ||
        tenantSettings?.twilioPhoneNumber ||
        this.phoneNumber
      );
    }

    // Determine appropriate error message based on configuration state
    let errorMessage: string | undefined;

    if (!hasClient) {
      // No credentials at all
      if (tenantSettings) {
        // Tenant settings were provided but no credentials anywhere
        errorMessage = type === 'sms'
          ? TWILIO_CREDENTIAL_ERRORS.SMS_NO_TENANT_CREDENTIALS
          : TWILIO_CREDENTIAL_ERRORS.WHATSAPP_NO_TENANT_CREDENTIALS;
      } else {
        // No tenant settings and no global credentials
        errorMessage = type === 'sms'
          ? TWILIO_CREDENTIAL_ERRORS.SMS_NO_CREDENTIALS
          : TWILIO_CREDENTIAL_ERRORS.WHATSAPP_NO_CREDENTIALS;
      }
    } else if (!hasPhoneNumber) {
      // Have credentials but no phone number
      errorMessage = type === 'sms'
        ? TWILIO_CREDENTIAL_ERRORS.SMS_NO_PHONE_NUMBER
        : TWILIO_CREDENTIAL_ERRORS.WHATSAPP_NO_PHONE_NUMBER;
    }

    return {
      isValid: hasClient && hasPhoneNumber,
      hasClient,
      hasPhoneNumber,
      usingTenantCredentials: hasTenantCredentials,
      errorMessage,
    };
  }

  // ============================================================================
  // SMS OPERATIONS
  // ============================================================================

  /**
   * Send SMS message with detailed result
   * @param tenantId - Tenant ID for rate limiting (optional but recommended)
   */
  async sendSms(
    to: string,
    body: string,
    from?: string,
    tenantSettings?: TenantTwilioSettings,
    tenantId?: string,
  ): Promise<SmsResult> {
    // Check rate limit if rate limiter is available and tenantId is provided
    if (this.rateLimiter && tenantId) {
      try {
        await this.rateLimiter.checkRateLimit('sms', tenantId);
      } catch (error) {
        if (error instanceof RateLimitExceededError) {
          this.logger.warn(`SMS rate limit exceeded for tenant ${tenantId}`);
          return {
            success: false,
            messageSid: null,
            to,
            from: from || this.phoneNumber || null,
            status: 'failed',
            error: `Rate limit exceeded: ${error.limit} SMS per minute. Retry after ${error.retryAfterSeconds}s`,
          };
        }
        throw error;
      }
    }

    // Validate Twilio credentials before attempting to send
    this.validateTwilioCredentials('sms', tenantSettings, from);

    const client = this.getClient(tenantSettings);
    const fromNumber = this.getFromNumber(from, tenantSettings);

    // Validate phone numbers
    if (!this.validateE164(to)) {
      this.logger.warn(`Invalid 'to' phone number format: ${to}`);
      return {
        success: false,
        messageSid: null,
        to,
        from: fromNumber || null,
        status: 'failed',
        error: 'Invalid phone number format. Must be E.164 format (e.g., +1234567890)',
      };
    }

    if (!client) {
      this.logger.warn('Twilio not configured, skipping SMS');
      return {
        success: false,
        messageSid: null,
        to,
        from: fromNumber || null,
        status: 'failed',
        error: 'Twilio service not configured',
      };
    }

    if (!fromNumber) {
      this.logger.warn('No from number available for SMS');
      return {
        success: false,
        messageSid: null,
        to,
        from: null,
        status: 'failed',
        error: 'No sender phone number configured',
      };
    }

    try {
      // Build message params with optional status callback
      const messageParams: {
        to: string;
        from: string;
        body: string;
        statusCallback?: string;
      } = {
        to,
        from: fromNumber,
        body,
      };

      // Add status callback URL if webhook base URL is configured
      if (this.webhookBaseUrl) {
        messageParams.statusCallback = `${this.webhookBaseUrl}/webhooks/sms/status`;
      }

      const message = await client.messages.create(messageParams);

      this.logger.log(`SMS sent: ${message.sid} to ${to}`);

      return {
        success: true,
        messageSid: message.sid,
        to: message.to,
        from: message.from,
        status: 'queued',
        segments: message.numSegments ? parseInt(message.numSegments, 10) : undefined,
        price: message.price || undefined,
        priceUnit: message.priceUnit || undefined,
      };
    } catch (error: unknown) {
      const twilioError = error as { code?: number; message?: string };
      this.logger.error(`Failed to send SMS to ${to}: ${twilioError.message || error}`);

      return {
        success: false,
        messageSid: null,
        to,
        from: fromNumber,
        status: 'failed',
        error: twilioError.message || 'Unknown error occurred',
        errorCode: twilioError.code,
      };
    }
  }

  /**
   * Send bulk SMS messages
   */
  async sendBulkSms(
    recipients: string[],
    body: string,
    from?: string,
    tenantSettings?: TenantTwilioSettings,
  ): Promise<BulkSmsResult> {
    const results: SmsResult[] = [];
    let successful = 0;
    let failed = 0;

    // Process messages in parallel with a concurrency limit
    const BATCH_SIZE = 10;
    for (let i = 0; i < recipients.length; i += BATCH_SIZE) {
      const batch = recipients.slice(i, i + BATCH_SIZE);
      const batchResults = await Promise.all(
        batch.map(async (recipient) => {
          const result = await this.sendSms(recipient, body, from, tenantSettings);
          if (result.success) {
            successful++;
          } else {
            failed++;
          }
          return result;
        }),
      );
      results.push(...batchResults);
    }

    this.logger.log(
      `Bulk SMS completed: ${successful} successful, ${failed} failed out of ${recipients.length}`,
    );

    return {
      totalRequested: recipients.length,
      successful,
      failed,
      results,
    };
  }

  // ============================================================================
  // WHATSAPP OPERATIONS
  // ============================================================================

  /**
   * Send WhatsApp message with detailed result
   * @param tenantId - Tenant ID for rate limiting (optional but recommended)
   */
  async sendWhatsApp(
    to: string,
    body: string,
    from?: string,
    tenantSettings?: TenantTwilioSettings,
    mediaUrl?: string,
    tenantId?: string,
  ): Promise<WhatsAppResult> {
    // Check rate limit if rate limiter is available and tenantId is provided
    if (this.rateLimiter && tenantId) {
      try {
        await this.rateLimiter.checkRateLimit('whatsapp', tenantId);
      } catch (error) {
        if (error instanceof RateLimitExceededError) {
          this.logger.warn(`WhatsApp rate limit exceeded for tenant ${tenantId}`);
          return {
            success: false,
            messageSid: null,
            to,
            from: from || this.whatsAppNumber || null,
            status: 'failed',
            error: `Rate limit exceeded: ${error.limit} WhatsApp messages per minute. Retry after ${error.retryAfterSeconds}s`,
          };
        }
        throw error;
      }
    }

    // Validate Twilio credentials before attempting to send
    this.validateTwilioCredentials('whatsapp', tenantSettings, from);

    const client = this.getClient(tenantSettings);
    const fromNumber = this.getWhatsAppFromNumber(from, tenantSettings);

    // Validate phone numbers
    if (!this.validateE164(to)) {
      this.logger.warn(`Invalid 'to' phone number format: ${to}`);
      return {
        success: false,
        messageSid: null,
        to,
        from: fromNumber || null,
        status: 'failed',
        error: 'Invalid phone number format. Must be E.164 format (e.g., +1234567890)',
      };
    }

    if (!client) {
      this.logger.warn('Twilio not configured, skipping WhatsApp message');
      return {
        success: false,
        messageSid: null,
        to,
        from: fromNumber || null,
        status: 'failed',
        error: 'Twilio service not configured',
      };
    }

    if (!fromNumber) {
      this.logger.warn('No from number available for WhatsApp');
      return {
        success: false,
        messageSid: null,
        to,
        from: null,
        status: 'failed',
        error: 'No sender phone number configured',
      };
    }

    try {
      const messageParams: {
        to: string;
        from: string;
        body: string;
        mediaUrl?: string[];
        statusCallback?: string;
      } = {
        to: `whatsapp:${to}`,
        from: `whatsapp:${fromNumber}`,
        body,
      };

      if (mediaUrl) {
        messageParams.mediaUrl = [mediaUrl];
      }

      // Add status callback URL if webhook base URL is configured
      if (this.webhookBaseUrl) {
        messageParams.statusCallback = `${this.webhookBaseUrl}/webhooks/whatsapp/status`;
      }

      const message = await client.messages.create(messageParams);

      this.logger.log(`WhatsApp message sent: ${message.sid} to ${to}`);

      return {
        success: true,
        messageSid: message.sid,
        to: to,
        from: fromNumber,
        status: 'queued',
      };
    } catch (error: unknown) {
      const twilioError = error as { code?: number; message?: string };
      this.logger.error(`Failed to send WhatsApp to ${to}: ${twilioError.message || error}`);

      return {
        success: false,
        messageSid: null,
        to,
        from: fromNumber,
        status: 'failed',
        error: twilioError.message || 'Unknown error occurred',
        errorCode: twilioError.code,
      };
    }
  }

  // ============================================================================
  // CALL OPERATIONS
  // ============================================================================

  /**
   * Make outbound call
   */
  async makeCall(
    to: string,
    twimlUrl: string,
    from?: string,
    tenantSettings?: TenantTwilioSettings,
  ): Promise<string | null> {
    const client = this.getClient(tenantSettings);
    const fromNumber = this.getFromNumber(from, tenantSettings);

    if (!client) {
      this.logger.warn('Twilio not configured, skipping call');
      return null;
    }

    try {
      const call = await client.calls.create({
        to,
        from: fromNumber || '',
        url: twimlUrl,
      });
      this.logger.log(`Call initiated: ${call.sid}`);
      return call.sid;
    } catch (error) {
      this.logger.error(`Failed to make call: ${error}`);
      return null;
    }
  }

  // ============================================================================
  // RECORDING OPERATIONS
  // ============================================================================

  /**
   * Get call recording
   */
  async getRecording(callSid: string, tenantSettings?: TenantTwilioSettings): Promise<unknown[]> {
    const client = this.getClient(tenantSettings);

    if (!client) {
      return [];
    }

    try {
      const recordings = await client.recordings.list({ callSid });
      return recordings;
    } catch (error) {
      this.logger.error(`Failed to get recordings: ${error}`);
      return [];
    }
  }

  // ============================================================================
  // MESSAGE STATUS
  // ============================================================================

  /**
   * Get message status
   */
  async getMessageStatus(
    messageSid: string,
    tenantSettings?: TenantTwilioSettings,
  ): Promise<{ status: string; errorCode?: number; errorMessage?: string } | null> {
    const client = this.getClient(tenantSettings);

    if (!client) {
      return null;
    }

    try {
      const message = await client.messages(messageSid).fetch();
      return {
        status: message.status,
        errorCode: message.errorCode || undefined,
        errorMessage: message.errorMessage || undefined,
      };
    } catch (error) {
      this.logger.error(`Failed to get message status: ${error}`);
      return null;
    }
  }

  // ============================================================================
  // WEBHOOK VALIDATION
  // ============================================================================

  /**
   * Validate Twilio webhook signature
   */
  validateWebhookSignature(
    signature: string,
    url: string,
    params: Record<string, string>,
    tenantSettings?: TenantTwilioSettings,
  ): boolean {
    const authToken = tenantSettings?.twilioAuthToken || this.authToken;
    if (!authToken) {
      return false;
    }

    return twilio.validateRequest(authToken, signature, url, params);
  }
}
