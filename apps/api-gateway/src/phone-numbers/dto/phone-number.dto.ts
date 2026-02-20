import 'reflect-metadata';
import {
  IsString,
  IsOptional,
  IsUUID,
  IsNumber,
  IsObject,
  MaxLength,
  IsIn,
  Min,
} from 'class-validator';
import { IsE164Phone } from '../../common/validators/phone.validator.js';

// ============================================================================
// PHONE NUMBER POOL DTOs
// ============================================================================

export const PhoneNumberTypes = {
  VOICE: 'voice',
  SMS: 'sms',
  WHATSAPP: 'whatsapp',
  VOICE_SMS: 'voice_sms',
} as const;

export type PhoneNumberType = (typeof PhoneNumberTypes)[keyof typeof PhoneNumberTypes];

export const PhoneNumberStatuses = {
  AVAILABLE: 'available',
  ASSIGNED: 'assigned',
  COOLING_OFF: 'cooling_off',
  RETIRED: 'retired',
} as const;

export type PhoneNumberStatus = (typeof PhoneNumberStatuses)[keyof typeof PhoneNumberStatuses];

export const PhoneNumberProviders = {
  TWILIO: 'twilio',
  VAPI: 'vapi',
  VONAGE: 'vonage',
} as const;

export type PhoneNumberProvider = (typeof PhoneNumberProviders)[keyof typeof PhoneNumberProviders];

/**
 * DTO for adding a phone number to the pool
 */
export class AddPhoneNumberDto {
  @IsString()
  @MaxLength(20)
  @IsE164Phone({ message: 'phoneNumber must be in E.164 format (e.g., +1234567890)' })
  phoneNumber!: string;

  @IsString()
  @MaxLength(20)
  @IsIn(Object.values(PhoneNumberTypes))
  type!: PhoneNumberType;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  @IsIn(Object.values(PhoneNumberProviders))
  provider?: PhoneNumberProvider;

  @IsOptional()
  @IsString()
  @MaxLength(2)
  country?: string;

  @IsOptional()
  @IsObject()
  capabilities?: Record<string, unknown>;

  @IsOptional()
  @IsNumber()
  @Min(0)
  monthlyFee?: number;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}

/**
 * DTO for assigning a phone number to a tenant
 */
export class AssignPhoneNumberDto {
  @IsUUID()
  tenantId!: string;
}

/**
 * DTO for releasing a phone number from a tenant
 */
export class ReleasePhoneNumberDto {
  @IsString()
  @MaxLength(50)
  @IsIn(['tenant_cancelled', 'number_change', 'admin_action', 'tenant_deleted'])
  reason!: string;
}

/**
 * Response type for phone number pool entries
 */
export interface PhoneNumberPoolResponse {
  id: string;
  phoneNumber: string;
  type: string;
  status: string;
  currentTenantId: string | null;
  assignedAt: Date | null;
  releasedAt: Date | null;
  coolingOffUntil: Date | null;
  previousTenants: PreviousTenantEntry[];
  provider: string;
  country: string | null;
  capabilities: Record<string, unknown>;
  monthlyFee: number | null;
  metadata: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Entry in the previous tenants history
 */
export interface PreviousTenantEntry {
  tenantId: string;
  tenantName: string;
  assignedAt: string;
  releasedAt: string;
  reason: string;
}

/**
 * Response for listing phone numbers
 */
export interface PhoneNumberListResponse {
  data: PhoneNumberPoolResponse[];
  total: number;
  page: number;
  limit: number;
}

/**
 * Response for phone number history
 */
export interface PhoneNumberHistoryResponse {
  phoneNumber: string;
  currentStatus: string;
  currentTenant: {
    id: string;
    name: string;
    assignedAt: Date;
  } | null;
  previousTenants: PreviousTenantEntry[];
  createdAt: Date;
}

// ============================================================================
// ARCHIVED CONVERSATION DTOs
// ============================================================================

/**
 * Response type for archived conversations
 */
export interface ArchivedConversationResponse {
  id: string;
  originalTenantId: string;
  originalTenantName: string;
  phoneNumber: string;
  customerPhone: string;
  customerName: string | null;
  messageCount: number;
  firstMessageAt: Date;
  lastMessageAt: Date;
  archivedAt: Date;
  archivedReason: string;
  retentionUntil: Date;
}

/**
 * Response for listing archived conversations
 */
export interface ArchivedConversationListResponse {
  data: ArchivedConversationResponse[];
  total: number;
  page: number;
  limit: number;
}

/**
 * Archived message structure
 */
export interface ArchivedMessage {
  id: string;
  direction: string;
  content: string;
  timestamp: string;
  channel: string;
}
