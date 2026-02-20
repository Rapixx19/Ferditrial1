import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EmailAdapter, EmailPayload, EmailAdapterResponse } from './email-adapter.interface.js';

/**
 * SendGrid API response structure
 */
interface SendGridErrorResponse {
  errors?: Array<{
    message: string;
    field?: string;
  }>;
}

/**
 * SendGrid Email Adapter
 *
 * Fallback email provider adapter using SendGrid's API.
 * SendGrid is a reliable, enterprise-grade email service.
 *
 * Required environment variables:
 * - SENDGRID_API_KEY: Your SendGrid API key
 *
 * @see https://docs.sendgrid.com/api-reference/mail-send/mail-send
 */
@Injectable()
export class SendGridAdapter implements EmailAdapter {
  private readonly logger = new Logger(SendGridAdapter.name);
  readonly provider = 'sendgrid';
  private readonly apiKey: string | undefined;
  private readonly baseUrl = 'https://api.sendgrid.com/v3';

  constructor(private readonly configService: ConfigService) {
    this.apiKey = this.configService.get<string>('SENDGRID_API_KEY');

    if (this.apiKey) {
      this.logger.log('SendGrid adapter initialized');
    } else {
      this.logger.warn('SendGrid API key not configured - adapter disabled');
    }
  }

  /**
   * Check if SendGrid is properly configured
   */
  isConfigured(): boolean {
    return !!this.apiKey;
  }

  /**
   * Send an email via SendGrid
   * @param payload - Email payload
   * @returns Send result with message ID or error
   */
  async sendEmail(payload: EmailPayload): Promise<EmailAdapterResponse> {
    if (!this.apiKey) {
      return {
        success: false,
        error: 'SendGrid API key not configured',
      };
    }

    try {
      const requestBody = this.buildRequestBody(payload);

      const response = await fetch(`${this.baseUrl}/mail/send`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify(requestBody),
      });

      // SendGrid returns 202 Accepted on success with no body
      if (response.status === 202) {
        // Extract message ID from headers
        const messageId = response.headers.get('x-message-id');
        this.logger.log(`Email sent via SendGrid: ${messageId || 'accepted'}`);
        return {
          success: true,
          messageId: messageId || undefined,
        };
      }

      // Handle error responses
      let errorMessage = `HTTP ${response.status}: ${response.statusText}`;
      try {
        const data = (await response.json()) as SendGridErrorResponse;
        if (data.errors && data.errors.length > 0) {
          errorMessage = data.errors.map((e) => e.message).join(', ');
        }
      } catch {
        // Response might not be JSON
      }

      this.logger.error(`SendGrid send failed: ${errorMessage}`);
      return {
        success: false,
        error: errorMessage,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(`SendGrid send error: ${errorMessage}`);
      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  /**
   * Test SendGrid API connection
   */
  async testConnection(): Promise<{ success: boolean; message: string }> {
    if (!this.apiKey) {
      return {
        success: false,
        message: 'SendGrid API key not configured',
      };
    }

    try {
      // Use the scopes endpoint to verify credentials
      const response = await fetch(`${this.baseUrl}/scopes`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
        },
      });

      if (response.ok) {
        return {
          success: true,
          message: 'Successfully connected to SendGrid',
        };
      }

      return {
        success: false,
        message: `SendGrid connection failed: HTTP ${response.status}`,
      };
    } catch (error) {
      return {
        success: false,
        message: `SendGrid connection error: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }

  /**
   * Build the request body for SendGrid API
   * SendGrid uses a different format than other providers
   */
  private buildRequestBody(payload: EmailPayload): Record<string, unknown> {
    const personalizations: Record<string, unknown> = {
      to: payload.to.map((email) => ({ email })),
    };

    if (payload.cc && payload.cc.length > 0) {
      personalizations.cc = payload.cc.map((email) => ({ email }));
    }

    if (payload.bcc && payload.bcc.length > 0) {
      personalizations.bcc = payload.bcc.map((email) => ({ email }));
    }

    const content: Array<{ type: string; value: string }> = [];

    if (payload.text) {
      content.push({ type: 'text/plain', value: payload.text });
    }

    content.push({ type: 'text/html', value: payload.html });

    const body: Record<string, unknown> = {
      personalizations: [personalizations],
      from: this.parseEmailAddress(payload.from),
      subject: payload.subject,
      content,
    };

    if (payload.replyTo) {
      body.reply_to = this.parseEmailAddress(payload.replyTo);
    }

    if (payload.attachments && payload.attachments.length > 0) {
      body.attachments = payload.attachments.map((att) => ({
        filename: att.filename,
        content: att.content,
        type: att.contentType || 'application/octet-stream',
        disposition: 'attachment',
      }));
    }

    if (payload.headers) {
      body.headers = payload.headers;
    }

    if (payload.metadata) {
      body.custom_args = payload.metadata;
    }

    return body;
  }

  /**
   * Parse email address which may include a display name
   * e.g., "John Doe <john@example.com>" or just "john@example.com"
   */
  private parseEmailAddress(email: string): { email: string; name?: string } {
    const match = email.match(/^(.+?)\s*<(.+?)>$/);
    if (match) {
      return {
        name: match[1].trim(),
        email: match[2].trim(),
      };
    }
    return { email };
  }
}
