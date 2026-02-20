import 'reflect-metadata';
import {
  IsString,
  IsOptional,
  IsBoolean,
  IsObject,
  IsNumber,
  Min,
  Max,
  IsArray,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

/**
 * Settings categories for organization
 */
export type SettingsCategory =
  | 'general'
  | 'notifications'
  | 'ai'
  | 'branding'
  | 'security'
  | 'custom';

/**
 * General settings DTO
 */
export class GeneralSettingsDto {
  @IsOptional()
  @IsString()
  timezone?: string;

  @IsOptional()
  @IsString()
  language?: string;

  @IsOptional()
  @IsString()
  dateFormat?: string;

  @IsOptional()
  @IsString()
  timeFormat?: string;

  @IsOptional()
  @IsString()
  currency?: string;
}

/**
 * Notification settings DTO
 */
export class NotificationSettingsDto {
  @IsOptional()
  @IsBoolean()
  emailEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  smsEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  pushEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  appointmentReminders?: boolean;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(72)
  reminderHoursBefore?: number;

  @IsOptional()
  @IsBoolean()
  orderNotifications?: boolean;

  @IsOptional()
  @IsBoolean()
  marketingEmails?: boolean;
}

/**
 * AI settings DTO
 */
export class AiSettingsDto {
  @IsOptional()
  @IsString()
  voiceStyle?: string;

  @IsOptional()
  @IsString()
  aiPersonality?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  confidenceThreshold?: number;

  @IsOptional()
  @IsBoolean()
  autoEscalation?: boolean;

  @IsOptional()
  @IsBoolean()
  ragEnabled?: boolean;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allowedTopics?: string[];
}

/**
 * Branding settings DTO
 */
export class BrandingSettingsDto {
  @IsOptional()
  @IsString()
  logoUrl?: string;

  @IsOptional()
  @IsString()
  primaryColor?: string;

  @IsOptional()
  @IsString()
  secondaryColor?: string;

  @IsOptional()
  @IsString()
  companyName?: string;

  @IsOptional()
  @IsString()
  supportEmail?: string;

  @IsOptional()
  @IsString()
  supportPhone?: string;
}

/**
 * Security settings DTO
 */
export class SecuritySettingsDto {
  @IsOptional()
  @IsBoolean()
  mfaRequired?: boolean;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(365)
  sessionTimeoutDays?: number;

  @IsOptional()
  @IsBoolean()
  ipWhitelistEnabled?: boolean;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  ipWhitelist?: string[];

  @IsOptional()
  @IsBoolean()
  auditLoggingEnabled?: boolean;
}

/**
 * Complete tenant settings update DTO
 */
export class UpdateTenantSettingsDto {
  @IsOptional()
  @ValidateNested()
  @Type(() => GeneralSettingsDto)
  general?: GeneralSettingsDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => NotificationSettingsDto)
  notifications?: NotificationSettingsDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => AiSettingsDto)
  ai?: AiSettingsDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => BrandingSettingsDto)
  branding?: BrandingSettingsDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => SecuritySettingsDto)
  security?: SecuritySettingsDto;

  @IsOptional()
  @IsObject()
  custom?: Record<string, unknown>;
}

/**
 * Tenant settings response interface
 */
export interface TenantSettingsResponse {
  tenantId: string;
  general: {
    timezone: string;
    language: string;
    dateFormat: string;
    timeFormat: string;
    currency: string;
  };
  notifications: {
    emailEnabled: boolean;
    smsEnabled: boolean;
    pushEnabled: boolean;
    appointmentReminders: boolean;
    reminderHoursBefore: number;
    orderNotifications: boolean;
    marketingEmails: boolean;
  };
  ai: {
    voiceStyle: string;
    aiPersonality: string;
    confidenceThreshold: number;
    autoEscalation: boolean;
    ragEnabled: boolean;
    allowedTopics: string[];
  };
  branding: {
    logoUrl: string | null;
    primaryColor: string;
    secondaryColor: string;
    companyName: string | null;
    supportEmail: string | null;
    supportPhone: string | null;
  };
  security: {
    mfaRequired: boolean;
    sessionTimeoutDays: number;
    ipWhitelistEnabled: boolean;
    ipWhitelist: string[];
    auditLoggingEnabled: boolean;
  };
  custom: Record<string, unknown>;
  updatedAt: Date;
}

/**
 * Default settings values
 */
export const DEFAULT_TENANT_SETTINGS: Omit<TenantSettingsResponse, 'tenantId' | 'updatedAt'> = {
  general: {
    timezone: 'UTC',
    language: 'en',
    dateFormat: 'YYYY-MM-DD',
    timeFormat: '24h',
    currency: 'USD',
  },
  notifications: {
    emailEnabled: true,
    smsEnabled: true,
    pushEnabled: true,
    appointmentReminders: true,
    reminderHoursBefore: 24,
    orderNotifications: true,
    marketingEmails: false,
  },
  ai: {
    voiceStyle: 'professional',
    aiPersonality: 'friendly',
    confidenceThreshold: 0.7,
    autoEscalation: true,
    ragEnabled: true,
    allowedTopics: [],
  },
  branding: {
    logoUrl: null,
    primaryColor: '#3B82F6',
    secondaryColor: '#10B981',
    companyName: null,
    supportEmail: null,
    supportPhone: null,
  },
  security: {
    mfaRequired: false,
    sessionTimeoutDays: 30,
    ipWhitelistEnabled: false,
    ipWhitelist: [],
    auditLoggingEnabled: true,
  },
  custom: {},
};
