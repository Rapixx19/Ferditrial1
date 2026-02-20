import 'reflect-metadata';
import { IsString, IsOptional } from 'class-validator';

// Twilio Voice Webhook DTO (inbound call)
export class TwilioVoiceWebhookDto {
  @IsString()
  CallSid!: string;

  @IsString()
  AccountSid!: string;

  @IsString()
  From!: string;

  @IsString()
  To!: string;

  @IsOptional()
  @IsString()
  CallStatus?: string;

  @IsOptional()
  @IsString()
  Direction?: string;

  @IsOptional()
  @IsString()
  CallerName?: string;

  @IsOptional()
  @IsString()
  FromCity?: string;

  @IsOptional()
  @IsString()
  FromState?: string;

  @IsOptional()
  @IsString()
  FromCountry?: string;

  @IsOptional()
  @IsString()
  FromZip?: string;

  @IsOptional()
  @IsString()
  Digits?: string;

  @IsOptional()
  @IsString()
  SpeechResult?: string;

  @IsOptional()
  @IsString()
  Confidence?: string;

  @IsOptional()
  @IsString()
  Language?: string;

  @IsOptional()
  @IsString()
  FinishedOnKey?: string;

  @IsOptional()
  @IsString()
  msg?: string;

  @IsOptional()
  @IsString()
  UnstableSpeechResult?: string;

  // Additional Twilio fields
  @IsOptional()
  @IsString()
  ApiVersion?: string;

  @IsOptional()
  @IsString()
  Called?: string;

  @IsOptional()
  @IsString()
  CalledCity?: string;

  @IsOptional()
  @IsString()
  CalledCountry?: string;

  @IsOptional()
  @IsString()
  CalledState?: string;

  @IsOptional()
  @IsString()
  CalledZip?: string;

  @IsOptional()
  @IsString()
  Caller?: string;

  @IsOptional()
  @IsString()
  CallerCity?: string;

  @IsOptional()
  @IsString()
  CallerCountry?: string;

  @IsOptional()
  @IsString()
  CallerState?: string;

  @IsOptional()
  @IsString()
  CallerZip?: string;

  @IsOptional()
  @IsString()
  ToCity?: string;

  @IsOptional()
  @IsString()
  ToCountry?: string;

  @IsOptional()
  @IsString()
  ToState?: string;

  @IsOptional()
  @IsString()
  ToZip?: string;

  @IsOptional()
  @IsString()
  StirVerstat?: string;

  @IsOptional()
  @IsString()
  StirPassportToken?: string;

  @IsOptional()
  @IsString()
  CallToken?: string;

  @IsOptional()
  @IsString()
  ParentCallSid?: string;

  @IsOptional()
  @IsString()
  ForwardedFrom?: string;

  @IsOptional()
  @IsString()
  DialBridged?: string;
}

// Twilio SMS Webhook DTO (inbound message)
export class TwilioSmsWebhookDto {
  @IsString()
  MessageSid!: string;

  @IsString()
  AccountSid!: string;

  @IsString()
  From!: string;

  @IsString()
  To!: string;

  @IsString()
  Body!: string;

  @IsOptional()
  @IsString()
  NumMedia?: string;

  @IsOptional()
  @IsString()
  NumSegments?: string;

  @IsOptional()
  @IsString()
  SmsStatus?: string;

  @IsOptional()
  @IsString()
  FromCity?: string;

  @IsOptional()
  @IsString()
  FromState?: string;

  @IsOptional()
  @IsString()
  FromCountry?: string;

  // WhatsApp-specific field for sender's profile name
  @IsOptional()
  @IsString()
  ProfileName?: string;
}

// Twilio Call Status Callback DTO
export class TwilioCallStatusDto {
  @IsString()
  CallSid!: string;

  @IsString()
  CallStatus!: string;

  @IsOptional()
  @IsString()
  CallDuration?: string;

  @IsOptional()
  @IsString()
  RecordingUrl?: string;

  @IsOptional()
  @IsString()
  RecordingSid?: string;

  @IsOptional()
  @IsString()
  Timestamp?: string;
}

// Twilio Message Status Callback DTO (delivery status updates)
export class TwilioMessageStatusDto {
  @IsString()
  MessageSid!: string;

  @IsString()
  AccountSid!: string;

  @IsString()
  MessageStatus!: string; // queued, sent, delivered, undelivered, failed, read

  @IsOptional()
  @IsString()
  From?: string;

  @IsOptional()
  @IsString()
  To?: string;

  @IsOptional()
  @IsString()
  ErrorCode?: string;

  @IsOptional()
  @IsString()
  ErrorMessage?: string;

  @IsOptional()
  @IsString()
  ApiVersion?: string;

  @IsOptional()
  @IsString()
  SmsSid?: string;

  @IsOptional()
  @IsString()
  SmsStatus?: string;

  // WhatsApp-specific fields
  @IsOptional()
  @IsString()
  ChannelPrefix?: string; // 'whatsapp' for WhatsApp messages

  @IsOptional()
  @IsString()
  ChannelInstallSid?: string;

  @IsOptional()
  @IsString()
  ChannelToAddress?: string;
}

// TwiML response types
export interface TwimlGatherOptions {
  input?: 'speech' | 'dtmf' | 'speech dtmf';
  timeout?: number;
  speechTimeout?: string;
  language?: string;
  hints?: string;
  action?: string;
  method?: string;
}

export interface TwimlSayOptions {
  voice?: string;
  language?: string;
}
