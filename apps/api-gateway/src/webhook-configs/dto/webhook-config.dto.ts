import {
  IsString,
  IsOptional,
  IsBoolean,
  IsArray,
  IsNumber,
  Min,
  Max,
  MaxLength,
  IsUrl,
} from 'class-validator';
import { IsHttpsUrl } from '../../common/validators/url.validator.js';
import { IsSSRFSafeUrl } from '../../common/validators/ssrf-protection.validator.js';

export class CreateWebhookConfigDto {
  @IsUrl({}, { message: 'url must be a valid URL' })
  @IsHttpsUrl({ message: 'url must use HTTPS in production environment' })
  @IsSSRFSafeUrl({ message: 'url must not point to internal/private addresses' })
  url!: string;

  @IsArray()
  @IsString({ each: true })
  events!: string[];

  @IsOptional()
  @IsString()
  @MaxLength(255)
  secret?: string;

  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(10)
  retryCount?: number;
}

export class UpdateWebhookConfigDto {
  @IsOptional()
  @IsUrl({}, { message: 'url must be a valid URL' })
  @IsHttpsUrl({ message: 'url must use HTTPS in production environment' })
  @IsSSRFSafeUrl({ message: 'url must not point to internal/private addresses' })
  url?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  events?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(255)
  secret?: string;

  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(10)
  retryCount?: number;
}

export interface WebhookConfigResponse {
  id: string;
  tenantId: string;
  url: string;
  events: string[];
  hasSecret: boolean;
  active: boolean;
  retryCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface WebhookConfigListResponse {
  data: WebhookConfigResponse[];
  total: number;
  page: number;
  limit: number;
}

// Available webhook events
export const WEBHOOK_EVENTS = [
  'call.started',
  'call.ended',
  'appointment.created',
  'appointment.updated',
  'appointment.cancelled',
  'appointment.confirmed',
  'appointment.completed',
  'appointment.no_show',
  'customer.created',
  'customer.updated',
  'message.received',
  'message.sent',
] as const;

export type WebhookEvent = (typeof WEBHOOK_EVENTS)[number];
