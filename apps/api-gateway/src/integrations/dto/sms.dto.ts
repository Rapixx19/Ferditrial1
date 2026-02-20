import 'reflect-metadata';
import {
  IsString,
  IsOptional,
  IsArray,
  MaxLength,
  ArrayMaxSize,
  ArrayMinSize,
} from 'class-validator';
import { IsE164Phone } from '../../common/validators/phone.validator.js';

/**
 * DTO for sending a single SMS message
 */
export class SendSmsDto {
  @IsString()
  @IsE164Phone({ message: 'to must be in E.164 format (e.g., +1234567890)' })
  to!: string;

  @IsString()
  @MaxLength(1600, { message: 'body must not exceed 1600 characters (limit for concatenated SMS)' })
  body!: string;

  @IsOptional()
  @IsString()
  @IsE164Phone({ message: 'from must be in E.164 format (e.g., +1234567890)' })
  from?: string;
}

/**
 * DTO for sending bulk SMS messages
 */
export class BulkSmsDto {
  @IsArray()
  @ArrayMinSize(1, { message: 'recipients must contain at least 1 phone number' })
  @ArrayMaxSize(100, { message: 'recipients must not exceed 100 phone numbers per request' })
  @IsString({ each: true })
  @IsE164Phone({
    each: true,
    message: 'All recipient numbers must be in E.164 format (e.g., +1234567890)',
  })
  recipients!: string[];

  @IsString()
  @MaxLength(1600, { message: 'body must not exceed 1600 characters (limit for concatenated SMS)' })
  body!: string;

  @IsOptional()
  @IsString()
  @IsE164Phone({ message: 'from must be in E.164 format (e.g., +1234567890)' })
  from?: string;
}

/**
 * Result of a single SMS send operation
 */
export interface SmsResult {
  success: boolean;
  messageSid: string | null;
  to: string;
  from: string | null;
  status: 'queued' | 'sent' | 'failed';
  error?: string;
  errorCode?: number;
  segments?: number;
  price?: string;
  priceUnit?: string;
}

/**
 * Result of a bulk SMS send operation
 */
export interface BulkSmsResult {
  totalRequested: number;
  successful: number;
  failed: number;
  results: SmsResult[];
}
