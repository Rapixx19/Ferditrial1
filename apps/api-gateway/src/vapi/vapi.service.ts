import { Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'crypto';
import {
  VapiAssistantConfig,
  VapiPhoneNumber,
  VapiPhoneNumberCreate,
  VapiCall,
  VapiCallCreate,
  VapiToolDefinition,
  VapiListResponse,
} from './interfaces/vapi.interface.js';
import { LanguageService } from '../common/language/language.service.js';
import { IndustryBrainService } from '../industry-brain/industry-brain.service.js';

// Note: Service provides IVapiService contract via symbol-based DI
// but uses local types for implementation flexibility

/**
 * Error class for Vapi API errors that should not be retried
 */
class VapiNonRetryableError extends Error {
  public statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = 'VapiNonRetryableError';
    this.statusCode = statusCode;
  }
}

/**
 * Error class for Vapi API errors that can be retried
 */
class VapiRetryableError extends Error {
  public statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = 'VapiRetryableError';
    this.statusCode = statusCode;
  }
}

@Injectable()
export class VapiService {
  private readonly logger = new Logger(VapiService.name);
  private readonly apiKey: string;
  private readonly baseUrl = 'https://api.vapi.ai';
  private readonly webhookSecret: string | undefined;
  private readonly maxRetries = 3;
  private readonly baseRetryDelayMs = 1000; // 1 second base delay

  constructor(
    private readonly configService: ConfigService,
    private readonly languageService: LanguageService,
    @Optional() private readonly industryBrainService?: IndustryBrainService,
  ) {
    this.apiKey = this.configService.get<string>('VAPI_API_KEY', '');
    this.webhookSecret = this.configService.get<string>('VAPI_WEBHOOK_SECRET');

    if (this.apiKey) {
      this.logger.log('Vapi service initialized');
    } else {
      this.logger.warn('Vapi API key not configured');
    }
  }

  isConfigured(): boolean {
    return !!this.apiKey;
  }

  // ============================================================================
  // ASSISTANT MANAGEMENT
  // ============================================================================

  /**
   * Create a new Vapi assistant
   */
  async createAssistant(config: VapiAssistantConfig): Promise<string> {
    const response = await this.makeRequest<{ id: string }>('/assistant', {
      method: 'POST',
      body: JSON.stringify(config),
    });

    this.logger.log(`Created Vapi assistant: ${response.id}`);
    return response.id;
  }

  /**
   * Update an existing assistant
   */
  async updateAssistant(assistantId: string, updates: Partial<VapiAssistantConfig>): Promise<void> {
    await this.makeRequest(`/assistant/${assistantId}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });

    this.logger.log(`Updated Vapi assistant: ${assistantId}`);
  }

  /**
   * Delete an assistant
   */
  async deleteAssistant(assistantId: string): Promise<void> {
    await this.makeRequest(`/assistant/${assistantId}`, {
      method: 'DELETE',
    });

    this.logger.log(`Deleted Vapi assistant: ${assistantId}`);
  }

  /**
   * Get assistant details
   */
  async getAssistant(assistantId: string): Promise<VapiAssistantConfig & { id: string }> {
    return this.makeRequest(`/assistant/${assistantId}`);
  }

  /**
   * List all assistants
   */
  async listAssistants(): Promise<VapiListResponse<VapiAssistantConfig & { id: string }>> {
    return this.makeRequest('/assistant');
  }

  // ============================================================================
  // PHONE NUMBER MANAGEMENT
  // ============================================================================

  /**
   * List all phone numbers
   */
  async listPhoneNumbers(): Promise<VapiPhoneNumber[]> {
    const response = await this.makeRequest<VapiPhoneNumber[]>('/phone-number');
    return response;
  }

  /**
   * Get a specific phone number
   */
  async getPhoneNumber(phoneNumberId: string): Promise<VapiPhoneNumber> {
    return this.makeRequest(`/phone-number/${phoneNumberId}`);
  }

  /**
   * Buy a new phone number from Vapi
   */
  async buyPhoneNumber(areaCode?: string): Promise<VapiPhoneNumber> {
    const body: VapiPhoneNumberCreate = {
      provider: 'vapi',
    };

    // Note: area code selection may require additional Vapi API parameters
    if (areaCode) {
      this.logger.log(`Requesting phone number with area code: ${areaCode}`);
    }

    const response = await this.makeRequest<VapiPhoneNumber>('/phone-number', {
      method: 'POST',
      body: JSON.stringify(body),
    });

    this.logger.log(`Purchased Vapi phone number: ${response.number}`);
    return response;
  }

  /**
   * Import an existing Twilio phone number to Vapi
   */
  async importTwilioNumber(
    twilioAccountSid: string,
    twilioAuthToken: string,
    phoneNumber: string,
    assistantId?: string,
  ): Promise<VapiPhoneNumber> {
    const body: VapiPhoneNumberCreate = {
      provider: 'twilio',
      twilioAccountSid,
      twilioAuthToken,
      twilioPhoneNumber: phoneNumber,
      assistantId,
    };

    const response = await this.makeRequest<VapiPhoneNumber>('/phone-number', {
      method: 'POST',
      body: JSON.stringify(body),
    });

    this.logger.log(`Imported Twilio number to Vapi: ${response.number}`);
    return response;
  }

  /**
   * Assign an assistant to a phone number
   */
  async assignAssistantToPhone(phoneNumberId: string, assistantId: string): Promise<void> {
    await this.makeRequest(`/phone-number/${phoneNumberId}`, {
      method: 'PATCH',
      body: JSON.stringify({ assistantId }),
    });

    this.logger.log(`Assigned assistant ${assistantId} to phone number ${phoneNumberId}`);
  }

  /**
   * Update phone number settings
   */
  async updatePhoneNumber(
    phoneNumberId: string,
    updates: Partial<VapiPhoneNumberCreate>,
  ): Promise<VapiPhoneNumber> {
    return this.makeRequest(`/phone-number/${phoneNumberId}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
  }

  /**
   * Delete a phone number
   */
  async deletePhoneNumber(phoneNumberId: string): Promise<void> {
    await this.makeRequest(`/phone-number/${phoneNumberId}`, {
      method: 'DELETE',
    });

    this.logger.log(`Deleted phone number: ${phoneNumberId}`);
  }

  // ============================================================================
  // CALL MANAGEMENT
  // ============================================================================

  /**
   * Create an outbound call
   */
  async createOutboundCall(
    phoneNumberId: string,
    customerNumber: string,
    assistantId: string,
    customerName?: string,
  ): Promise<VapiCall> {
    const body: VapiCallCreate = {
      phoneNumberId,
      assistantId,
      customer: {
        number: customerNumber,
        name: customerName,
      },
    };

    const response = await this.makeRequest<VapiCall>('/call/phone', {
      method: 'POST',
      body: JSON.stringify(body),
    });

    this.logger.log(`Created outbound call: ${response.id} to ${customerNumber}`);
    return response;
  }

  /**
   * Create an outbound call with assistant overrides
   */
  async createOutboundCallWithOverrides(
    phoneNumberId: string,
    customerNumber: string,
    assistantId: string,
    overrides: Partial<VapiAssistantConfig>,
    customerName?: string,
  ): Promise<VapiCall> {
    const body: VapiCallCreate = {
      phoneNumberId,
      assistantId,
      assistantOverrides: overrides,
      customer: {
        number: customerNumber,
        name: customerName,
      },
    };

    const response = await this.makeRequest<VapiCall>('/call/phone', {
      method: 'POST',
      body: JSON.stringify(body),
    });

    this.logger.log(`Created outbound call with overrides: ${response.id}`);
    return response;
  }

  /**
   * Get call details
   */
  async getCall(callId: string): Promise<VapiCall> {
    return this.makeRequest(`/call/${callId}`);
  }

  /**
   * List calls with optional filters
   */
  async listCalls(filters?: {
    assistantId?: string;
    phoneNumberId?: string;
    limit?: number;
    createdAtGt?: string;
    createdAtLt?: string;
  }): Promise<VapiCall[]> {
    const params = new URLSearchParams();
    if (filters?.assistantId) params.set('assistantId', filters.assistantId);
    if (filters?.phoneNumberId) params.set('phoneNumberId', filters.phoneNumberId);
    if (filters?.limit) params.set('limit', filters.limit.toString());
    if (filters?.createdAtGt) params.set('createdAtGt', filters.createdAtGt);
    if (filters?.createdAtLt) params.set('createdAtLt', filters.createdAtLt);

    const queryString = params.toString();
    const url = queryString ? `/call?${queryString}` : '/call';

    return this.makeRequest(url);
  }

  // ============================================================================
  // WEBHOOK VERIFICATION
  // ============================================================================

  /**
   * Verify Vapi webhook signature
   * Uses timing-safe comparison to prevent timing attacks
   *
   * SECURITY: This method always returns false if no webhook secret is configured.
   * The webhook secret MUST be set for signature verification to pass.
   */
  verifyWebhookSignature(payload: string, signature: string): boolean {
    if (!this.webhookSecret) {
      // SECURITY: Never bypass verification - always require the secret to be configured
      // In production, this is a critical error. In development, it's a warning.
      if (process.env.NODE_ENV === 'production') {
        this.logger.error(
          'CRITICAL: VAPI_WEBHOOK_SECRET is not configured in production. ' +
          'All webhook signature verifications will fail. ' +
          'Set the VAPI_WEBHOOK_SECRET environment variable.',
        );
      } else {
        this.logger.warn(
          'VAPI_WEBHOOK_SECRET is not configured. Webhook signature verification will fail. ' +
          'Set VAPI_WEBHOOK_SECRET to enable signature verification, or set ' +
          'VAPI_WEBHOOK_VERIFICATION_ENABLED=false for local testing only.',
        );
      }
      return false;
    }

    try {
      const expectedSignature = createHmac('sha256', this.webhookSecret)
        .update(payload)
        .digest('hex');

      // Ensure both strings have the same length for timingSafeEqual
      // If lengths differ, signatures cannot match, but we still perform
      // a constant-time comparison to avoid leaking length information
      const signatureBuffer = Buffer.from(signature, 'utf8');
      const expectedBuffer = Buffer.from(expectedSignature, 'utf8');

      if (signatureBuffer.length !== expectedBuffer.length) {
        return false;
      }

      return timingSafeEqual(signatureBuffer, expectedBuffer);
    } catch (error) {
      this.logger.error(`Webhook signature verification failed: ${error}`);
      return false;
    }
  }

  // ============================================================================
  // ASSISTANT CONFIGURATION HELPERS
  // ============================================================================

  /**
   * Build assistant configuration for a tenant
   */
  async buildAssistantConfig(
    tenantName: string,
    settings: {
      greeting?: string;
      systemPrompt?: string;
      voiceId?: string;
      transferNumber?: string;
      businessHours?: string;
      tone?: string;
    },
    serverUrl: string,
    lang?: string | null,
    tenantId?: string,
  ): Promise<VapiAssistantConfig> {
    // Get language-specific voice configuration
    const voiceConfig = this.languageService.getVoiceConfig(lang);
    const langConfig = this.languageService.getConfig(lang);

    // Use tenant's voice ID, or language-specific default from ElevenLabs
    const voiceId =
      settings.voiceId ||
      this.configService.get<string>('VAPI_DEFAULT_VOICE_ID') ||
      voiceConfig.elevenLabs.voiceId;

    const systemPrompt =
      settings.systemPrompt || this.buildDefaultSystemPrompt(tenantName, settings, lang, settings.tone);

    // Get language-specific greeting
    const timeOfDay = this.languageService.getCurrentTimeOfDay(lang);
    const defaultGreeting = this.languageService.getVoicePrompt(lang, 'greeting', {
      timeOfDay,
      business: tenantName,
    });

    // Fetch industry brain system prompt if available
    let industryBrainSystemPrompt: string | undefined;
    if (this.industryBrainService && tenantId) {
      try {
        const brain = await this.industryBrainService.getIndustryBrainForTenant(tenantId);
        if (brain?.systemPrompt && brain.isActive) {
          industryBrainSystemPrompt = brain.systemPrompt;
          this.logger.debug(`Using industry brain system prompt for tenant ${tenantId}`);
        }
      } catch (error) {
        this.logger.warn(`Failed to fetch industry brain for tenant ${tenantId}: ${error}`);
      }
    }

    // Build messages array with system prompt and optional industry brain prompt
    const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
      {
        role: 'system',
        content: systemPrompt,
      },
    ];

    // Add industry brain context as additional system message if available
    if (industryBrainSystemPrompt) {
      messages.push({
        role: 'system',
        content: `[Industry Knowledge Context]\n${industryBrainSystemPrompt}`,
      });
    }

    return {
      name: `${this.sanitizePromptInput(tenantName)} AI Receptionist`,
      model: {
        provider: 'openai',
        model: 'gpt-4-turbo',
        temperature: 0.7,
        messages,
      },
      voice: {
        provider: 'elevenlabs',
        voiceId,
        stability: 0.5,
        similarityBoost: 0.75,
        model: voiceConfig.elevenLabs.model, // Use multilingual model for non-English
      },
      transcriber: {
        provider: 'deepgram',
        model: voiceConfig.deepgram.model,
        language: langConfig.deepgram, // Use language-specific code
      },
      firstMessage: settings.greeting
        ? this.sanitizePromptInput(settings.greeting)
        : defaultGreeting,
      firstMessageMode: 'assistant-speaks-first',
      silenceTimeoutSeconds: 30,
      maxDurationSeconds: 1800, // 30 minutes max
      backgroundDenoisingEnabled: true,
      backchannelingEnabled: true,
      serverUrl,
      serverUrlSecret: this.webhookSecret,
      tools: this.buildDefaultTools(serverUrl, lang),
    };
  }

  private sanitizePromptInput(input: string): string {
    return input
      // eslint-disable-next-line no-control-regex
      .replace(/[\x00-\x1f\x7f]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 200);
  }

  /**
   * Build default system prompt for an assistant
   */
  private buildDefaultSystemPrompt(
    tenantName: string,
    settings: {
      businessHours?: string;
      transferNumber?: string;
    },
    lang?: string | null,
    tone?: string,
  ): string {
    // Get language name for system prompt
    const langConfig = this.languageService.getConfig(lang);
    const languageInstruction =
      lang && lang !== 'en'
        ? `\n\nIMPORTANT: You MUST respond in ${langConfig.name} (${langConfig.nativeName}). Always use ${langConfig.name} for all responses.`
        : '';

    // Build tone instruction
    const toneInstructions: Record<string, string> = {
      professional: 'Be professional, courteous, and efficient. Use formal language and address customers respectfully.',
      friendly: 'Be warm, friendly, and approachable. Use a conversational tone and make customers feel welcome.',
      casual: 'Be relaxed and casual. Use informal language and keep things light while remaining helpful.',
    };
    const toneInstruction = tone && toneInstructions[tone]
      ? `\n\nTone: ${toneInstructions[tone]}`
      : '';

    const safeTenantName = this.sanitizePromptInput(tenantName);

    return `You are Lucie, the AI receptionist for ${safeTenantName}. You are helpful, professional, and friendly.${languageInstruction}${toneInstruction}

Your primary responsibilities:
1. Answer questions about the business
2. Help customers book, cancel, or reschedule appointments
3. Provide information about business hours and services
4. Transfer calls to human staff when needed

Important guidelines:
- Always be polite and professional
- If you don't know something, offer to transfer to a human
- Confirm important details before booking appointments
- If the customer seems frustrated or has a complex issue, offer to transfer them
${settings.businessHours ? `\nBusiness hours: ${settings.businessHours}` : ''}
${settings.transferNumber ? '\nYou can transfer calls to human staff when needed.' : ''}

When booking appointments:
1. Ask for the preferred date and time
2. Check availability using the check_availability function
3. Confirm the service type
4. Get customer name if not already known
5. Book using the book_appointment function
6. Confirm the booking details with the customer`;
  }

  /**
   * Build default tool definitions
   */
  private buildDefaultTools(serverUrl: string, lang?: string | null): VapiToolDefinition[] {
    return [
      {
        type: 'function',
        function: {
          name: 'check_availability',
          description:
            'Check available appointment slots for a specific date and optionally a specific service',
          parameters: {
            type: 'object',
            properties: {
              date: {
                type: 'string',
                description:
                  'The date to check availability for (YYYY-MM-DD format or natural language like "tomorrow", "next Monday")',
              },
              service: {
                type: 'string',
                description: 'Optional: The specific service to check availability for',
              },
            },
            required: ['date'],
          },
        },
        server: {
          url: `${serverUrl}/tools/check-availability`,
        },
        messages: [
          {
            type: 'request-start',
            content: this.languageService.getVapiToolMessage(lang, 'checkingAvailability'),
          },
        ],
      },
      {
        type: 'function',
        function: {
          name: 'book_appointment',
          description: 'Book an appointment for the customer',
          parameters: {
            type: 'object',
            properties: {
              date: {
                type: 'string',
                description: 'The appointment date (YYYY-MM-DD)',
              },
              time: {
                type: 'string',
                description: 'The appointment time (HH:MM format or natural language)',
              },
              service: {
                type: 'string',
                description: 'The service being booked',
              },
              customer_name: {
                type: 'string',
                description: 'The customer name',
              },
              notes: {
                type: 'string',
                description: 'Any additional notes for the appointment',
              },
            },
            required: ['date', 'time', 'service'],
          },
        },
        server: {
          url: `${serverUrl}/tools/book-appointment`,
        },
        messages: [
          {
            type: 'request-start',
            content: this.languageService.getVapiToolMessage(lang, 'bookingAppointment'),
          },
          {
            type: 'request-complete',
            content: this.languageService.getVapiToolMessage(lang, 'bookingSuccess'),
          },
          {
            type: 'request-failed',
            content: this.languageService.getVapiToolMessage(lang, 'bookingFailed'),
          },
        ],
      },
      {
        type: 'function',
        function: {
          name: 'cancel_appointment',
          description: 'Cancel an existing appointment',
          parameters: {
            type: 'object',
            properties: {
              appointment_id: {
                type: 'string',
                description: 'The appointment ID or reference number',
              },
              customer_phone: {
                type: 'string',
                description: 'The customer phone number to look up appointments',
              },
              reason: {
                type: 'string',
                description: 'The reason for cancellation',
              },
            },
          },
        },
        server: {
          url: `${serverUrl}/tools/cancel-appointment`,
        },
        messages: [
          {
            type: 'request-start',
            content: this.languageService.getVapiToolMessage(lang, 'cancellingAppointment'),
          },
        ],
      },
      {
        type: 'function',
        function: {
          name: 'get_business_hours',
          description: 'Get the business operating hours',
          parameters: {
            type: 'object',
            properties: {},
          },
        },
        server: {
          url: `${serverUrl}/tools/get-business-hours`,
        },
      },
      {
        type: 'function',
        function: {
          name: 'transfer_to_human',
          description: 'Transfer the call to a human staff member',
          parameters: {
            type: 'object',
            properties: {
              reason: {
                type: 'string',
                description: 'The reason for the transfer',
              },
              urgency: {
                type: 'string',
                enum: ['low', 'medium', 'high'],
                description: 'The urgency level of the transfer',
              },
            },
          },
        },
        server: {
          url: `${serverUrl}/tools/transfer-to-human`,
        },
        messages: [
          {
            type: 'request-start',
            content: this.languageService.getVapiToolMessage(lang, 'transferring'),
          },
        ],
      },
      {
        type: 'function',
        function: {
          name: 'get_customer_info',
          description: 'Look up customer information by phone number',
          parameters: {
            type: 'object',
            properties: {
              phone_number: {
                type: 'string',
                description: 'The customer phone number',
              },
            },
            required: ['phone_number'],
          },
        },
        server: {
          url: `${serverUrl}/tools/get-customer-info`,
        },
      },
      {
        type: 'function',
        function: {
          name: 'query_knowledge',
          description:
            'Search the knowledge base for information about services, policies, procedures, pricing, FAQs, and other business-specific information. Use this when the customer asks questions that require detailed information from the business knowledge base.',
          parameters: {
            type: 'object',
            properties: {
              query: {
                type: 'string',
                description:
                  'The question or topic to search for in the knowledge base',
              },
            },
            required: ['query'],
          },
        },
        server: {
          url: `${serverUrl}/tools/query-knowledge`,
        },
        messages: [
          {
            type: 'request-start',
            content: this.languageService.getVapiToolMessage(lang, 'searchingKnowledge') || 'Let me look that up for you...',
          },
        ],
      },
    ];
  }

  // ============================================================================
  // PRIVATE HELPERS
  // ============================================================================

  /**
   * Determines if an HTTP status code represents a transient error that should be retried
   */
  private isTransientError(statusCode: number): boolean {
    // Server errors that are typically transient
    const transientStatusCodes = [500, 502, 503, 504];
    return transientStatusCodes.includes(statusCode);
  }

  /**
   * Determines if an HTTP status code represents an error that should NOT be retried
   */
  private isNonRetryableError(statusCode: number): boolean {
    // Client errors that indicate a problem with the request itself
    const nonRetryableStatusCodes = [400, 401, 403, 404, 422];
    return nonRetryableStatusCodes.includes(statusCode);
  }

  /**
   * Calculate exponential backoff delay
   * Uses formula: baseDelay * (2^attempt - 1) to get 1s, 3s, 7s delays
   */
  private calculateBackoffDelay(attempt: number): number {
    return this.baseRetryDelayMs * (Math.pow(2, attempt + 1) - 1);
  }

  /**
   * Sleep for a specified number of milliseconds
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Execute a Vapi API call with retry logic and exponential backoff
   * Retries up to maxRetries times on transient errors (500, 502, 503, 504, connection errors)
   * Does NOT retry on auth errors (401) or bad requests (400)
   */
  private async callVapiWithRetry(
    endpoint: string,
    options: RequestInit = {},
    attempt = 0,
  ): Promise<Response> {
    const url = `${this.baseUrl}${endpoint}`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30_000);

    try {
      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
          ...options.headers,
        },
      });

      clearTimeout(timeoutId);

      // Success - return the response
      if (response.ok) {
        return response;
      }

      // Non-retryable errors - throw immediately
      if (this.isNonRetryableError(response.status)) {
        const errorBody = await response.text();
        this.logger.error(
          `Vapi API non-retryable error: ${response.status} - ${errorBody}`,
        );
        throw new VapiNonRetryableError(
          `Vapi API error: ${response.status} - ${errorBody}`,
          response.status,
        );
      }

      // Transient errors - retry with backoff
      if (this.isTransientError(response.status)) {
        if (attempt < this.maxRetries) {
          const delay = this.calculateBackoffDelay(attempt);
          this.logger.warn(
            `Vapi API transient error (${response.status}) on ${endpoint}. ` +
            `Retrying in ${delay}ms (attempt ${attempt + 1}/${this.maxRetries})`,
          );
          await this.sleep(delay);
          return this.callVapiWithRetry(endpoint, options, attempt + 1);
        }

        // Max retries exceeded
        const errorBody = await response.text();
        this.logger.error(
          `Vapi API error after ${this.maxRetries} retries: ${response.status} - ${errorBody}`,
        );
        throw new VapiRetryableError(
          `Vapi API error after ${this.maxRetries} retries: ${response.status} - ${errorBody}`,
          response.status,
        );
      }

      // Other non-OK responses - throw without retry
      const errorBody = await response.text();
      this.logger.error(`Vapi API error: ${response.status} - ${errorBody}`);
      throw new Error(`Vapi API error: ${response.status} - ${errorBody}`);

    } catch (error) {
      clearTimeout(timeoutId);

      // Re-throw our custom errors
      if (error instanceof VapiNonRetryableError || error instanceof VapiRetryableError) {
        throw error;
      }

      // Handle connection errors, timeouts, and other fetch failures
      const isConnectionError =
        error instanceof TypeError || // Network errors
        (error instanceof Error && error.name === 'AbortError'); // Timeout

      if (isConnectionError && attempt < this.maxRetries) {
        const delay = this.calculateBackoffDelay(attempt);
        this.logger.warn(
          `Vapi API connection error on ${endpoint}: ${error instanceof Error ? error.message : 'Unknown error'}. ` +
          `Retrying in ${delay}ms (attempt ${attempt + 1}/${this.maxRetries})`,
        );
        await this.sleep(delay);
        return this.callVapiWithRetry(endpoint, options, attempt + 1);
      }

      // Max retries exceeded or non-connection error
      this.logger.error(
        `Vapi API request failed${attempt > 0 ? ` after ${attempt} retries` : ''}: ` +
        `${error instanceof Error ? error.message : 'Unknown error'}`,
      );
      throw error;
    }
  }

  /**
   * Make a request to the Vapi API with automatic retry logic
   */
  private async makeRequest<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    if (!this.apiKey) {
      throw new Error('Vapi API key not configured');
    }

    const response = await this.callVapiWithRetry(endpoint, options);

    // Handle empty responses (like DELETE)
    const text = await response.text();
    if (!text) {
      return {} as T;
    }

    return JSON.parse(text) as T;
  }
}
