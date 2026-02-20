import {
  IsString,
  IsOptional,
  IsBoolean,
  IsObject,
  IsIn,
  IsDate,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateCrmIntegrationDto {
  @IsString()
  @MaxLength(50)
  provider!: string; // hubspot, salesforce, zoho, pipedrive

  @IsOptional()
  @IsString()
  credentials?: string; // Will be encrypted

  @IsOptional()
  @IsObject()
  fieldMappings?: Record<string, unknown>;

  @IsOptional()
  @IsBoolean()
  syncEnabled?: boolean;
}

export class UpdateCrmIntegrationDto {
  @IsOptional()
  @IsString()
  credentials?: string;

  @IsOptional()
  @IsObject()
  fieldMappings?: Record<string, unknown>;

  @IsOptional()
  @IsBoolean()
  syncEnabled?: boolean;
}

export interface CrmIntegrationResponse {
  id: string;
  tenantId: string;
  provider: string | null;
  hasCredentials: boolean;
  fieldMappings: Record<string, unknown>;
  syncEnabled: boolean;
  lastSyncAt: Date | null;
  syncStatus: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CrmIntegrationListResponse {
  data: CrmIntegrationResponse[];
  total: number;
}

// Supported CRM providers
export const CRM_PROVIDERS = ['hubspot', 'salesforce', 'zoho', 'pipedrive'] as const;
export type CrmProvider = (typeof CRM_PROVIDERS)[number];

// Default field mappings per provider
export const DEFAULT_FIELD_MAPPINGS: Record<string, Record<string, string>> = {
  hubspot: {
    'customer.name': 'properties.firstname + properties.lastname',
    'customer.email': 'properties.email',
    'customer.phone': 'properties.phone',
    'appointment.date': 'properties.appointment_date',
  },
  salesforce: {
    'customer.name': 'Name',
    'customer.email': 'Email',
    'customer.phone': 'Phone',
    'appointment.date': 'Appointment_Date__c',
  },
  zoho: {
    'customer.name': 'Full_Name',
    'customer.email': 'Email',
    'customer.phone': 'Phone',
    'appointment.date': 'Appointment_Date',
  },
  pipedrive: {
    'customer.name': 'name',
    'customer.email': 'email',
    'customer.phone': 'phone',
    'appointment.date': 'appointment_date',
  },
};

// Sync DTOs
export class SyncOptionsDto {
  @IsOptional()
  @IsIn(['push', 'pull', 'bidirectional'])
  direction?: 'push' | 'pull' | 'bidirectional';

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  since?: Date;

  @IsOptional()
  @IsBoolean()
  syncContacts?: boolean;

  @IsOptional()
  @IsBoolean()
  syncAppointments?: boolean;
}
