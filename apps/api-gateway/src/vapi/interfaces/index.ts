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
} from './vapi.interface.js';
