import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EmailAdapter, EmailPayload, EmailAdapterResponse } from './email-adapter.interface.js';

/**
 * Resend API response structure
 */
interface ResendResponse {
  id?: string;
  error?: {
    message: string;
    name: string;
  };
}

/**
 * Resend Email Adapter
 *
 * Primary email provider adapter using Resend's API.
 * Resend provides excellent deliverability and a developer-friendly API.
 *
 * Required environment variables:
 * - RESEND_API_KEY: Your Resend API key
 *
 * @see https://resend.com/docs/api-reference/emails/send-email
 */
@Injectable()
export class ResendAdapter implements EmailAdapter {
  private readonly logger = new Logger(ResendAdapter.name);
  readonly provider = 'resend';
  private readonly apiKey: string | undefined;
  private readonly baseUrl = 'https://api.resend.com';

  constructor(private readonly configService: ConfigService) {
    this.apiKey = this.configService.get<string>('RESEND_API_KEY');

    if (this.apiKey) {
      this.logger.log('Resend adapter initialized');
    } else {
      this.logger.warn('Resend API key not configured - adapter disabled');
    }
  }

  /**
   * Check if Resend is properly configured
   */
  isConfigured(): boolean {
    return !!this.apiKey;
  }

  /**
   * Send an email via Resend
   * @param payload - Email payload
   * @returns Send result with message ID or error
   */
  async sendEmail(payload: EmailPayload): Promise<EmailAdapterResponse> {
    if (!this.apiKey) {
      return {
        success: false,
        error: 'Resend API key not configured',
      };
    }

    try {
      const requestBody = this.buildRequestBody(payload);

      const response = await fetch(`${this.baseUrl}/emails`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify(requestBody),
      });

      const data = (await response.json()) as ResendResponse;

      if (!response.ok || data.error) {
        const errorMessage =
          data.error?.message || `HTTP ${response.status}: ${response.statusText}`;
        this.logger.error(`Resend send failed: ${errorMessage}`);
        return {
          success: false,
          error: errorMessage,
          rawResponse: data,
        };
      }

      this.logger.log(`Email sent via Resend: ${data.id}`);
      return {
        success: true,
        messageId: data.id,
        rawResponse: data,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(`Resend send error: ${errorMessage}`);
      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  /**
   * Test Resend API connection
   */
  async testConnection(): Promise<{ success: boolean; message: string }> {
    if (!this.apiKey) {
      return {
        success: false,
        message: 'Resend API key not configured',
      };
    }

    try {
      // Use the API keys endpoint to verify credentials
      const response = await fetch(`${this.baseUrl}/api-keys`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
        },
      });

      if (response.ok) {
        return {
          success: true,
          message: 'Successfully connected to Resend',
        };
      }

      return {
        success: false,
        message: `Resend connection failed: HTTP ${response.status}`,
      };
    } catch (error) {
      return {
        success: false,
        message: `Resend connection error: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }

  /**
   * Build the request body for Resend API
   */
  private buildRequestBody(payload: EmailPayload): Record<string, unknown> {
    const body: Record<string, unknown> = {
      from: payload.from,
      to: payload.to,
      subject: payload.subject,
      html: payload.html,
    };

    if (payload.text) {
      body.text = payload.text;
    }

    if (payload.replyTo) {
      body.reply_to = payload.replyTo;
    }

    if (payload.cc && payload.cc.length > 0) {
      body.cc = payload.cc;
    }

    if (payload.bcc && payload.bcc.length > 0) {
      body.bcc = payload.bcc;
    }

    if (payload.attachments && payload.attachments.length > 0) {
      body.attachments = payload.attachments.map((att) => ({
        filename: att.filename,
        content: att.content,
        type: att.contentType,
      }));
    }

    if (payload.headers) {
      body.headers = payload.headers;
    }

    if (payload.metadata) {
      body.tags = Object.entries(payload.metadata).map(([name, value]) => ({
        name,
        value: String(value),
      }));
    }

    return body;
  }
}
