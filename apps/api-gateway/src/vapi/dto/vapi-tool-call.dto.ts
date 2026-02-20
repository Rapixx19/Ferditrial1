import { IsString, IsOptional, IsObject, IsArray, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

// ============================================================================
// VAPI TOOL CALL REQUEST DTOs
// These DTOs type the request body for VAPI tool webhook calls
// ============================================================================

/**
 * Represents the call object in VAPI tool requests
 */
export class VapiToolCallInfo {
  @IsString()
  id!: string;

  @IsOptional()
  @IsString()
  assistantId?: string;

  @IsOptional()
  @IsString()
  orgId?: string;

  @IsOptional()
  @IsObject()
  phoneNumber?: {
    id?: string;
    number: string;
  };

  @IsOptional()
  @IsObject()
  customer?: {
    number: string;
    name?: string;
  };

  @IsOptional()
  @IsString()
  status?: string;
}

/**
 * Function call structure within a tool call
 */
export class VapiToolCallFunction {
  @IsString()
  name!: string;

  @IsOptional()
  @IsObject()
  arguments?: Record<string, string | number | boolean | null>;
}

/**
 * Individual tool call item
 */
export class VapiToolCallItem {
  @IsString()
  id!: string;

  @IsOptional()
  @IsString()
  type?: string;

  @ValidateNested()
  @Type(() => VapiToolCallFunction)
  function!: VapiToolCallFunction;
}

/**
 * Legacy function call structure (for backwards compatibility)
 */
export class VapiFunctionCall {
  @IsString()
  id!: string;

  @IsString()
  name!: string;

  @IsOptional()
  @IsObject()
  parameters?: Record<string, string | number | boolean | null>;
}

/**
 * The message object in VAPI tool call requests
 */
export class VapiToolCallMessage {
  @IsString()
  type!: string;

  @ValidateNested()
  @Type(() => VapiToolCallInfo)
  call!: VapiToolCallInfo;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => VapiToolCallItem)
  toolCalls?: VapiToolCallItem[];

  @IsOptional()
  @ValidateNested()
  @Type(() => VapiFunctionCall)
  functionCall?: VapiFunctionCall;

  @IsOptional()
  @IsString()
  timestamp?: string;
}

/**
 * Main VAPI tool call request DTO
 * This is the structure sent to tool endpoints like /tools/check-availability
 */
export class VapiToolCallRequestDto {
  @ValidateNested()
  @Type(() => VapiToolCallMessage)
  message!: VapiToolCallMessage;
}

// ============================================================================
// TOOL-SPECIFIC PARAMETER DTOs
// ============================================================================

/**
 * Parameters for reschedule-appointment tool
 */
export class RescheduleAppointmentParamsDto {
  @IsOptional()
  @IsString()
  appointment_id?: string;

  @IsString()
  new_date!: string;

  @IsString()
  new_time!: string;
}

/**
 * Parameters for query-knowledge tool (RAG)
 */
export class QueryKnowledgeParamsDto {
  @IsString()
  query!: string;

  @IsOptional()
  @IsString()
  category?: string;
}

/**
 * Parameters for get-business-hours tool (no params needed, but typed for consistency)
 */
export class GetBusinessHoursParamsDto {
  @IsOptional()
  @IsString()
  date?: string;

  @IsOptional()
  @IsString()
  location_id?: string;
}

/**
 * Parameters for get-services tool (no params needed, but typed for consistency)
 */
export class GetServicesParamsDto {
  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsString()
  location_id?: string;
}

// ============================================================================
// TOOL RESPONSE TYPES
// ============================================================================

/**
 * Standard tool response format
 */
export interface VapiToolResponse {
  result: string;
}

/**
 * Typed result for check-availability
 */
export interface CheckAvailabilityResult {
  available: boolean;
  slots?: Array<{
    date: string;
    time: string;
    staffId?: string;
    staffName?: string;
  }>;
  message?: string;
}

/**
 * Typed result for book-appointment
 */
export interface BookAppointmentResult {
  success: boolean;
  appointmentId?: string;
  date?: string;
  time?: string;
  service?: string;
  confirmationNumber?: string;
  message?: string;
  error?: string;
}

/**
 * Typed result for cancel-appointment
 */
export interface CancelAppointmentResult {
  success: boolean;
  message?: string;
  error?: string;
}

/**
 * Typed result for reschedule-appointment
 */
export interface RescheduleAppointmentResult {
  success: boolean;
  appointmentId?: string;
  newDate?: string;
  newTime?: string;
  message?: string;
  error?: string;
}

/**
 * Typed result for get-customer-info
 */
export interface GetCustomerInfoResult {
  found: boolean;
  customer?: {
    id: string;
    name?: string;
    phone: string;
    email?: string;
    appointmentCount?: number;
    lastVisit?: string;
    preferences?: Record<string, string>;
  };
  message?: string;
}

/**
 * Typed result for get-services
 */
export interface GetServicesResult {
  services: Array<{
    id: string;
    name: string;
    description?: string;
    duration: number;
    price?: number;
    category?: string;
  }>;
}

/**
 * Typed result for get-business-hours
 */
export interface GetBusinessHoursResult {
  businessHours: Array<{
    day: string;
    open: string;
    close: string;
    isOpen: boolean;
  }>;
  timezone?: string;
}

/**
 * Typed result for transfer-to-human
 */
export interface TransferToHumanResult {
  success: boolean;
  transferId?: string;
  estimatedWaitTime?: number;
  message?: string;
}

/**
 * Typed result for query-knowledge (RAG)
 */
export interface QueryKnowledgeResult {
  success: boolean;
  answer?: string;
  sources?: Array<{
    title: string;
    content: string;
    relevance: number;
  }>;
  message?: string;
}

// ============================================================================
// HELPER TYPE FOR EXTRACTING TOOL PARAMS
// ============================================================================

/**
 * Helper to extract tool call parameters from a request
 */
export function extractToolParams<T extends Record<string, unknown>>(
  request: VapiToolCallRequestDto,
): T {
  const toolCall = request.message.toolCalls?.[0] || request.message.functionCall;

  if (!toolCall) {
    return {} as T;
  }

  // Handle both new (toolCalls) and legacy (functionCall) formats
  if ('function' in toolCall && toolCall.function) {
    return (toolCall.function.arguments || {}) as T;
  }

  if ('parameters' in toolCall) {
    return (toolCall.parameters || {}) as T;
  }

  return {} as T;
}

/**
 * Helper to extract call ID from a request
 */
export function extractCallId(request: VapiToolCallRequestDto): string {
  return request.message.call.id;
}
