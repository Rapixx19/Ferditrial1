import { IsString, IsOptional, IsObject, IsArray, IsNumber, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

// ============================================================================
// VAPI SERVER EVENT DTOs
// ============================================================================

export class VapiCallDto {
  @IsString()
  id!: string;

  @IsString()
  orgId!: string;

  @IsString()
  type!: string;

  @IsString()
  status!: string;

  @IsOptional()
  @IsString()
  endedReason?: string;

  @IsString()
  createdAt!: string;

  @IsString()
  updatedAt!: string;

  @IsOptional()
  @IsString()
  startedAt?: string;

  @IsOptional()
  @IsString()
  endedAt?: string;

  @IsOptional()
  @IsNumber()
  cost?: number;

  @IsOptional()
  @IsObject()
  costBreakdown?: Record<string, unknown>;

  @IsOptional()
  @IsString()
  transcript?: string;

  @IsOptional()
  @IsString()
  recordingUrl?: string;

  @IsOptional()
  @IsString()
  summary?: string;

  @IsOptional()
  @IsArray()
  messages?: Array<{ role: string; content?: string; [key: string]: unknown }>;

  @IsOptional()
  @IsString()
  phoneNumberId?: string;

  @IsOptional()
  @IsString()
  assistantId?: string;

  @IsOptional()
  @IsObject()
  customer?: {
    number: string;
    name?: string;
  };

  @IsOptional()
  @IsObject()
  analysis?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  artifact?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;

  // Additional Vapi fields that may be included
  @IsOptional()
  @IsString()
  phoneCallProvider?: string;

  @IsOptional()
  @IsString()
  phoneCallTransport?: string;

  @IsOptional()
  @IsObject()
  phoneNumber?: {
    id: string;
    number: string;
    [key: string]: unknown;
  };

  @IsOptional()
  @IsObject()
  assistant?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  squad?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  squadMembersOverrides?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  monitor?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  transport?: Record<string, unknown>;

  @IsOptional()
  @IsString()
  webCallUrl?: string;

  @IsOptional()
  @IsString()
  name?: string;
}

export class VapiFunctionCallDto {
  @IsString()
  id!: string;

  @IsString()
  name!: string;

  @IsObject()
  parameters!: Record<string, unknown>;
}

export class VapiToolCallFunctionDto {
  @IsString()
  name!: string;

  @IsObject()
  arguments!: Record<string, unknown>;
}

export class VapiToolCallDto {
  @IsString()
  id!: string;

  @IsString()
  type!: string;

  @ValidateNested()
  @Type(() => VapiToolCallFunctionDto)
  function!: VapiToolCallFunctionDto;
}

export class VapiServerMessageDto {
  @IsString()
  type!: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => VapiCallDto)
  call?: VapiCallDto;

  @IsOptional()
  @IsString()
  timestamp?: string;

  // For function-call event
  @IsOptional()
  @ValidateNested()
  @Type(() => VapiFunctionCallDto)
  functionCall?: VapiFunctionCallDto;

  // For tool-calls event
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => VapiToolCallDto)
  toolCalls?: VapiToolCallDto[];

  // For status-update event
  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsString()
  endedReason?: string;

  // For end-of-call-report event
  @IsOptional()
  @IsString()
  transcript?: string;

  @IsOptional()
  @IsString()
  summary?: string;

  @IsOptional()
  @IsArray()
  messages?: Array<{ role: string; content?: string; [key: string]: unknown }>;

  @IsOptional()
  @IsString()
  recordingUrl?: string;

  @IsOptional()
  @IsString()
  stereoRecordingUrl?: string;

  @IsOptional()
  @IsObject()
  analysis?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  artifact?: Record<string, unknown>;

  @IsOptional()
  @IsNumber()
  cost?: number;

  @IsOptional()
  @IsObject()
  costBreakdown?: Record<string, unknown>;

  // For transcript event
  @IsOptional()
  @IsString()
  role?: string;

  @IsOptional()
  @IsString()
  transcriptType?: string;

  // For speech-update event
  @IsOptional()
  @IsString()
  speechStatus?: string;

  // For transfer-destination-request
  @IsOptional()
  @IsObject()
  customer?: {
    number: string;
    name?: string;
  };
}

export class VapiServerEventDto {
  @ValidateNested()
  @Type(() => VapiServerMessageDto)
  message!: VapiServerMessageDto;
}

// ============================================================================
// TOOL-SPECIFIC DTOs
// ============================================================================

export class CheckAvailabilityParamsDto {
  @IsString()
  date!: string;

  @IsOptional()
  @IsString()
  service?: string;
}

export class BookAppointmentParamsDto {
  @IsString()
  date!: string;

  @IsString()
  time!: string;

  @IsString()
  service!: string;

  @IsOptional()
  @IsString()
  customer_name?: string;

  @IsOptional()
  @IsString()
  customer_phone?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class CancelAppointmentParamsDto {
  @IsOptional()
  @IsString()
  appointment_id?: string;

  @IsOptional()
  @IsString()
  customer_phone?: string;

  @IsOptional()
  @IsString()
  reason?: string;
}

export class TransferToHumanParamsDto {
  @IsOptional()
  @IsString()
  reason?: string;

  @IsOptional()
  @IsString()
  urgency?: 'low' | 'medium' | 'high';
}

export class GetCustomerInfoParamsDto {
  @IsString()
  phone_number!: string;
}
