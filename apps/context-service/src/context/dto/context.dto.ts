import 'reflect-metadata';
import {
  IsString,
  IsBoolean,
  IsOptional,
  IsUUID,
  IsEnum,
  IsObject,
  IsArray,
  IsNumber,
  IsDate,
  Min,
  Max,
} from 'class-validator';
import { Type } from 'class-transformer';

/**
 * Channel types
 */
export enum ChannelDto {
  CALL = 'call',
  WHATSAPP = 'whatsapp',
  SMS = 'sms',
  EMAIL = 'email',
}

/**
 * Sentiment types
 */
export enum SentimentDto {
  POSITIVE = 'positive',
  NEUTRAL = 'neutral',
  NEGATIVE = 'negative',
  FRUSTRATED = 'frustrated',
}

/**
 * Intent types
 */
export enum IntentDto {
  BOOKING_NEW = 'booking_new',
  BOOKING_RESCHEDULE = 'booking_reschedule',
  BOOKING_CANCEL = 'booking_cancel',
  INQUIRY_HOURS = 'inquiry_hours',
  INQUIRY_SERVICES = 'inquiry_services',
  INQUIRY_PRICING = 'inquiry_pricing',
  COMPLAINT = 'complaint',
  GENERAL_QUESTION = 'general_question',
  ESCALATION_REQUEST = 'escalation_request',
  UNKNOWN = 'unknown',
}

/**
 * DTO for updating conversation state
 */
export class UpdateConversationStateDto {
  @IsOptional()
  @IsBoolean()
  activeConversation?: boolean;

  @IsOptional()
  @IsEnum(ChannelDto)
  channel?: ChannelDto;

  @IsOptional()
  @IsEnum(IntentDto)
  intent?: IntentDto;

  @IsOptional()
  @IsEnum(SentimentDto)
  sentiment?: SentimentDto;

  @IsOptional()
  @IsObject()
  entities?: Record<string, unknown>;

  @IsOptional()
  @IsString()
  awaitingInput?: string;
}

/**
 * DTO for ending a conversation
 */
export class EndConversationDto {
  @IsString()
  outcome!: string;

  @IsString()
  summary!: string;

  @IsUUID()
  interactionId!: string;
}

/**
 * DTO for setting follow-up
 */
export class SetFollowUpDto {
  @IsString()
  reason!: string;

  @IsDate()
  @Type(() => Date)
  deadline!: Date;
}

/**
 * DTO for updating reminder preferences
 */
export class UpdateReminderPreferencesDto {
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @IsOptional()
  @IsArray()
  @IsEnum(ChannelDto, { each: true })
  channels?: ChannelDto[];

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(168) // Max 1 week
  advanceHours?: number;
}
