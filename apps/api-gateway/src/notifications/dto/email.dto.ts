import 'reflect-metadata';
import {
  IsString,
  IsOptional,
  IsEmail,
  IsArray,
  IsObject,
  IsEnum,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

/**
 * Supported email template types for common use cases
 */
export enum EmailTemplateType {
  APPOINTMENT_CONFIRMATION = 'appointment_confirmation',
  APPOINTMENT_REMINDER = 'appointment_reminder',
  PASSWORD_RESET = 'password_reset',
  EMAIL_VERIFICATION = 'email_verification',
  WELCOME = 'welcome',
  CUSTOM = 'custom',
}

/**
 * Email attachment data transfer object
 */
export class EmailAttachmentDto {
  @IsString()
  @MaxLength(255)
  filename!: string;

  @IsString()
  content!: string;

  @IsOptional()
  @IsString()
  contentType?: string;
}

/**
 * DTO for sending emails
 */
export class SendEmailDto {
  /**
   * Recipient email address(es)
   */
  @IsArray()
  @IsEmail({}, { each: true })
  to!: string[];

  /**
   * Sender email address (optional, uses EMAIL_DEFAULT_FROM if not provided)
   */
  @IsOptional()
  @IsEmail()
  from?: string;

  /**
   * Email subject line
   */
  @IsString()
  @MaxLength(998) // RFC 5322 limit
  subject!: string;

  /**
   * HTML body content
   */
  @IsString()
  html!: string;

  /**
   * Plain text body (optional, recommended for accessibility)
   */
  @IsOptional()
  @IsString()
  text?: string;

  /**
   * Optional template ID to use instead of raw HTML
   */
  @IsOptional()
  @IsEnum(EmailTemplateType)
  templateId?: EmailTemplateType;

  /**
   * Template variables for dynamic content
   */
  @IsOptional()
  @IsObject()
  templateData?: Record<string, unknown>;

  /**
   * Reply-to email address
   */
  @IsOptional()
  @IsEmail()
  replyTo?: string;

  /**
   * CC recipients
   */
  @IsOptional()
  @IsArray()
  @IsEmail({}, { each: true })
  cc?: string[];

  /**
   * BCC recipients
   */
  @IsOptional()
  @IsArray()
  @IsEmail({}, { each: true })
  bcc?: string[];

  /**
   * Email attachments
   */
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => EmailAttachmentDto)
  attachments?: EmailAttachmentDto[];

  /**
   * Custom headers
   */
  @IsOptional()
  @IsObject()
  headers?: Record<string, string>;

  /**
   * Custom metadata for tracking
   */
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}

/**
 * DTO for email template configuration
 */
export class EmailTemplateDto {
  /**
   * Template identifier
   */
  @IsEnum(EmailTemplateType)
  type!: EmailTemplateType;

  /**
   * Default subject line for this template
   */
  @IsString()
  @MaxLength(998)
  defaultSubject!: string;

  /**
   * HTML template content with variable placeholders
   */
  @IsString()
  htmlTemplate!: string;

  /**
   * Plain text template content
   */
  @IsOptional()
  @IsString()
  textTemplate?: string;

  /**
   * Required variables for this template
   */
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  requiredVariables?: string[];

  /**
   * Optional variables with default values
   */
  @IsOptional()
  @IsObject()
  defaultVariables?: Record<string, unknown>;
}

/**
 * Response interface for sent emails
 */
export interface EmailSendResult {
  /**
   * Whether the email was sent successfully
   */
  success: boolean;

  /**
   * Message ID from the email provider
   */
  messageId?: string;

  /**
   * Provider used to send the email
   */
  provider: string;

  /**
   * Error message if sending failed
   */
  error?: string;

  /**
   * Timestamp when the email was sent/attempted
   */
  timestamp: Date;

  /**
   * Number of retry attempts made
   */
  retryCount: number;
}

/**
 * Configuration for email retry behavior
 */
export interface EmailRetryConfig {
  /**
   * Maximum number of retry attempts
   */
  maxRetries: number;

  /**
   * Initial delay between retries in milliseconds
   */
  initialDelayMs: number;

  /**
   * Multiplier for exponential backoff
   */
  backoffMultiplier: number;

  /**
   * Maximum delay between retries in milliseconds
   */
  maxDelayMs: number;
}

/**
 * Internal email log entry for tracking
 */
export interface EmailLogEntry {
  id: string;
  to: string[];
  from: string;
  subject: string;
  templateId?: EmailTemplateType;
  provider: string;
  status: 'sent' | 'failed' | 'pending';
  messageId?: string;
  error?: string;
  retryCount: number;
  createdAt: Date;
  sentAt?: Date;
  metadata?: Record<string, unknown>;
}
