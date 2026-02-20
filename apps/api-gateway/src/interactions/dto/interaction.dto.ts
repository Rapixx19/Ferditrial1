import {
  IsString,
  IsOptional,
  IsBoolean,
  IsObject,
  IsUUID,
  IsDateString,
  MaxLength,
} from 'class-validator';

export class CreateInteractionDto {
  @IsOptional()
  @IsUUID()
  customerId?: string;

  @IsString()
  @MaxLength(20)
  type!: string; // call, whatsapp, sms, email

  @IsOptional()
  @IsString()
  @MaxLength(10)
  direction?: string; // inbound, outbound

  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  intent?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  sentiment?: string;

  @IsOptional()
  @IsBoolean()
  escalated?: boolean;

  @IsOptional()
  @IsUUID()
  escalatedTo?: string;

  @IsOptional()
  @IsString()
  summary?: string;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}

export class UpdateInteractionDto {
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  intent?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  sentiment?: string;

  @IsOptional()
  @IsBoolean()
  escalated?: boolean;

  @IsOptional()
  @IsUUID()
  escalatedTo?: string;

  @IsOptional()
  @IsString()
  summary?: string;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;

  @IsOptional()
  @IsDateString()
  completedAt?: string;
}

export interface InteractionResponse {
  id: string;
  tenantId: string;
  customerId: string | null;
  type: string;
  direction: string | null;
  status: string | null;
  intent: string | null;
  sentiment: string | null;
  escalated: boolean;
  escalatedTo: string | null;
  summary: string | null;
  metadata: Record<string, unknown>;
  createdAt: Date;
  completedAt: Date | null;
}

export interface InteractionDetailResponse extends InteractionResponse {
  calls: Array<{
    id: string;
    twilioCallSid: string | null;
    vapiCallId: string | null;
    durationSeconds: number | null;
    outcome: string | null;
  }>;
  messages: Array<{
    id: string;
    channel: string | null;
    direction: string | null;
    content: string | null;
    status: string | null;
  }>;
}

export interface InteractionListResponse {
  data: InteractionResponse[];
  total: number;
  page: number;
  limit: number;
}

export interface InteractionStatsResponse {
  totalInteractions: number;
  byType: Record<string, number>;
  byStatus: Record<string, number>;
  byIntent: Record<string, number>;
  escalationRate: number;
  averageResolutionTime: number | null;
}

// Interaction types
export const INTERACTION_TYPES = ['call', 'whatsapp', 'sms', 'email'] as const;
export type InteractionType = (typeof INTERACTION_TYPES)[number];

// Interaction statuses
export const INTERACTION_STATUSES = ['active', 'completed', 'escalated', 'abandoned'] as const;
export type InteractionStatus = (typeof INTERACTION_STATUSES)[number];
