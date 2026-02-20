// Vapi.ai TypeScript Interfaces
// Based on Vapi API documentation: https://docs.vapi.ai

// ============================================================================
// ASSISTANT INTERFACES
// ============================================================================

export interface VapiAssistantConfig {
  name: string;
  model: VapiModelConfig;
  voice: VapiVoiceConfig;
  transcriber?: VapiTranscriberConfig;
  firstMessage?: string;
  firstMessageMode?: 'assistant-speaks-first' | 'assistant-waits-for-user';
  hipaaEnabled?: boolean;
  silenceTimeoutSeconds?: number;
  maxDurationSeconds?: number;
  backgroundSound?: 'off' | 'office';
  backchannelingEnabled?: boolean;
  backgroundDenoisingEnabled?: boolean;
  modelOutputInMessagesEnabled?: boolean;
  serverUrl?: string;
  serverUrlSecret?: string;
  tools?: VapiToolDefinition[];
  metadata?: Record<string, unknown>;
}

export interface VapiModelConfig {
  provider: 'openai' | 'anthropic' | 'together-ai' | 'anyscale' | 'groq';
  model: string;
  temperature?: number;
  maxTokens?: number;
  messages?: VapiMessage[];
  tools?: VapiToolDefinition[];
  toolIds?: string[];
}

export interface VapiVoiceConfig {
  provider: 'elevenlabs' | 'playht' | 'deepgram' | 'openai' | 'azure' | 'lmnt' | 'rime-ai';
  voiceId: string;
  model?: string; // ElevenLabs model: 'eleven_monolingual_v1', 'eleven_multilingual_v2', etc.
  stability?: number;
  similarityBoost?: number;
  style?: number;
  useSpeakerBoost?: boolean;
  speed?: number;
}

export interface VapiTranscriberConfig {
  provider: 'deepgram' | 'talkscriber' | 'gladia';
  model?: string;
  language?: string;
  keywords?: string[];
}

export interface VapiMessage {
  role: 'system' | 'user' | 'assistant' | 'function' | 'tool';
  content: string;
}

// ============================================================================
// TOOL INTERFACES
// ============================================================================

export interface VapiToolDefinition {
  type: 'function' | 'ghl' | 'make' | 'transferCall';
  function?: VapiFunctionDefinition;
  server?: {
    url: string;
    secret?: string;
    timeoutSeconds?: number;
  };
  async?: boolean;
  messages?: VapiToolMessage[];
}

export interface VapiFunctionDefinition {
  name: string;
  description: string;
  parameters: {
    type: 'object';
    properties: Record<string, VapiFunctionParameter>;
    required?: string[];
  };
}

export interface VapiFunctionParameter {
  type: 'string' | 'number' | 'boolean' | 'array' | 'object';
  description?: string;
  enum?: string[];
  items?: VapiFunctionParameter;
}

export interface VapiToolMessage {
  type: 'request-start' | 'request-complete' | 'request-failed' | 'request-response-delayed';
  content?: string;
  conditions?: VapiToolCondition[];
}

export interface VapiToolCondition {
  param: string;
  operator: 'eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte';
  value: string | number | boolean;
}

// ============================================================================
// PHONE NUMBER INTERFACES
// ============================================================================

export interface VapiPhoneNumber {
  id: string;
  orgId: string;
  number: string;
  provider: 'twilio' | 'vonage' | 'vapi';
  createdAt: string;
  updatedAt: string;
  name?: string;
  assistantId?: string;
  squadId?: string;
  serverUrl?: string;
  serverUrlSecret?: string;
}

export interface VapiPhoneNumberCreate {
  provider?: 'twilio' | 'vonage' | 'vapi';
  fallbackDestination?: VapiFallbackDestination;
  name?: string;
  assistantId?: string;
  squadId?: string;
  serverUrl?: string;
  serverUrlSecret?: string;
  // For Twilio numbers
  twilioAccountSid?: string;
  twilioAuthToken?: string;
  twilioPhoneNumber?: string;
  // For Vonage numbers
  vonageApiKey?: string;
  vonageApiSecret?: string;
  vonagePhoneNumber?: string;
}

export interface VapiFallbackDestination {
  type: 'number' | 'sip';
  number?: string;
  sipUri?: string;
}

// ============================================================================
// CALL INTERFACES
// ============================================================================

export interface VapiCallCreate {
  assistantId?: string;
  assistant?: Partial<VapiAssistantConfig>;
  assistantOverrides?: Partial<VapiAssistantConfig>;
  squadId?: string;
  phoneNumberId: string;
  customer: {
    number: string;
    name?: string;
    extension?: string;
  };
  name?: string;
}

export interface VapiCall {
  id: string;
  orgId: string;
  type: 'inboundPhoneCall' | 'outboundPhoneCall' | 'webCall';
  status: 'queued' | 'ringing' | 'in-progress' | 'forwarding' | 'ended';
  endedReason?: VapiEndedReason;
  createdAt: string;
  updatedAt: string;
  startedAt?: string;
  endedAt?: string;
  cost?: number;
  costBreakdown?: VapiCostBreakdown;
  transcript?: string;
  recordingUrl?: string;
  stereoRecordingUrl?: string;
  summary?: string;
  messages?: VapiCallMessage[];
  phoneCallProvider?: string;
  phoneCallProviderId?: string;
  phoneCallTransport?: string;
  phoneNumberId?: string;
  assistantId?: string;
  squadId?: string;
  customer?: {
    number: string;
    name?: string;
  };
  analysis?: VapiCallAnalysis;
  artifact?: VapiCallArtifact;
  metadata?: Record<string, unknown>;
}

export type VapiEndedReason =
  | 'assistant-error'
  | 'assistant-not-found'
  | 'db-error'
  | 'no-server-available'
  | 'license-check-failed'
  | 'pipeline-error-openai-llm-failed'
  | 'pipeline-error-azure-openai-llm-failed'
  | 'pipeline-error-groq-llm-failed'
  | 'pipeline-error-anthropic-llm-failed'
  | 'pipeline-error-vapi-llm-failed'
  | 'pipeline-error-vapi-400-bad-request-validation-failed'
  | 'pipeline-error-vapi-500-server-error'
  | 'pipeline-error-vapi-voice-failed'
  | 'pipeline-no-available-model'
  | 'server-request-timeout-20-seconds'
  | 'exceeded-max-duration'
  | 'manually-canceled'
  | 'phone-call-provider-closed-websocket'
  | 'sip-gateway-failed'
  | 'twilio-failed-to-connect-call'
  | 'twilio-reported-customer-misdialed'
  | 'vonage-rejected'
  | 'voicemail'
  | 'customer-busy'
  | 'customer-ended-call'
  | 'customer-did-not-answer'
  | 'customer-did-not-give-microphone-permission'
  | 'assistant-said-end-call-phrase'
  | 'assistant-forwarded-call'
  | 'assistant-join-timed-out'
  | 'assistant-ended-call'
  | 'silence-timed-out'
  | 'unknown-error';

export interface VapiCostBreakdown {
  transport?: number;
  stt?: number;
  llm?: number;
  tts?: number;
  vapi?: number;
  total: number;
  analysisCostBreakdown?: {
    summary?: number;
    structuredData?: number;
    successEvaluation?: number;
  };
}

export interface VapiCallMessage {
  role:
    | 'user'
    | 'system'
    | 'bot'
    | 'function_call'
    | 'function_result'
    | 'tool_call'
    | 'tool_result';
  message?: string;
  name?: string;
  time: number;
  endTime?: number;
  secondsFromStart: number;
  duration?: number;
  toolCalls?: VapiToolCallResult[];
}

export interface VapiToolCallResult {
  id: string;
  type: 'function';
  function: {
    name: string;
    arguments: string;
  };
  result?: string;
}

export interface VapiCallAnalysis {
  summary?: string;
  structuredData?: Record<string, unknown>;
  successEvaluation?: string;
}

export interface VapiCallArtifact {
  messages?: VapiCallMessage[];
  messagesOpenAIFormatted?: Array<{ role: string; content?: string; [key: string]: unknown }>;
  recordingUrl?: string;
  stereoRecordingUrl?: string;
  videoRecordingUrl?: string;
  transcript?: string;
}

// ============================================================================
// WEBHOOK/SERVER EVENT INTERFACES
// ============================================================================

export type VapiServerEventType =
  | 'assistant-request'
  | 'function-call'
  | 'status-update'
  | 'end-of-call-report'
  | 'speech-update'
  | 'transcript'
  | 'hang'
  | 'tool-calls'
  | 'transfer-destination-request'
  | 'conversation-update';

export interface VapiServerEvent {
  message: {
    type: VapiServerEventType;
    call?: VapiCall;
    timestamp?: string;
    // For function-call
    functionCall?: {
      id: string;
      name: string;
      parameters: Record<string, unknown>;
    };
    // For tool-calls
    toolCalls?: Array<{
      id: string;
      type: 'function';
      function: {
        name: string;
        arguments: Record<string, unknown>;
      };
    }>;
    // For status-update
    status?: string;
    endedReason?: VapiEndedReason;
    // For end-of-call-report
    endedReason_?: VapiEndedReason;
    transcript?: string;
    summary?: string;
    messages?: VapiCallMessage[];
    recordingUrl?: string;
    stereoRecordingUrl?: string;
    analysis?: VapiCallAnalysis;
    artifact?: VapiCallArtifact;
    cost?: number;
    costBreakdown?: VapiCostBreakdown;
    // For transcript
    role?: string;
    transcriptType?: 'partial' | 'final';
    // For speech-update
    speechStatus?: 'started' | 'stopped';
    // For transfer-destination-request
    customer?: {
      number: string;
      name?: string;
    };
  };
}

// ============================================================================
// SERVER RESPONSE INTERFACES
// ============================================================================

export interface VapiServerResponse {
  // For assistant-request - return assistant config
  assistant?: Partial<VapiAssistantConfig>;
  // For function-call - return result
  result?: string;
  // For tool-calls - return results array
  results?: Array<{
    toolCallId: string;
    result: string;
  }>;
  // For transfer-destination-request
  destination?: VapiTransferDestination;
  // Error handling
  error?: string;
}

export interface VapiTransferDestination {
  type: 'number' | 'sip';
  number?: string;
  sipUri?: string;
  message?: string;
  description?: string;
}

// ============================================================================
// TOOL CALL CONTEXT (for webhook handlers)
// ============================================================================

export interface VapiToolCallContext {
  call: VapiCall;
  toolCallId: string;
  functionName: string;
  parameters: Record<string, unknown>;
  timestamp: string;
}

// ============================================================================
// API RESPONSE WRAPPERS
// ============================================================================

export interface VapiListResponse<T> {
  results: T[];
  metadata?: {
    page?: number;
    pageSize?: number;
    totalCount?: number;
  };
}

export interface VapiErrorResponse {
  error: {
    message: string;
    code?: string;
    details?: Record<string, unknown>;
  };
}
