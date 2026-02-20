import 'reflect-metadata';
import { IsString, IsOptional, MaxLength } from 'class-validator';
import { IsE164Phone } from '../../common/validators/phone.validator.js';

/**
 * DTO for sending a WhatsApp message
 */
export class SendWhatsAppDto {
  @IsString()
  @IsE164Phone({ message: 'to must be in E.164 format (e.g., +1234567890)' })
  to!: string;

  @IsString()
  @MaxLength(4096, { message: 'body must not exceed 4096 characters (WhatsApp message limit)' })
  body!: string;

  @IsOptional()
  @IsString()
  @IsE164Phone({ message: 'from must be in E.164 format (e.g., +1234567890)' })
  from?: string;

  @IsOptional()
  @IsString()
  mediaUrl?: string;
}

/**
 * Result of a WhatsApp message send operation
 */
export interface WhatsAppResult {
  success: boolean;
  messageSid: string | null;
  to: string;
  from: string | null;
  status: 'queued' | 'sent' | 'delivered' | 'read' | 'failed';
  error?: string;
  errorCode?: number;
}
