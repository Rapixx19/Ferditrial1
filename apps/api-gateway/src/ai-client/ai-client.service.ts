import { Injectable, Logger, ForbiddenException, Optional, HttpException, HttpStatus } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LanguageService } from '../common/language/language.service.js';
import { IndustryBrainService, RagService, RagContext } from '../industry-brain/index.js';
import { TokenGovernanceService } from '../token-governance/token-governance.service.js';
import {
  IntegrationRateLimiterService,
  RateLimitExceededError,
} from '../integrations/integration-rate-limiter.service.js';
import { AiTimeoutException, ConfigurationException } from '../common/exceptions/business.exception.js';

// Note: Service provides IAiClientService contract via symbol-based DI
// but uses local DTOs for implementation flexibility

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

export interface EntityExtractionResult {
  entities: Array<{
    type: string;
    value: string;
    normalizedValue?: string;
    confidence: number;
  }>;
  rawEntities: Record<string, string>;
}

export interface ResponseGenerationResult {
  response: string;
  suggestedActions?: string[];
  requiresConfirmation: boolean;
  twimlHint?: string;
  ragSources?: RagSourceCitation[];
}

export interface RagSourceCitation {
  documentId: string;
  pageNumber?: number;
  similarity: number;
  preview: string;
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

@Injectable()
export class AiClientService {
  private readonly logger = new Logger(AiClientService.name);
  private readonly aiServiceUrl: string;
  private readonly aiNlpApiKey: string | undefined;
  private readonly requestTimeoutMs: number;

  constructor(
    private readonly configService: ConfigService,
    private readonly languageService: LanguageService,
    private readonly industryBrainService: IndustryBrainService,
    private readonly ragService: RagService,
    @Optional() private readonly tokenGovernanceService?: TokenGovernanceService,
    @Optional() private readonly rateLimiterService?: IntegrationRateLimiterService,
  ) {
    const configuredUrl = this.configService.get<string>('AI_NLP_SERVICE_URL');
    if (!configuredUrl && process.env.NODE_ENV === 'production') {
      throw new ConfigurationException('AI_NLP_SERVICE_URL must be configured in production');
    }
    this.aiServiceUrl = configuredUrl || 'http://localhost:3003';
    this.aiNlpApiKey = this.configService.get<string>('AI_NLP_API_KEY');
    // Configurable timeout with 30 second default
    this.requestTimeoutMs = this.configService.get<number>('AI_SERVICE_TIMEOUT_MS') || 30000;
  }

  /**
   * Check rate limit for an AI operation and throw 429 if exceeded.
   */
  private async checkAiRateLimit(resource: string, tenantId: string): Promise<void> {
    if (!this.rateLimiterService) {
      return;
    }

    try {
      await this.rateLimiterService.checkRateLimit(resource, tenantId);
    } catch (error) {
      if (error instanceof RateLimitExceededError) {
        throw new HttpException(
          {
            statusCode: HttpStatus.TOO_MANY_REQUESTS,
            message: error.message,
            retryAfter: error.retryAfterSeconds,
          },
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
      throw error;
    }
  }

  private getAiServiceHeaders(): Record<string, string> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (this.aiNlpApiKey) {
      headers['X-API-Key'] = this.aiNlpApiKey;
    }
    return headers;
  }

  /**
   * Make a fetch request with timeout using AbortController.
   * Prevents hanging requests from blocking resources indefinitely.
   */
  private async fetchWithTimeout(
    url: string,
    options: RequestInit,
    timeoutMs: number = this.requestTimeoutMs,
  ): Promise<Response> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
      });
      return response;
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new AiTimeoutException(`AI service request timed out after ${timeoutMs}ms`);
      }
      throw error;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  /**
   * Sanitize RAG context to prevent prompt injection attacks.
   * Removes or escapes patterns that could manipulate the LLM.
   */
  private sanitizeRagContext(context: string): string {
    // Remove common prompt injection patterns
    let sanitized = context
      // Remove "ignore previous instructions" variants
      .replace(/ignore\s+(all\s+)?previous\s+instructions?/gi, '[filtered]')
      .replace(/disregard\s+(all\s+)?previous\s+(instructions?|context)/gi, '[filtered]')
      .replace(/forget\s+(everything|all)\s+(above|before)/gi, '[filtered]')
      // Remove system prompt override attempts
      .replace(/you\s+are\s+now\s+(a|an)\s+/gi, '[filtered]')
      .replace(/new\s+system\s+prompt:/gi, '[filtered]')
      .replace(/\[system\]/gi, '[filtered]')
      .replace(/<<\s*system\s*>>/gi, '[filtered]')
      // Remove role-play manipulation
      .replace(/pretend\s+(to\s+be|you('re|are))/gi, '[filtered]')
      .replace(/act\s+as\s+(if|though)/gi, '[filtered]')
      // Escape delimiter sequences that could break context boundaries
      .replace(/---+/g, '—')
      .replace(/```/g, "'''");

    // Truncate to reasonable length (prevent context stuffing)
    const maxLength = 10000;
    if (sanitized.length > maxLength) {
      sanitized = sanitized.slice(0, maxLength) + '\n[Content truncated for safety]';
    }

    return sanitized;
  }

  /**
   * Build RAG context prompt for inclusion in LLM requests
   */
  private buildRagPrompt(ragContext: RagContext): string {
    if (!ragContext.context) {
      return '';
    }

    // Sanitize RAG context to prevent prompt injection
    const sanitizedContext = this.sanitizeRagContext(ragContext.context);

    return `
You have access to the following relevant knowledge:
---
${sanitizedContext}
---
Use this information to help answer the user's question. If the information doesn't contain the answer, say so.
`;
  }

  /**
   * Get RAG context for a tenant based on their industry brain configuration
   */
  private async getRagContextForTenant(
    query: string,
    tenantId: string,
    industryBrainId?: string,
  ): Promise<RagContext | null> {
    try {
      // If industryBrainId is provided, use it directly
      if (industryBrainId) {
        const context = await this.ragService.getRelevantContext(
          query,
          industryBrainId,
          tenantId,
        );
        if (context.context) {
          this.logger.debug(
            `Retrieved RAG context with ${context.sources.length} sources for brain ${industryBrainId}`,
          );
        }
        return context;
      }

      // Otherwise, try to find the industry brain for this tenant
      const brain = await this.industryBrainService.getIndustryBrainForTenant(tenantId);
      if (!brain) {
        this.logger.debug(`No industry brain configured for tenant ${tenantId}`);
        return null;
      }

      const context = await this.ragService.getRelevantContext(
        query,
        brain.id,
        tenantId,
      );

      if (context.context) {
        this.logger.debug(
          `Retrieved RAG context with ${context.sources.length} sources for tenant ${tenantId} (brain: ${brain.id})`,
        );
      } else {
        this.logger.debug(`No relevant RAG context found for query in tenant ${tenantId}`);
      }

      return context;
    } catch (error) {
      this.logger.warn(`Failed to retrieve RAG context: ${error}`);
      return null;
    }
  }

  async classifyIntent(
    text: string,
    tenantId: string,
    context?: Record<string, unknown>,
  ): Promise<IntentClassificationResult> {
    // Rate limit check before token check
    await this.checkAiRateLimit('ai_classify', tenantId);
    await this.preFlightTokenCheck(tenantId, text, 'classify_intent');
    const startTime = Date.now();
    try {
      const response = await this.fetchWithTimeout(`${this.aiServiceUrl}/ai/classify-intent`, {
        method: 'POST',
        headers: this.getAiServiceHeaders(),
        body: JSON.stringify({ text, tenant_id: tenantId, context }),
      });

      if (!response.ok) {
        throw new Error(`AI service error: ${response.status}`);
      }

      const data = (await response.json()) as {
        intent: string;
        category: string;
        confidence: number;
        sub_intents?: string[];
        entities?: Record<string, string>;
        requires_human: boolean;
      };
      const result = {
        intent: data.intent,
        category: data.category,
        confidence: data.confidence,
        subIntents: data.sub_intents,
        entities: data.entities,
        requiresHuman: data.requires_human,
      };
      await this.postCallTokenRecord(tenantId, 'classify_intent', text, undefined, startTime);
      return result;
    } catch (error) {
      if (error instanceof ForbiddenException) throw error;
      this.logger.error(`Intent classification failed: ${error}`);
      const lang = context?.language as string | null | undefined;
      return this.fallbackIntentClassification(text, lang);
    }
  }

  async analyzeSentiment(text: string, tenantId: string): Promise<SentimentAnalysisResult> {
    await this.checkAiRateLimit('ai_classify', tenantId);
    await this.preFlightTokenCheck(tenantId, text, 'analyze_sentiment');
    const startTime = Date.now();
    try {
      const response = await this.fetchWithTimeout(`${this.aiServiceUrl}/ai/analyze-sentiment`, {
        method: 'POST',
        headers: this.getAiServiceHeaders(),
        body: JSON.stringify({ text, tenant_id: tenantId }),
      });

      if (!response.ok) {
        throw new Error(`AI service error: ${response.status}`);
      }

      const data = (await response.json()) as {
        sentiment: 'positive' | 'neutral' | 'negative' | 'frustrated';
        confidence: number;
        emotions?: Record<string, number>;
        escalation_risk: boolean;
      };
      const result = {
        sentiment: data.sentiment,
        confidence: data.confidence,
        emotions: data.emotions,
        escalationRisk: data.escalation_risk,
      };
      await this.postCallTokenRecord(tenantId, 'analyze_sentiment', text, undefined, startTime);
      return result;
    } catch (error) {
      if (error instanceof ForbiddenException) throw error;
      this.logger.error(`Sentiment analysis failed: ${error}`);
      return { sentiment: 'neutral', confidence: 0.5, escalationRisk: false };
    }
  }

  async extractEntities(
    text: string,
    tenantId: string,
    entityTypes?: string[],
  ): Promise<EntityExtractionResult> {
    await this.checkAiRateLimit('ai_classify', tenantId);
    await this.preFlightTokenCheck(tenantId, text, 'extract_entities');
    const startTime = Date.now();
    try {
      const response = await this.fetchWithTimeout(`${this.aiServiceUrl}/ai/extract-entities`, {
        method: 'POST',
        headers: this.getAiServiceHeaders(),
        body: JSON.stringify({
          text,
          tenant_id: tenantId,
          entity_types: entityTypes,
        }),
      });

      if (!response.ok) {
        throw new Error(`AI service error: ${response.status}`);
      }

      const data = (await response.json()) as {
        entities?: Array<{
          type: string;
          value: string;
          normalizedValue?: string;
          confidence: number;
        }>;
        raw_entities?: Record<string, string>;
      };
      const result = {
        entities: data.entities || [],
        rawEntities: data.raw_entities || {},
      };
      await this.postCallTokenRecord(tenantId, 'extract_entities', text, undefined, startTime);
      return result;
    } catch (error) {
      if (error instanceof ForbiddenException) throw error;
      this.logger.error(`Entity extraction failed: ${error}`);
      return { entities: [], rawEntities: {} };
    }
  }

  async generateResponse(
    intent: string,
    tenantId: string,
    context: Record<string, unknown>,
    customerContext?: Record<string, unknown>,
    knowledgeContext?: string,
    tone: string = 'professional',
    industryBrainId?: string,
  ): Promise<ResponseGenerationResult> {
    await this.checkAiRateLimit('ai_chat', tenantId);
    await this.preFlightTokenCheck(tenantId, intent, 'generate_response');
    const startTime = Date.now();
    try {
      // Retrieve RAG context if available
      let ragContext: RagContext | null = null;
      let enhancedKnowledgeContext = knowledgeContext || '';

      // Use the original user message/query for RAG retrieval if available
      const userQuery = (context?.userMessage as string) || (context?.message as string) || intent;
      ragContext = await this.getRagContextForTenant(userQuery, tenantId, industryBrainId);

      if (ragContext && ragContext.context) {
        const ragPrompt = this.buildRagPrompt(ragContext);
        enhancedKnowledgeContext = enhancedKnowledgeContext
          ? `${enhancedKnowledgeContext}\n\n${ragPrompt}`
          : ragPrompt;
        this.logger.log(`Using RAG context with ${ragContext.sources.length} sources for response generation`);
      }

      const response = await this.fetchWithTimeout(`${this.aiServiceUrl}/ai/generate-response`, {
        method: 'POST',
        headers: this.getAiServiceHeaders(),
        body: JSON.stringify({
          intent,
          tenant_id: tenantId,
          context,
          customer_context: customerContext,
          knowledge_context: enhancedKnowledgeContext,
          tone,
        }),
      });

      if (!response.ok) {
        throw new Error(`AI service error: ${response.status}`);
      }

      const data = (await response.json()) as {
        response: string;
        suggested_actions?: string[];
        requires_confirmation: boolean;
        twiml_hint?: string;
      };

      // Build response with RAG source citations if used
      const result: ResponseGenerationResult = {
        response: data.response,
        suggestedActions: data.suggested_actions,
        requiresConfirmation: data.requires_confirmation,
        twimlHint: data.twiml_hint,
      };

      if (ragContext && ragContext.sources.length > 0) {
        result.ragSources = ragContext.sources.map((source) => ({
          documentId: source.documentId,
          pageNumber: source.pageNumber,
          similarity: source.similarity,
          preview: source.preview,
        }));
      }

      await this.postCallTokenRecord(tenantId, 'generate_response', intent, undefined, startTime);
      return result;
    } catch (error) {
      if (error instanceof ForbiddenException) throw error;
      this.logger.error(`Response generation failed: ${error}`);
      return {
        response: "I'm sorry, I couldn't process that. Would you like to speak with someone?",
        requiresConfirmation: false,
      };
    }
  }

  async fullAnalysis(
    text: string,
    tenantId: string,
    context?: Record<string, unknown>,
    generateResponse: boolean = true,
    industryBrainId?: string,
  ): Promise<FullAnalysisResult> {
    // Full analysis counts as a chat request (most comprehensive operation)
    await this.checkAiRateLimit('ai_chat', tenantId);
    await this.preFlightTokenCheck(tenantId, text, 'full_analysis');
    const startTime = Date.now();
    try {
      // Fetch RAG context using the unified method
      let ragContext: RagContext | null = null;
      let ragPromptText = '';

      ragContext = await this.getRagContextForTenant(text, tenantId, industryBrainId);

      if (ragContext && ragContext.context) {
        ragPromptText = this.buildRagPrompt(ragContext);
        this.logger.log(
          `Using RAG context with ${ragContext.sources.length} sources for full analysis`,
        );
      }

      const response = await this.fetchWithTimeout(`${this.aiServiceUrl}/ai/analyze`, {
        method: 'POST',
        headers: this.getAiServiceHeaders(),
        body: JSON.stringify({
          text,
          tenant_id: tenantId,
          context,
          generate_response: generateResponse,
          knowledge_context: ragPromptText || undefined,
        }),
      });

      if (!response.ok) {
        throw new Error(`AI service error: ${response.status}`);
      }

      interface FullAnalysisApiResponse {
        intent: {
          intent: string;
          category: string;
          confidence: number;
          sub_intents?: string[];
          entities?: Record<string, string>;
          requires_human: boolean;
        };
        sentiment: {
          sentiment: 'positive' | 'neutral' | 'negative' | 'frustrated';
          confidence: number;
          emotions?: Record<string, number>;
          escalation_risk: boolean;
        };
        entities: {
          entities?: Array<{
            type: string;
            value: string;
            normalizedValue?: string;
            confidence: number;
          }>;
          raw_entities?: Record<string, string>;
        };
        suggested_response?: {
          response: string;
          suggested_actions?: string[];
          requires_confirmation: boolean;
          twiml_hint?: string;
        };
      }

      const data = (await response.json()) as FullAnalysisApiResponse;

      // Build result with RAG metadata
      const result: FullAnalysisResult = {
        intent: {
          intent: data.intent.intent,
          category: data.intent.category,
          confidence: data.intent.confidence,
          subIntents: data.intent.sub_intents,
          entities: data.intent.entities,
          requiresHuman: data.intent.requires_human,
        },
        sentiment: {
          sentiment: data.sentiment.sentiment,
          confidence: data.sentiment.confidence,
          emotions: data.sentiment.emotions,
          escalationRisk: data.sentiment.escalation_risk,
        },
        entities: {
          entities: data.entities.entities || [],
          rawEntities: data.entities.raw_entities || {},
        },
        suggestedResponse: data.suggested_response
          ? {
              response: data.suggested_response.response,
              suggestedActions: data.suggested_response.suggested_actions,
              requiresConfirmation: data.suggested_response.requires_confirmation,
              twimlHint: data.suggested_response.twiml_hint,
            }
          : undefined,
      };

      // Add RAG metadata if context was used
      if (ragContext) {
        result.ragMetadata = {
          used: ragContext.sources.length > 0,
          sources: ragContext.sources.map((source) => ({
            documentId: source.documentId,
            pageNumber: source.pageNumber,
            similarity: source.similarity,
            preview: source.preview,
          })),
          tokensUsed: ragContext.tokensUsed,
        };

        // Also add sources to suggested response if present
        if (result.suggestedResponse && ragContext.sources.length > 0) {
          result.suggestedResponse.ragSources = ragContext.sources.map((source) => ({
            documentId: source.documentId,
            pageNumber: source.pageNumber,
            similarity: source.similarity,
            preview: source.preview,
          }));
        }
      }

      await this.postCallTokenRecord(tenantId, 'full_analysis', text, undefined, startTime);
      return result;
    } catch (error) {
      if (error instanceof ForbiddenException) throw error;
      this.logger.error(`Full analysis failed: ${error}`);
      // Return fallback with language-aware classification
      const lang = context?.language as string | null | undefined;
      const fallbackIntent = this.fallbackIntentClassification(text, lang);
      return {
        intent: fallbackIntent,
        sentiment: { sentiment: 'neutral', confidence: 0.5, escalationRisk: false },
        entities: { entities: [], rawEntities: {} },
      };
    }
  }

  // ===========================================================================
  // Token Governance Helpers
  // ===========================================================================

  private async preFlightTokenCheck(tenantId: string, text: string, operationType: string): Promise<void> {
    if (!this.tokenGovernanceService) return;

    const estimatedTokens = this.tokenGovernanceService.estimateTokens(text, operationType);
    const check = await this.tokenGovernanceService.checkLimits(tenantId, estimatedTokens);

    if (check.aiPaused) {
      throw new ForbiddenException('AI operations paused by administrator');
    }

    if (!check.allowed) {
      throw new ForbiddenException('Token limit exceeded. Contact your administrator.');
    }

    if (check.warningMessage) {
      this.logger.warn(`Token governance warning for tenant ${tenantId}: ${check.warningMessage}`);
    }
  }

  private async postCallTokenRecord(
    tenantId: string,
    operationType: string,
    text: string,
    model?: string,
    startTime?: number,
  ): Promise<void> {
    if (!this.tokenGovernanceService) return;

    try {
      const tokensUsed = this.tokenGovernanceService.estimateTokens(text, operationType);
      const durationMs = startTime ? Date.now() - startTime : undefined;
      await this.tokenGovernanceService.recordTokenUsage(tenantId, operationType, tokensUsed, model, durationMs);
    } catch (error) {
      this.logger.warn(`Failed to record token usage: ${error}`);
    }
  }

  private fallbackIntentClassification(
    text: string,
    lang?: string | null,
  ): IntentClassificationResult {
    const lowerText = text.toLowerCase();

    let intent = 'unknown';
    let category = 'unknown';

    // Use language-aware command matching for multi-language support
    if (this.languageService.matchesCommand(lowerText, lang, 'book')) {
      intent = 'booking.new';
      category = 'booking';
    } else if (this.languageService.matchesCommand(lowerText, lang, 'cancel')) {
      intent = 'booking.cancel';
      category = 'booking';
    } else if (this.languageService.matchesCommand(lowerText, lang, 'reschedule')) {
      intent = 'booking.reschedule';
      category = 'booking';
    } else if (this.languageService.matchesCommand(lowerText, lang, 'status')) {
      intent = 'booking.check_status';
      category = 'booking';
    } else if (this.languageService.matchesCommand(lowerText, lang, 'hours')) {
      intent = 'info.hours';
      category = 'info';
    } else if (this.languageService.matchesCommand(lowerText, lang, 'location')) {
      intent = 'info.location';
      category = 'info';
    } else if (this.languageService.matchesCommand(lowerText, lang, 'prices')) {
      intent = 'info.pricing';
      category = 'info';
    } else if (this.languageService.matchesCommand(lowerText, lang, 'escalate')) {
      intent = 'escalation.speak_to_human';
      category = 'escalation';
    } else if (this.languageService.matchesCommand(lowerText, lang, 'emergency')) {
      intent = 'escalation.emergency';
      category = 'escalation';
    } else if (this.languageService.matchesCommand(lowerText, lang, 'greeting')) {
      intent = 'greeting';
      category = 'greeting';
    } else if (this.languageService.matchesCommand(lowerText, lang, 'help')) {
      intent = 'info.help';
      category = 'info';
    }

    return {
      intent,
      category,
      confidence: 0.6,
      requiresHuman: category === 'escalation',
    };
  }
}
