import 'reflect-metadata';
import { IsOptional, IsString, IsInt, Min, Max, IsUUID } from 'class-validator';
import { Type } from 'class-transformer';

export class CallsQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 20;

  @IsOptional()
  @IsUUID()
  customerId?: string;

  @IsOptional()
  @IsString()
  direction?: string;

  @IsOptional()
  @IsString()
  startDate?: string;

  @IsOptional()
  @IsString()
  endDate?: string;
}

export class CallStatsQueryDto {
  @IsOptional()
  @IsString()
  startDate?: string;

  @IsOptional()
  @IsString()
  endDate?: string;
}

export interface CallResponse {
  id: string;
  tenantId: string;
  customerId: string | null;
  interactionId: string | null;
  twilioCallSid: string | null;
  vapiCallId: string | null;
  phoneNumber: string | null;
  direction: string | null;
  durationSeconds: number | null;
  recordingUrl: string | null;
  transcript: string | null;
  intent: string | null;
  sentiment: string | null;
  confidenceScore: number | null;
  outcome: string | null;
  voiceProvider: string | null;
  vapiCost: number | null;
  vapiSummary: string | null;
  vapiEndReason: string | null;
  createdAt: Date;
}

export interface CallDetailResponse extends CallResponse {
  vapiDetails?: {
    id: string;
    assistantId: string;
    transcript: unknown[];
    messages: unknown[];
    toolCalls: unknown[];
    analysis: Record<string, unknown>;
    cost: number | null;
    endReason: string | null;
    summary: string | null;
  } | null;
}

export interface CallListResponse {
  data: CallResponse[];
  total: number;
  page: number;
  limit: number;
}

export interface CallStatsResponse {
  totalCalls: number;
  totalDurationSeconds: number;
  averageDurationSeconds: number;
  callsByDirection: {
    inbound: number;
    outbound: number;
  };
  callsByOutcome: Record<string, number>;
  callsByIntent: Record<string, number>;
  totalCost: number;
}

export interface VapiCallDetailResponse {
  id: string;
  callId: string;
  vapiCallId: string;
  assistantId: string;
  transcript: unknown[];
  messages: unknown[];
  toolCalls: unknown[];
  analysis: Record<string, unknown>;
  cost: number | null;
  endReason: string | null;
  summary: string | null;
  metadata: Record<string, unknown>;
  createdAt: Date;
}
