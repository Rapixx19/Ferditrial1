import 'reflect-metadata';
import { IsString, IsOptional, MaxLength } from 'class-validator';

export class InitiateTakeoverDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  reason?: string;
}

export class SendHumanMessageDto {
  @IsString()
  @MaxLength(4096)
  message!: string;
}

export interface TakeoverResponse {
  customerId: string;
  humanMode: boolean;
  humanTakeoverAt: Date | null;
  humanAgentId: string | null;
  humanAgentName: string | null;
  takeoverReason: string | null;
  customer: {
    id: string;
    name: string | null;
    phone: string | null;
  };
}

export interface ActiveTakeoverListResponse {
  data: TakeoverResponse[];
  total: number;
}

export interface MessageSentResponse {
  success: boolean;
  messageSid: string | null;
  customerId: string;
  message: string;
  sentAt: Date;
}

export interface MessageHistoryItem {
  id: string;
  direction: string | null;
  content: string | null;
  status: string | null;
  createdAt: Date;
  isHumanAgent: boolean;
}

export interface MessageHistoryResponse {
  customerId: string;
  messages: MessageHistoryItem[];
  total: number;
}
