import {
  IsString,
  IsOptional,
  IsBoolean,
  IsObject,
  IsInt,
  IsUUID,
  IsDateString,
  Min,
  MaxLength,
} from 'class-validator';

export class CreateCustomerContextDto {
  @IsUUID()
  customerId!: string;

  @IsOptional()
  @IsBoolean()
  activeConversation?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  currentChannel?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  currentIntent?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  currentSentiment?: string;

  @IsOptional()
  @IsObject()
  currentEntities?: Record<string, unknown>;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  awaitingInput?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  preferredChannel?: string;

  @IsOptional()
  @IsObject()
  reminderPreferences?: Record<string, unknown>;

  @IsOptional()
  @IsBoolean()
  needsFollowUp?: boolean;

  @IsOptional()
  @IsString()
  followUpReason?: string;

  @IsOptional()
  @IsDateString()
  followUpDeadline?: string;
}

export class UpdateCustomerContextDto {
  @IsOptional()
  @IsBoolean()
  activeConversation?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  currentChannel?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  currentIntent?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  currentSentiment?: string;

  @IsOptional()
  @IsObject()
  currentEntities?: Record<string, unknown>;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  awaitingInput?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  preferredChannel?: string;

  @IsOptional()
  @IsObject()
  reminderPreferences?: Record<string, unknown>;

  @IsOptional()
  @IsBoolean()
  needsFollowUp?: boolean;

  @IsOptional()
  @IsString()
  followUpReason?: string;

  @IsOptional()
  @IsDateString()
  followUpDeadline?: string;

  @IsOptional()
  @IsObject()
  conversationHistory?: unknown[];
}

export class IncrementStatsDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  calls?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  messages?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  bookings?: number;
}

export interface CustomerContextResponse {
  id: string;
  tenantId: string;
  customerId: string;
  activeConversation: boolean;
  currentChannel: string | null;
  currentIntent: string | null;
  currentSentiment: string | null;
  currentEntities: Record<string, unknown>;
  awaitingInput: string | null;
  totalCalls: number;
  totalMessages: number;
  totalBookings: number;
  lastContactAt: Date | null;
  preferredChannel: string | null;
  conversationHistory: unknown[];
  reminderPreferences: Record<string, unknown>;
  needsFollowUp: boolean;
  followUpReason: string | null;
  followUpDeadline: Date | null;
  lastSyncedAt: Date;
  cacheVersion: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface CustomerContextListResponse {
  data: CustomerContextResponse[];
  total: number;
  page: number;
  limit: number;
}

// Sentiment values
export const SENTIMENT_VALUES = ['positive', 'neutral', 'negative', 'frustrated'] as const;
export type Sentiment = (typeof SENTIMENT_VALUES)[number];

// Channel values
export const CHANNEL_VALUES = ['call', 'whatsapp', 'sms', 'email'] as const;
export type Channel = (typeof CHANNEL_VALUES)[number];
