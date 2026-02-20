export {
  // Server Event DTOs
  VapiCallDto,
  VapiFunctionCallDto,
  VapiToolCallFunctionDto,
  VapiToolCallDto,
  VapiServerMessageDto,
  VapiServerEventDto,
  // Tool-Specific DTOs (legacy, in vapi-event.dto.ts)
  CheckAvailabilityParamsDto,
  BookAppointmentParamsDto,
  CancelAppointmentParamsDto,
  TransferToHumanParamsDto,
  GetCustomerInfoParamsDto,
} from './vapi-event.dto.js';

export {
  // Tool Call Request DTOs
  VapiToolCallRequestDto,
  VapiToolCallMessage,
  VapiToolCallInfo,
  VapiToolCallItem,
  VapiToolCallFunction,
  VapiFunctionCall,
  // Additional Tool Parameter DTOs
  RescheduleAppointmentParamsDto,
  QueryKnowledgeParamsDto,
  GetBusinessHoursParamsDto,
  GetServicesParamsDto,
  // Tool Response Types
  type VapiToolResponse,
  type CheckAvailabilityResult,
  type BookAppointmentResult,
  type CancelAppointmentResult,
  type RescheduleAppointmentResult,
  type GetCustomerInfoResult,
  type GetServicesResult,
  type GetBusinessHoursResult,
  type TransferToHumanResult,
  type QueryKnowledgeResult,
  // Helper Functions
  extractToolParams,
  extractCallId,
} from './vapi-tool-call.dto.js';
