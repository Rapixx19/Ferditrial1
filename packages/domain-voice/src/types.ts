/**
 * Domain types for voice/AI operations.
 * These types define the contract for voice AI services (Vapi, AI NLP).
 */

// =============================================================================
// ASSISTANT CONFIGURATION
// =============================================================================

export interface VoiceModelConfig {
  provider: 'openai' | 'anthropic' | 'together' | 'groq';
  model: string;
  temperature?: number;
  messages?: Array<{
    role: 'system' | 'user' | 'assistant';
    content: string;
  }>;
}

export interface VoiceConfig {
  provider: 'elevenlabs' | 'deepgram' | 'playht';
  voiceId: string;
  stability?: number;
  similarityBoost?: number;
  model?: string;
}

export interface TranscriberConfig {
  provider: 'deepgram' | 'gladia' | 'assembly';
  model?: string;
  language?: string;
}

export interface ToolParameter {
  type: string;
  description?: string;
  enum?: string[];
}

export interface ToolDefinition {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: {
      type: 'object';
      properties: Record<string, ToolParameter>;
      required?: string[];
    };
  };
  server?: {
    url: string;
  };
  messages?: Array<{
    type: 'request-start' | 'request-complete' | 'request-failed';
    content: string;
  }>;
}

export interface AssistantConfig {
  name: string;
  model: VoiceModelConfig;
  voice: VoiceConfig;
  transcriber: TranscriberConfig;
  firstMessage?: string;
  firstMessageMode?: 'assistant-speaks-first' | 'assistant-waits-for-user';
  silenceTimeoutSeconds?: number;
  maxDurationSeconds?: number;
  backgroundDenoisingEnabled?: boolean;
  backchannelingEnabled?: boolean;
  serverUrl?: string;
  serverUrlSecret?: string;
  tools?: ToolDefinition[];
}

export interface Assistant extends AssistantConfig {
  id: string;
  createdAt?: Date;
  updatedAt?: Date;
}

// =============================================================================
// PHONE NUMBER TYPES
// =============================================================================

export type PhoneNumberProvider = 'vapi' | 'twilio' | 'vonage';

export interface PhoneNumber {
  id: string;
  provider: PhoneNumberProvider;
  number: string;
  name?: string;
  assistantId?: string;
  createdAt?: Date;
}

export interface ImportPhoneNumberInput {
  provider: 'twilio';
  twilioAccountSid: string;
  twilioAuthToken: string;
  twilioPhoneNumber: string;
  assistantId?: string;
}

export interface BuyPhoneNumberInput {
  areaCode?: string;
}

// =============================================================================
// CALL TYPES
// =============================================================================

export type CallStatus =
  | 'queued'
  | 'ringing'
  | 'in-progress'
  | 'forwarding'
  | 'ended';

export type CallEndedReason =
  | 'assistant-ended-call'
  | 'customer-ended-call'
  | 'voicemail'
  | 'max-duration-reached'
  | 'error'
  | 'silence-timed-out'
  | 'assistant-forwarded-call'
  | 'unknown';

export interface CallCustomer {
  number: string;
  name?: string;
}

export interface Call {
  id: string;
  status: CallStatus;
  phoneNumberId?: string;
  assistantId?: string;
  customer?: CallCustomer;
  transcript?: string;
  summary?: string;
  analysis?: CallAnalysis;
  startedAt?: Date;
  endedAt?: Date;
  endedReason?: CallEndedReason;
  durationSeconds?: number;
  cost?: number;
}

export interface CallAnalysis {
  summary?: string;
  sentiment?: 'positive' | 'neutral' | 'negative';
  successfulOutcome?: boolean;
  structuredData?: Record<string, unknown>;
}

export interface CreateOutboundCallInput {
  phoneNumberId: string;
  assistantId: string;
  customerNumber: string;
  customerName?: string;
  assistantOverrides?: Partial<AssistantConfig>;
}

export interface ListCallsFilter {
  assistantId?: string;
  phoneNumberId?: string;
  limit?: number;
  createdAtGt?: string;
  createdAtLt?: string;
}

// =============================================================================
// AI NLP TYPES
// =============================================================================

export interface IntentClassificationResult {
  intent: string;
  category: string;
  confidence: number;
  subIntents?: string[];
  entities?: Record<string, string>;
  requiresHuman: boolean;
}

export interface SentimentAnalysisResult {
  sentiment: 'positive' | 'neutral' | 'negative' | 'frustrated';
  confidence: number;
  emotions?: Record<string, number>;
  escalationRisk: boolean;
}

export interface ExtractedEntity {
  type: string;
  value: string;
  normalizedValue?: string;
  confidence: number;
}

export interface EntityExtractionResult {
  entities: ExtractedEntity[];
  rawEntities: Record<string, string>;
}

export interface RagSourceCitation {
  documentId: string;
  pageNumber?: number;
  similarity: number;
  preview: string;
}

export interface ResponseGenerationResult {
  response: string;
  suggestedActions?: string[];
  requiresConfirmation: boolean;
  twimlHint?: string;
  ragSources?: RagSourceCitation[];
}

export interface FullAnalysisResult {
  intent: IntentClassificationResult;
  sentiment: SentimentAnalysisResult;
  entities: EntityExtractionResult;
  suggestedResponse?: ResponseGenerationResult;
  ragMetadata?: {
    used: boolean;
    sources: RagSourceCitation[];
    tokensUsed: number;
  };
}

// =============================================================================
// ASSISTANT BUILD CONFIG
// =============================================================================

export interface AssistantBuildSettings {
  greeting?: string;
  systemPrompt?: string;
  voiceId?: string;
  transferNumber?: string;
  businessHours?: string;
  tone?: 'professional' | 'friendly' | 'casual';
}
