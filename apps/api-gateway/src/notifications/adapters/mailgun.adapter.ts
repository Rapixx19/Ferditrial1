import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EmailAdapter, EmailPayload, EmailAdapterResponse } from './email-adapter.interface.js';

/**
 * Mailgun API response structure
 */
interface MailgunResponse {
  id?: string;
  message?: string;
}

/**
 * Mailgun Email Adapter
 *
 * Alternative email provider adapter using Mailgun's API.
 * Mailgun provides powerful email APIs and detailed analytics.
 *
 * Required environment variables:
 * - MAILGUN_API_KEY: Your Mailgun API key
 * - MAILGUN_DOMAIN: Your Mailgun sending domain
 * - MAILGUN_REGION: Optional - 'eu' for EU region, defaults to US
 *
 * @see https://documentation.mailgun.com/en/latest/api-sending-messages.html
 */
@Injectable()
export class MailgunAdapter implements EmailAdapter {
  private readonly logger = new Logger(MailgunAdapter.name);
  readonly provider = 'mailgun';
  private readonly apiKey: string | undefined;
  private readonly domain: string | undefined;
  private readonly baseUrl: string;

  constructor(private readonly configService: ConfigService) {
    this.apiKey = this.configService.get<string>('MAILGUN_API_KEY');
    this.domain = this.configService.get<string>('MAILGUN_DOMAIN');
    const region = this.configService.get<string>('MAILGUN_REGION');

    // Use EU endpoint if region is 'eu'
    this.baseUrl = region === 'eu' ? 'https://api.eu.mailgun.net/v3' : 'https://api.mailgun.net/v3';

    if (this.apiKey && this.domain) {
      this.logger.log('Mailgun adapter initialized');
    } else {
      this.logger.warn('Mailgun credentials not configured - adapter disabled');
    }
  }

  /**
   * Check if Mailgun is properly configured
   */
  isConfigured(): boolean {
    return !!(this.apiKey && this.domain);
  }

  /**
   * Send an email via Mailgun
   * @param payload - Email payload
   * @returns Send result with message ID or error
   */
  async sendEmail(payload: EmailPayload): Promise<EmailAdapterResponse> {
    if (!this.apiKey || !this.domain) {
      return {
        success: false,
        error: 'Mailgun credentials not configured',
      };
    }

    try {
      const formData = this.buildFormData(payload);
      const authHeader = Buffer.from(`api:${this.apiKey}`).toString('base64');

      const response = await fetch(`${this.baseUrl}/${this.domain}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
        },
        body: formData,
      });

      const data = (await response.json()) as MailgunResponse;

      if (!response.ok) {
        const errorMessage = data.message || `HTTP ${response.status}: ${response.statusText}`;
        this.logger.error(`Mailgun send failed: ${errorMessage}`);
        return {
          success: false,
          error: errorMessage,
          rawResponse: data,
        };
      }

      this.logger.log(`Email sent via Mailgun: ${data.id}`);
      return {
        success: true,
        messageId: data.id,
        rawResponse: data,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(`Mailgun send error: ${errorMessage}`);
      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  /**
   * Test Mailgun API connection
   */
  async testConnection(): Promise<{ success: boolean; message: string }> {
    if (!this.apiKey || !this.domain) {
      return {
        success: false,
        message: 'Mailgun credentials not configured',
      };
    }

    try {
      const authHeader = Buffer.from(`api:${this.apiKey}`).toString('base64');

      const response = await fetch(`${this.baseUrl}/domains/${this.domain}`, {
        method: 'GET',
        headers: {
          Authorization: `Basic ${authHeader}`,
        },
      });

      if (response.ok) {
        return {
          success: true,
          message: 'Successfully connected to Mailgun',
        };
      }

      return {
        success: false,
        message: `Mailgun connection failed: HTTP ${response.status}`,
      };
    } catch (error) {
      return {
        success: false,
        message: `Mailgun connection error: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }

  /**
   * Build FormData for Mailgun API
   * Mailgun uses multipart/form-data format
   */
  private buildFormData(payload: EmailPayload): FormData {
    const formData = new FormData();

    formData.append('from', payload.from);
    formData.append('subject', payload.subject);
    formData.append('html', payload.html);

    // Handle multiple recipients
    for (const to of payload.to) {
      formData.append('to', to);
    }

    if (payload.text) {
      formData.append('text', payload.text);
    }

    if (payload.replyTo) {
      formData.append('h:Reply-To', payload.replyTo);
    }

    if (payload.cc && payload.cc.length > 0) {
      for (const cc of payload.cc) {
        formData.append('cc', cc);
      }
    }

    if (payload.bcc && payload.bcc.length > 0) {
      for (const bcc of payload.bcc) {
        formData.append('bcc', bcc);
      }
    }

    // Add custom headers
    if (payload.headers) {
      for (const [key, value] of Object.entries(payload.headers)) {
        formData.append(`h:${key}`, value);
      }
    }

    // Add metadata as custom variables
    if (payload.metadata) {
      for (const [key, value] of Object.entries(payload.metadata)) {
        formData.append(`v:${key}`, String(value));
      }
    }

    // Note: Attachments in Mailgun require Blob/File objects
    // For simplicity, we're skipping base64-encoded attachment conversion
    // In production, you'd want to handle this properly

    return formData;
  }
}
