// Module
export { VapiModule } from './vapi.module.js';

// Services
export { VapiService } from './vapi.service.js';
export { VapiToolsService } from './vapi-tools.service.js';
export { VapiWebhookService } from './vapi-webhook.service.js';

// Controller
export { VapiWebhookController } from './vapi-webhook.controller.js';

// DTOs
export {
  // Server Event DTOs
  VapiCallDto,
  VapiFunctionCallDto,
  VapiToolCallFunctionDto,
  VapiToolCallDto,
  VapiServerMessageDto,
  VapiServerEventDto,
  // Tool-Specific DTOs
  CheckAvailabilityParamsDto,
  BookAppointmentParamsDto,
  CancelAppointmentParamsDto,
  TransferToHumanParamsDto,
  GetCustomerInfoParamsDto,
} from './dto/index.js';

// Interfaces
export {
  // Assistant Interfaces
  type VapiAssistantConfig,
  type VapiModelConfig,
  type VapiVoiceConfig,
  type VapiTranscriberConfig,
  type VapiMessage,
  // Tool Interfaces
  type VapiToolDefinition,
  type VapiFunctionDefinition,
  type VapiFunctionParameter,
  type VapiToolMessage,
  type VapiToolCondition,
  // Phone Number Interfaces
  type VapiPhoneNumber,
  type VapiPhoneNumberCreate,
  type VapiFallbackDestination,
  // Call Interfaces
  type VapiCallCreate,
  type VapiCall,
  type VapiEndedReason,
  type VapiCostBreakdown,
  type VapiCallMessage,
  type VapiToolCallResult,
  type VapiCallAnalysis,
  type VapiCallArtifact,
  // Webhook/Server Event Interfaces
  type VapiServerEventType,
  type VapiServerEvent,
  // Server Response Interfaces
  type VapiServerResponse,
  type VapiTransferDestination,
  // Tool Call Context
  type VapiToolCallContext,
  // API Response Wrappers
  type VapiListResponse,
  type VapiErrorResponse,
} from './interfaces/index.js';
