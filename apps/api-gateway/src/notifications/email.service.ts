import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  SendEmailDto,
  EmailSendResult,
  EmailRetryConfig,
  EmailLogEntry,
  EmailTemplateType,
} from './dto/email.dto.js';
import { EmailAdapter, EmailPayload } from './adapters/email-adapter.interface.js';
import { ResendAdapter } from './adapters/resend.adapter.js';
import { SendGridAdapter } from './adapters/sendgrid.adapter.js';
import { MailgunAdapter } from './adapters/mailgun.adapter.js';
import { getEmailTemplate, renderTemplate } from './templates/email-templates.js';
import { generateSecureLogId } from '../common/utils/secure-random.js';

/**
 * Email Service
 *
 * Provides email sending capabilities with support for multiple providers,
 * automatic failover, retry logic, and template-based emails.
 *
 * Features:
 * - Multiple provider support (Resend, SendGrid, Mailgun)
 * - Automatic failover to backup providers
 * - Exponential backoff retry logic
 * - Template-based emails for common use cases
 * - Comprehensive logging
 *
 * @example
 * // Simple email
 * await emailService.sendEmail({
 *   to: ['user@example.com'],
 *   from: 'noreply@company.com',
 *   subject: 'Hello',
 *   html: '<p>Hello World</p>',
 * });
 *
 * // Template-based email
 * await emailService.sendTemplateEmail(
 *   EmailTemplateType.APPOINTMENT_CONFIRMATION,
 *   ['user@example.com'],
 *   { customerName: 'John', appointmentDate: '2024-01-15', ... }
 * );
 */
@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly adapters: EmailAdapter[] = [];
  private readonly emailLogs: EmailLogEntry[] = [];
  private readonly defaultFrom: string;
  private readonly retryConfig: EmailRetryConfig;

  constructor(
    private readonly configService: ConfigService,
    private readonly resendAdapter: ResendAdapter,
    private readonly sendGridAdapter: SendGridAdapter,
    private readonly mailgunAdapter: MailgunAdapter,
  ) {
    // Initialize adapters in priority order
    this.initializeAdapters();

    // Default sender address
    this.defaultFrom =
      this.configService.get<string>('EMAIL_DEFAULT_FROM') || 'noreply@example.com';

    // Retry configuration
    this.retryConfig = {
      maxRetries: parseInt(this.configService.get<string>('EMAIL_MAX_RETRIES') || '3', 10),
      initialDelayMs: parseInt(
        this.configService.get<string>('EMAIL_RETRY_DELAY_MS') || '1000',
        10,
      ),
      backoffMultiplier: parseFloat(
        this.configService.get<string>('EMAIL_BACKOFF_MULTIPLIER') || '2',
      ),
      maxDelayMs: parseInt(this.configService.get<string>('EMAIL_MAX_DELAY_MS') || '30000', 10),
    };

    this.logger.log(`Email service initialized with ${this.adapters.length} adapter(s)`);
  }

  /**
   * Initialize email adapters in priority order
   * Only configured adapters are added to the active list
   */
  private initializeAdapters(): void {
    // Resend is primary
    if (this.resendAdapter.isConfigured()) {
      this.adapters.push(this.resendAdapter);
      this.logger.log('Resend adapter added as primary');
    }

    // SendGrid is first fallback
    if (this.sendGridAdapter.isConfigured()) {
      this.adapters.push(this.sendGridAdapter);
      this.logger.log('SendGrid adapter added as fallback');
    }

    // Mailgun is second fallback
    if (this.mailgunAdapter.isConfigured()) {
      this.adapters.push(this.mailgunAdapter);
      this.logger.log('Mailgun adapter added as fallback');
    }

    if (this.adapters.length === 0) {
      this.logger.warn('No email adapters configured - email sending disabled');
    }
  }

  /**
   * Check if the email service is configured and ready to send emails
   */
  isConfigured(): boolean {
    return this.adapters.length > 0;
  }

  /**
   * Get the list of available providers
   */
  getAvailableProviders(): string[] {
    return this.adapters.map((adapter) => adapter.provider);
  }

  /**
   * Send an email with automatic retry and failover
   *
   * @param dto - Email data transfer object
   * @returns Send result with success status and message ID
   */
  async sendEmail(dto: SendEmailDto): Promise<EmailSendResult> {
    if (!this.isConfigured()) {
      this.logger.warn('Email sending skipped - no adapters configured');
      return {
        success: false,
        provider: 'none',
        error: 'No email providers configured',
        timestamp: new Date(),
        retryCount: 0,
      };
    }

    // Process template if specified
    let html = dto.html;
    let text = dto.text;
    let subject = dto.subject;

    if (dto.templateId && dto.templateId !== EmailTemplateType.CUSTOM) {
      const processed = this.processTemplate(dto.templateId, dto.templateData || {}, dto.subject);
      html = processed.html;
      text = processed.text;
      subject = processed.subject;
    }

    // Build the payload
    const payload: EmailPayload = {
      to: dto.to,
      from: dto.from || this.defaultFrom,
      subject,
      html,
      text,
      replyTo: dto.replyTo,
      cc: dto.cc,
      bcc: dto.bcc,
      attachments: dto.attachments?.map((a) => ({
        filename: a.filename,
        content: a.content,
        contentType: a.contentType,
      })),
      headers: dto.headers,
      metadata: dto.metadata,
    };

    // Create log entry
    const logEntry: EmailLogEntry = {
      id: this.generateId(),
      to: dto.to,
      from: payload.from,
      subject,
      templateId: dto.templateId,
      provider: '',
      status: 'pending',
      retryCount: 0,
      createdAt: new Date(),
      metadata: dto.metadata,
    };

    // Attempt to send with retries and failover
    const result = await this.sendWithRetryAndFailover(payload, logEntry);

    // Update and store log
    logEntry.status = result.success ? 'sent' : 'failed';
    logEntry.messageId = result.messageId;
    logEntry.error = result.error;
    logEntry.retryCount = result.retryCount;
    logEntry.sentAt = result.success ? new Date() : undefined;
    logEntry.provider = result.provider;

    this.storeLog(logEntry);

    return result;
  }

  /**
   * Send a template-based email
   *
   * @param templateType - Type of email template to use
   * @param to - Recipient email address(es)
   * @param data - Template variables
   * @param options - Additional email options
   */
  async sendTemplateEmail(
    templateType: EmailTemplateType,
    to: string | string[],
    data: Record<string, unknown>,
    options: {
      from?: string;
      subject?: string;
      replyTo?: string;
      cc?: string[];
      bcc?: string[];
      metadata?: Record<string, unknown>;
    } = {},
  ): Promise<EmailSendResult> {
    const recipients = Array.isArray(to) ? to : [to];

    // Add recipient email to template data
    const templateData = {
      ...data,
      recipientEmail: recipients[0],
    };

    const processed = this.processTemplate(templateType, templateData, options.subject);

    return this.sendEmail({
      to: recipients,
      from: options.from || this.defaultFrom,
      subject: processed.subject,
      html: processed.html,
      text: processed.text,
      templateId: templateType,
      templateData,
      replyTo: options.replyTo,
      cc: options.cc,
      bcc: options.bcc,
      metadata: options.metadata,
    });
  }

  /**
   * Send appointment confirmation email
   */
  async sendAppointmentConfirmation(
    to: string,
    data: {
      customerName: string;
      serviceName: string;
      appointmentDate: string;
      appointmentTime: string;
      duration: string;
      locationName: string;
      locationAddress: string;
      staffName?: string;
      confirmationLink?: string;
      companyName?: string;
    },
  ): Promise<EmailSendResult> {
    return this.sendTemplateEmail(EmailTemplateType.APPOINTMENT_CONFIRMATION, to, data);
  }

  /**
   * Send appointment reminder email
   */
  async sendAppointmentReminder(
    to: string,
    data: {
      customerName: string;
      serviceName: string;
      appointmentDate: string;
      appointmentTime: string;
      locationName: string;
      locationAddress: string;
      reminderTimeframe: string;
      specialInstructions?: string;
      companyName?: string;
    },
  ): Promise<EmailSendResult> {
    return this.sendTemplateEmail(EmailTemplateType.APPOINTMENT_REMINDER, to, data);
  }

  /**
   * Send password reset email
   */
  async sendPasswordReset(
    to: string,
    data: {
      userName: string;
      resetLink: string;
      expirationTime?: string;
      companyName?: string;
    },
  ): Promise<EmailSendResult> {
    return this.sendTemplateEmail(EmailTemplateType.PASSWORD_RESET, to, data);
  }

  /**
   * Send welcome email
   */
  async sendWelcomeEmail(
    to: string,
    data: {
      userName: string;
      dashboardLink?: string;
      supportEmail?: string;
      companyName?: string;
    },
  ): Promise<EmailSendResult> {
    return this.sendTemplateEmail(EmailTemplateType.WELCOME, to, data);
  }

  /**
   * Send email verification email
   */
  async sendVerificationEmail(
    to: string,
    data: {
      userName: string;
      verificationLink: string;
      expirationTime?: string;
      companyName?: string;
    },
  ): Promise<EmailSendResult> {
    return this.sendTemplateEmail(EmailTemplateType.EMAIL_VERIFICATION, to, data);
  }

  /**
   * Process a template with provided data
   */
  private processTemplate(
    templateType: EmailTemplateType,
    data: Record<string, unknown>,
    customSubject?: string,
  ): { html: string; text: string; subject: string } {
    const template = getEmailTemplate(templateType);

    if (!template) {
      throw new Error(`Unknown email template type: ${templateType}`);
    }

    // Merge default variables with provided data
    const variables = {
      ...template.defaultVariables,
      ...data,
    };

    // Validate required variables
    const missing = template.requiredVariables.filter(
      (v) => variables[v] === undefined || variables[v] === null,
    );

    if (missing.length > 0) {
      this.logger.warn(`Missing template variables for ${templateType}: ${missing.join(', ')}`);
    }

    return {
      html: renderTemplate(template.htmlTemplate, variables),
      text: renderTemplate(template.textTemplate, variables),
      subject: customSubject || renderTemplate(template.defaultSubject, variables),
    };
  }

  /**
   * Send email with retry logic and provider failover
   */
  private async sendWithRetryAndFailover(
    payload: EmailPayload,
    _logEntry: EmailLogEntry,
  ): Promise<EmailSendResult> {
    let lastError: string | undefined;
    let totalRetries = 0;

    for (const adapter of this.adapters) {
      let retryCount = 0;
      let delay = this.retryConfig.initialDelayMs;

      while (retryCount <= this.retryConfig.maxRetries) {
        try {
          const result = await adapter.sendEmail(payload);

          if (result.success) {
            this.logger.log(
              `Email sent successfully via ${adapter.provider} (attempt ${retryCount + 1})`,
            );
            return {
              success: true,
              messageId: result.messageId,
              provider: adapter.provider,
              timestamp: new Date(),
              retryCount: totalRetries,
            };
          }

          lastError = result.error;
          this.logger.warn(
            `Email send failed via ${adapter.provider} (attempt ${retryCount + 1}): ${result.error}`,
          );
        } catch (error) {
          lastError = error instanceof Error ? error.message : 'Unknown error';
          this.logger.error(
            `Email send error via ${adapter.provider} (attempt ${retryCount + 1}): ${lastError}`,
          );
        }

        retryCount++;
        totalRetries++;

        if (retryCount <= this.retryConfig.maxRetries) {
          await this.sleep(delay);
          delay = Math.min(delay * this.retryConfig.backoffMultiplier, this.retryConfig.maxDelayMs);
        }
      }

      // Move to next provider
      this.logger.warn(`All retries exhausted for ${adapter.provider}, trying next provider...`);
    }

    this.logger.error(`Failed to send email after trying all providers`);
    return {
      success: false,
      provider: this.adapters[0]?.provider || 'none',
      error: lastError || 'All providers failed',
      timestamp: new Date(),
      retryCount: totalRetries,
    };
  }

  /**
   * Sleep for specified milliseconds
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Generate a unique ID for log entries using cryptographically secure random
   */
  private generateId(): string {
    return generateSecureLogId('email');
  }

  /**
   * Store email log entry
   * In production, this would persist to a database
   */
  private storeLog(entry: EmailLogEntry): void {
    this.emailLogs.push(entry);

    // Keep only last 1000 logs in memory
    if (this.emailLogs.length > 1000) {
      this.emailLogs.shift();
    }

    this.logger.log(
      `Email ${entry.status}: ${entry.id} to ${entry.to.join(', ')} via ${entry.provider}`,
    );
  }

  /**
   * Get recent email logs
   * @param limit - Maximum number of logs to return
   */
  getRecentLogs(limit = 100): EmailLogEntry[] {
    return this.emailLogs.slice(-limit).reverse();
  }

  /**
   * Get a specific email log by ID
   */
  getLogById(id: string): EmailLogEntry | undefined {
    return this.emailLogs.find((log) => log.id === id);
  }

  /**
   * Test all configured email providers
   */
  async testProviders(): Promise<Array<{ provider: string; success: boolean; message: string }>> {
    const results: Array<{ provider: string; success: boolean; message: string }> = [];

    for (const adapter of this.adapters) {
      const result = await adapter.testConnection();
      results.push({
        provider: adapter.provider,
        ...result,
      });
    }

    return results;
  }
}
