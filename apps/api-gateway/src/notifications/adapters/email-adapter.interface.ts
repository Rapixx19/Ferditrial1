/**
 * Email Adapter Interface
 * Defines the contract for all email provider adapters (Resend, SendGrid, Mailgun, etc.)
 */

/**
 * Standard email payload that adapters must accept
 */
export interface EmailPayload {
  /**
   * Recipient email addresses
   */
  to: string[];

  /**
   * Sender email address
   */
  from: string;

  /**
   * Email subject line
   */
  subject: string;

  /**
   * HTML body content
   */
  html: string;

  /**
   * Plain text body (optional)
   */
  text?: string;

  /**
   * Reply-to email address
   */
  replyTo?: string;

  /**
   * CC recipients
   */
  cc?: string[];

  /**
   * BCC recipients
   */
  bcc?: string[];

  /**
   * Email attachments
   */
  attachments?: EmailAttachment[];

  /**
   * Custom headers
   */
  headers?: Record<string, string>;

  /**
   * Custom metadata/tags for tracking
   */
  metadata?: Record<string, unknown>;
}

/**
 * Email attachment structure
 */
export interface EmailAttachment {
  /**
   * Filename for the attachment
   */
  filename: string;

  /**
   * Base64-encoded content or raw content
   */
  content: string;

  /**
   * MIME type of the attachment
   */
  contentType?: string;
}

/**
 * Response from email send operation
 */
export interface EmailAdapterResponse {
  /**
   * Whether the operation succeeded
   */
  success: boolean;

  /**
   * Message ID assigned by the provider
   */
  messageId?: string;

  /**
   * Error message if the operation failed
   */
  error?: string;

  /**
   * Raw response from the provider (for debugging)
   */
  rawResponse?: unknown;
}

/**
 * Email provider adapter interface
 * All email adapters must implement this interface
 */
export interface EmailAdapter {
  /**
   * Provider name identifier (e.g., 'resend', 'sendgrid', 'mailgun')
   */
  readonly provider: string;

  /**
   * Check if the adapter is properly configured with credentials
   * @returns true if the adapter has valid credentials
   */
  isConfigured(): boolean;

  /**
   * Send an email using this provider
   * @param payload - Email payload containing all email details
   * @returns Promise resolving to the send result
   */
  sendEmail(payload: EmailPayload): Promise<EmailAdapterResponse>;

  /**
   * Test the connection/credentials with the provider
   * @returns Promise resolving to connection test result
   */
  testConnection(): Promise<{ success: boolean; message: string }>;
}

/**
 * Injection token for the primary email adapter
 */
export const PRIMARY_EMAIL_ADAPTER = 'PRIMARY_EMAIL_ADAPTER';

/**
 * Injection token for the fallback email adapter
 */
export const FALLBACK_EMAIL_ADAPTER = 'FALLBACK_EMAIL_ADAPTER';
