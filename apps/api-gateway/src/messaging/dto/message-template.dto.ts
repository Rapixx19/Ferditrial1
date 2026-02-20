import 'reflect-metadata';
import {
  IsString,
  IsOptional,
  IsBoolean,
  IsEnum,
  IsArray,
  IsObject,
  MaxLength,
  MinLength,
  ArrayMaxSize,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

/**
 * Template categories for organizing templates
 */
export enum TemplateCategory {
  APPOINTMENT_CONFIRMATION = 'appointment_confirmation',
  APPOINTMENT_REMINDER = 'appointment_reminder',
  APPOINTMENT_CANCELLATION = 'appointment_cancellation',
  APPOINTMENT_RESCHEDULE = 'appointment_reschedule',
  WELCOME = 'welcome',
  FOLLOW_UP = 'follow_up',
  PROMOTIONAL = 'promotional',
  CUSTOM = 'custom',
}

/**
 * Template variable definition
 */
export class TemplateVariableDto {
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  defaultValue?: string;

  @IsOptional()
  @IsBoolean()
  required?: boolean;
}

/**
 * DTO for creating a new message template
 */
export class CreateMessageTemplateDto {
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string;

  @IsEnum(TemplateCategory)
  category!: TemplateCategory;

  @IsString()
  @MinLength(1)
  @MaxLength(4096)
  content!: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => TemplateVariableDto)
  variables?: TemplateVariableDto[];

  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}

/**
 * DTO for updating an existing message template
 */
export class UpdateMessageTemplateDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string;

  @IsOptional()
  @IsEnum(TemplateCategory)
  category?: TemplateCategory;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(4096)
  content?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => TemplateVariableDto)
  variables?: TemplateVariableDto[];

  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}

/**
 * DTO for sending a WhatsApp message using a template
 */
export class SendWhatsAppTemplateDto {
  @IsString()
  templateId!: string;

  @IsString()
  to!: string;

  @IsOptional()
  @IsString()
  from?: string;

  @IsOptional()
  @IsObject()
  variables?: Record<string, string>;

  @IsOptional()
  @IsString()
  mediaUrl?: string;
}

/**
 * DTO for previewing a template with variables
 */
export class PreviewTemplateDto {
  @IsString()
  templateId!: string;

  @IsOptional()
  @IsObject()
  variables?: Record<string, string>;
}

/**
 * Response interface for a message template
 */
export interface MessageTemplateResponse {
  id: string;
  tenantId: string;
  name: string;
  description: string | null;
  category: TemplateCategory;
  content: string;
  variables: TemplateVariableDto[];
  active: boolean;
  metadata: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Response interface for template list
 */
export interface MessageTemplateListResponse {
  data: MessageTemplateResponse[];
  total: number;
  page: number;
  limit: number;
}

/**
 * Response interface for template preview
 */
export interface TemplatePreviewResponse {
  templateId: string;
  templateName: string;
  originalContent: string;
  renderedContent: string;
  missingVariables: string[];
  usedVariables: string[];
}

/**
 * Response interface for sending a templated message
 */
export interface SendTemplateResult {
  success: boolean;
  messageSid: string | null;
  to: string;
  from: string | null;
  status: 'queued' | 'sent' | 'delivered' | 'read' | 'failed';
  templateId: string;
  templateName: string;
  renderedContent: string;
  error?: string;
  errorCode?: number;
}
