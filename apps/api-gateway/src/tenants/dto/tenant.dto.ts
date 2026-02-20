import 'reflect-metadata';
import {
  IsString,
  IsOptional,
  IsBoolean,
  IsObject,
  IsUUID,
  MaxLength,
  ValidateNested,
  Matches,
} from 'class-validator';
import { Type } from 'class-transformer';
import { IsE164Phone } from '../../common/validators/phone.validator.js';

// ============================================================================
// BUSINESS HOURS TYPES AND DTOs
// ============================================================================

/**
 * Represents business hours for a single day
 */
export interface DayBusinessHours {
  open: string; // Format: "HH:MM" (24-hour)
  close: string; // Format: "HH:MM" (24-hour)
  closed?: boolean;
}

/**
 * Represents business hours for all days of the week
 */
export interface BusinessHoursConfig {
  monday?: DayBusinessHours;
  tuesday?: DayBusinessHours;
  wednesday?: DayBusinessHours;
  thursday?: DayBusinessHours;
  friday?: DayBusinessHours;
  saturday?: DayBusinessHours;
  sunday?: DayBusinessHours;
}

/**
 * Default business hours (9 AM - 5 PM, Monday-Friday, closed weekends)
 */
export const DEFAULT_BUSINESS_HOURS: BusinessHoursConfig = {
  monday: { open: '09:00', close: '17:00' },
  tuesday: { open: '09:00', close: '17:00' },
  wednesday: { open: '09:00', close: '17:00' },
  thursday: { open: '09:00', close: '17:00' },
  friday: { open: '09:00', close: '17:00' },
  saturday: { open: '09:00', close: '17:00', closed: true },
  sunday: { open: '09:00', close: '17:00', closed: true },
};

/**
 * DTO for updating business hours for a single day
 */
export class DayBusinessHoursDto {
  @IsOptional()
  @IsString()
  @Matches(/^([01]\d|2[0-3]):([0-5]\d)$/, { message: 'open must be in HH:MM format (24-hour)' })
  open?: string;

  @IsOptional()
  @IsString()
  @Matches(/^([01]\d|2[0-3]):([0-5]\d)$/, { message: 'close must be in HH:MM format (24-hour)' })
  close?: string;

  @IsOptional()
  @IsBoolean()
  closed?: boolean;
}

/**
 * DTO for updating tenant business hours settings
 */
export class UpdateBusinessHoursDto {
  @IsOptional()
  @ValidateNested()
  @Type(() => DayBusinessHoursDto)
  monday?: DayBusinessHoursDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => DayBusinessHoursDto)
  tuesday?: DayBusinessHoursDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => DayBusinessHoursDto)
  wednesday?: DayBusinessHoursDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => DayBusinessHoursDto)
  thursday?: DayBusinessHoursDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => DayBusinessHoursDto)
  friday?: DayBusinessHoursDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => DayBusinessHoursDto)
  saturday?: DayBusinessHoursDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => DayBusinessHoursDto)
  sunday?: DayBusinessHoursDto;
}

// ============================================================================
// TENANT DTOs
// ============================================================================

export class CreateTenantDto {
  @IsString()
  @MaxLength(255)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  subdomain?: string;

  @IsOptional()
  @IsUUID()
  industryId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  @IsE164Phone({ message: 'phoneNumber must be in E.164 format (e.g., +1234567890)' })
  phoneNumber?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  @IsE164Phone({ message: 'whatsappNumber must be in E.164 format (e.g., +1234567890)' })
  whatsappNumber?: string;

  @IsOptional()
  @IsObject()
  settings?: Record<string, unknown>;
}

export class UpdateTenantDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  subdomain?: string;

  @IsOptional()
  @IsUUID()
  industryId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  @IsE164Phone({ message: 'phoneNumber must be in E.164 format (e.g., +1234567890)' })
  phoneNumber?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  @IsE164Phone({ message: 'whatsappNumber must be in E.164 format (e.g., +1234567890)' })
  whatsappNumber?: string;

  @IsOptional()
  @IsObject()
  settings?: Record<string, unknown>;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export interface TenantResponse {
  id: string;
  name: string;
  subdomain: string | null;
  industryId: string | null;
  phoneNumber: string | null;
  whatsappNumber: string | null;
  settings: Record<string, unknown>;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface TenantListResponse {
  data: TenantResponse[];
  total: number;
  page: number;
  limit: number;
}
