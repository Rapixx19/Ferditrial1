import 'reflect-metadata';
import {
  IsString,
  IsOptional,
  IsBoolean,
  IsObject,
  IsUUID,
  IsEmail,
  MaxLength,
  IsArray,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsE164Phone } from '../../common/validators/phone.validator.js';
import type { CustomerPreferences } from '../../common/interfaces/metadata.interfaces.js';

export class CreateCustomerDto {
  @ApiPropertyOptional({
    description: 'Tenant ID (automatically set from authenticated user context)',
    example: 'f47ac10b-58cc-4372-a567-0e02b2c3d479',
  })
  @IsOptional()
  @IsUUID()
  tenantId?: string;

  @ApiPropertyOptional({
    description: 'Customer phone number in E.164 format',
    example: '+14155551234',
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  @IsE164Phone({ message: 'phone must be in E.164 format (e.g., +1234567890)' })
  phone?: string;

  @ApiPropertyOptional({
    description: 'Customer email address',
    example: 'john.doe@example.com',
  })
  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  email?: string;

  @ApiPropertyOptional({
    description: 'Customer full name',
    example: 'John Doe',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @ApiPropertyOptional({
    description: 'Preferred language code (ISO 639-1)',
    example: 'en',
    default: 'en',
  })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  languagePreference?: string;

  @ApiPropertyOptional({
    description: 'Customer communication preferences',
    example: { smsEnabled: true, emailEnabled: true, whatsappEnabled: false },
  })
  @IsOptional()
  @IsObject()
  preferences?: CustomerPreferences;

  @ApiPropertyOptional({
    description: 'Customer tags for categorization',
    example: ['new-customer', 'premium'],
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @ApiPropertyOptional({
    description: 'Mark customer as VIP for priority service',
    example: false,
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  vip?: boolean;
}

export class UpdateCustomerDto {
  @ApiPropertyOptional({
    description: 'Customer phone number in E.164 format',
    example: '+14155551234',
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  @IsE164Phone({ message: 'phone must be in E.164 format (e.g., +1234567890)' })
  phone?: string;

  @ApiPropertyOptional({
    description: 'Customer email address',
    example: 'john.doe@example.com',
  })
  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  email?: string;

  @ApiPropertyOptional({
    description: 'Customer full name',
    example: 'John Doe',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @ApiPropertyOptional({
    description: 'Preferred language code (ISO 639-1)',
    example: 'en',
  })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  languagePreference?: string;

  @ApiPropertyOptional({
    description: 'Customer communication preferences',
    example: { smsEnabled: true, emailEnabled: true, whatsappEnabled: false },
  })
  @IsOptional()
  @IsObject()
  preferences?: CustomerPreferences;

  @ApiPropertyOptional({
    description: 'Customer tags for categorization',
    example: ['new-customer', 'premium'],
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @ApiPropertyOptional({
    description: 'Mark customer as VIP for priority service',
    example: false,
  })
  @IsOptional()
  @IsBoolean()
  vip?: boolean;

  @ApiPropertyOptional({
    description: 'Blacklist customer from automated communications',
    example: false,
  })
  @IsOptional()
  @IsBoolean()
  blacklisted?: boolean;
}

export interface CustomerResponse {
  id: string;
  tenantId: string;
  phone: string | null;
  email: string | null;
  name: string | null;
  languagePreference: string;
  /** Customer communication preferences */
  preferences: CustomerPreferences;
  tags: string[];
  vip: boolean;
  blacklisted: boolean;
  /** Serialized as ISO 8601 string in JSON responses */
  createdAt: Date;
  /** Serialized as ISO 8601 string in JSON responses */
  updatedAt: Date;
}

export interface CustomerListResponse {
  data: CustomerResponse[];
  total: number;
  page: number;
  limit: number;
}

// Bulk operation DTOs
export class BulkCreateCustomerDto {
  @ApiProperty({
    description: 'Array of customers to create',
    type: [CreateCustomerDto],
  })
  @IsArray()
  customers!: CreateCustomerDto[];
}

export class BulkUpdateCustomerDto {
  @ApiProperty({
    description: 'Array of customer IDs to update',
    example: ['f47ac10b-58cc-4372-a567-0e02b2c3d479', 'a1b2c3d4-5678-90ab-cdef-1234567890ab'],
    type: [String],
  })
  @IsArray()
  @IsUUID('all', { each: true })
  ids!: string[];

  @ApiPropertyOptional({
    description: 'Tags to add to all specified customers',
    example: ['vip', 'returning'],
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  addTags?: string[];

  @ApiPropertyOptional({
    description: 'Tags to remove from all specified customers',
    example: ['new-customer'],
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  removeTags?: string[];

  @ApiPropertyOptional({
    description: 'Set VIP status for all specified customers',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  vip?: boolean;

  @ApiPropertyOptional({
    description: 'Set blacklist status for all specified customers',
    example: false,
  })
  @IsOptional()
  @IsBoolean()
  blacklisted?: boolean;
}

export class BulkDeleteCustomerDto {
  @ApiProperty({
    description: 'Array of customer IDs to delete',
    example: ['f47ac10b-58cc-4372-a567-0e02b2c3d479', 'a1b2c3d4-5678-90ab-cdef-1234567890ab'],
    type: [String],
  })
  @IsArray()
  @IsUUID('all', { each: true })
  ids!: string[];
}

export interface BulkOperationResponse {
  success: number;
  failed: number;
  errors: Array<{ id?: string; index?: number; error: string }>;
}

// Export formats
export type ExportFormat = 'json' | 'csv';
