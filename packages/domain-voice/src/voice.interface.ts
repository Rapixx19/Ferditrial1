/**
 * Voice Service Interfaces
 *
 * These interfaces define the contract for voice AI operations.
 * They can be implemented by:
 * - Direct service (VapiService, AiClientService) for monolithic deployment
 * - Proxy service for microservice deployment
 */

import {
  Assistant,
  AssistantConfig,
  AssistantBuildSettings,
  PhoneNumber,
  ImportPhoneNumberInput,
  Call,
  CreateOutboundCallInput,
  ListCallsFilter,
  IntentClassificationResult,
  SentimentAnalysisResult,
  EntityExtractionResult,
  ResponseGenerationResult,
  FullAnalysisResult,
} from './types.js';

// =============================================================================
// VAPI SERVICE INTERFACE
// =============================================================================

/**
 * Interface for Vapi voice AI operations.
 * Handles assistant management, phone numbers, and calls.
 */
export interface IVapiService {
  /**
   * Check if the Vapi service is configured with valid credentials.
   */
  isConfigured(): boolean;

  // ============================================================================
  // ASSISTANT MANAGEMENT
  // ============================================================================

  /**
   * Create a new voice assistant.
   * @returns The assistant ID
   */
  createAssistant(config: AssistantConfig): Promise<string>;

  /**
   * Update an existing assistant's configuration.
   */
  updateAssistant(assistantId: string, updates: Partial<AssistantConfig>): Promise<void>;

  /**
   * Delete an assistant.
   */
  deleteAssistant(assistantId: string): Promise<void>;

  /**
   * Get assistant details by ID.
   */
  getAssistant(assistantId: string): Promise<Assistant>;

  /**
   * List all assistants.
   */
  listAssistants(): Promise<{ data: Assistant[] }>;

  /**
   * Build assistant configuration for a tenant.
   * Creates a customized assistant config based on tenant settings.
   */
  buildAssistantConfig(
    tenantName: string,
    settings: AssistantBuildSettings,
    serverUrl: string,
    language?: string | null,
    tenantId?: string,
  ): Promise<AssistantConfig>;

  // ============================================================================
  // PHONE NUMBER MANAGEMENT
  // ============================================================================

  /**
   * List all phone numbers.
   */
  listPhoneNumbers(): Promise<PhoneNumber[]>;

  /**
   * Get a specific phone number by ID.
   */
  getPhoneNumber(phoneNumberId: string): Promise<PhoneNumber>;

  /**
   * Buy a new phone number.
   */
  buyPhoneNumber(areaCode?: string): Promise<PhoneNumber>;

  /**
   * Import an existing Twilio phone number.
   */
  importTwilioNumber(input: ImportPhoneNumberInput): Promise<PhoneNumber>;

  /**
   * Assign an assistant to a phone number.
   */
  assignAssistantToPhone(phoneNumberId: string, assistantId: string): Promise<void>;

  /**
   * Update phone number settings.
   */
  updatePhoneNumber(
    phoneNumberId: string,
    updates: Partial<ImportPhoneNumberInput>,
  ): Promise<PhoneNumber>;

  /**
   * Delete a phone number.
   */
  deletePhoneNumber(phoneNumberId: string): Promise<void>;

  // ============================================================================
  // CALL MANAGEMENT
  // ============================================================================

  /**
   * Create an outbound call.
   */
  createOutboundCall(input: CreateOutboundCallInput): Promise<Call>;

  /**
   * Create an outbound call with assistant configuration overrides.
   */
  createOutboundCallWithOverrides(
    input: CreateOutboundCallInput & { assistantOverrides: Partial<AssistantConfig> },
  ): Promise<Call>;

  /**
   * Get call details by ID.
   */
  getCall(callId: string): Promise<Call>;

  /**
   * List calls with optional filters.
   */
  listCalls(filters?: ListCallsFilter): Promise<Call[]>;

  // ============================================================================
  // WEBHOOK VERIFICATION
  // ============================================================================

  /**
   * Verify Vapi webhook signature.
   * @returns true if signature is valid
   */
  verifyWebhookSignature(payload: string, signature: string): boolean;
}

// =============================================================================
// AI CLIENT SERVICE INTERFACE
// =============================================================================

/**
 * Interface for AI NLP operations.
 * Handles intent classification, sentiment analysis, entity extraction, and response generation.
 */
export interface IAiClientService {
  /**
   * Classify the intent of customer text.
   */
  classifyIntent(
    text: string,
    tenantId: string,
    context?: Record<string, unknown>,
  ): Promise<IntentClassificationResult>;

  /**
   * Analyze the sentiment of customer text.
   */
  analyzeSentiment(text: string, tenantId: string): Promise<SentimentAnalysisResult>;

  /**
   * Extract named entities from text.
   */
  extractEntities(
    text: string,
    tenantId: string,
    entityTypes?: string[],
  ): Promise<EntityExtractionResult>;

  /**
   * Generate an AI response based on intent and context.
   */
  generateResponse(
    intent: string,
    tenantId: string,
    context: Record<string, unknown>,
    customerContext?: Record<string, unknown>,
    knowledgeContext?: string,
    tone?: string,
    industryBrainId?: string,
  ): Promise<ResponseGenerationResult>;

  /**
   * Perform full analysis of customer text.
   * Combines intent classification, sentiment analysis, entity extraction,
   * and optionally generates a response.
   */
  fullAnalysis(
    text: string,
    tenantId: string,
    context?: Record<string, unknown>,
    generateResponse?: boolean,
    industryBrainId?: string,
  ): Promise<FullAnalysisResult>;
}

// =============================================================================
// DEPENDENCY INJECTION SYMBOLS
// =============================================================================

/**
 * Symbol for VAPI service dependency injection.
 */
export const VAPI_SERVICE = Symbol('IVapiService');

/**
 * Symbol for AI Client service dependency injection.
 */
export const AI_CLIENT_SERVICE = Symbol('IAiClientService');
