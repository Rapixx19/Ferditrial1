import { Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../database/prisma.service.js';
import { CacheService } from '../cache/cache.service.js';
import { CACHE_KEYS, CACHE_TTL } from '../cache/cache.constants.js';
import { RagService, RagContext } from './rag.service.js';
import { IndustryBrainService } from './industry-brain.service.js';

export interface AutoRagConfig {
  enabled: boolean;
  maxContextTokens: number;
  maxChunks: number;
  preloadTopics: string[];
  injectOnEveryMessage: boolean;
}

export interface InjectedKnowledgeContext {
  context: string;
  sourcesCount: number;
  tokensUsed: number;
  topics: string[];
}

const DEFAULT_PRELOAD_TOPICS = [
  'services and pricing',
  'business hours and location',
  'appointment policies',
  'frequently asked questions',
  'cancellation policy',
];

@Injectable()
export class AutoRagInjectionService {
  private readonly logger = new Logger(AutoRagInjectionService.name);
  private readonly defaultConfig: AutoRagConfig;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    @Optional() private readonly cacheService?: CacheService,
    @Optional() private readonly ragService?: RagService,
    @Optional() private readonly industryBrainService?: IndustryBrainService,
  ) {
    this.defaultConfig = {
      enabled: this.configService.get<boolean>('AUTO_RAG_ENABLED', true),
      maxContextTokens: this.configService.get<number>('AUTO_RAG_MAX_TOKENS', 1500),
      maxChunks: this.configService.get<number>('AUTO_RAG_MAX_CHUNKS', 5),
      preloadTopics: DEFAULT_PRELOAD_TOPICS,
      injectOnEveryMessage: this.configService.get<boolean>('AUTO_RAG_INJECT_EVERY_MESSAGE', false),
    };
  }

  /**
   * Get knowledge context to inject at the start of a call
   * Pre-loads relevant knowledge based on common topics
   */
  async getInitialKnowledgeContext(
    tenantId: string,
    industryBrainId?: string,
    config?: Partial<AutoRagConfig>,
  ): Promise<InjectedKnowledgeContext> {
    const mergedConfig = { ...this.defaultConfig, ...config };

    if (!mergedConfig.enabled) {
      return { context: '', sourcesCount: 0, tokensUsed: 0, topics: [] };
    }

    if (!this.ragService || !this.industryBrainService) {
      this.logger.debug('RAG services not available, skipping auto-injection');
      return { context: '', sourcesCount: 0, tokensUsed: 0, topics: [] };
    }

    try {
      // Get Industry Brain ID if not provided
      let brainId = industryBrainId;
      if (!brainId) {
        const brain = await this.industryBrainService.getIndustryBrainForTenant(tenantId);
        brainId = brain?.id;
      }

      if (!brainId) {
        this.logger.debug(`No Industry Brain found for tenant ${tenantId}`);
        return { context: '', sourcesCount: 0, tokensUsed: 0, topics: [] };
      }

      // Check cached initial context
      if (this.cacheService) {
        try {
          const cached = await this.cacheService.get(
            CACHE_KEYS.RAG_INITIAL_CONTEXT(tenantId, brainId),
          );
          if (cached) {
            this.logger.debug('Initial knowledge context cache hit');
            return JSON.parse(cached) as InjectedKnowledgeContext;
          }
        } catch {
          // Cache miss — fall through
        }
      }

      // Query knowledge for each preload topic and combine
      const topicContexts: RagContext[] = [];
      const successfulTopics: string[] = [];

      for (const topic of mergedConfig.preloadTopics) {
        const context = await this.ragService.getRelevantContext(
          topic,
          brainId,
          tenantId,
          {
            maxChunks: Math.ceil(mergedConfig.maxChunks / mergedConfig.preloadTopics.length),
            maxTokens: Math.ceil(mergedConfig.maxContextTokens / mergedConfig.preloadTopics.length),
            includeSourceCitations: false, // Keep it clean for initial context
          },
        );

        if (context.context && context.sources.length > 0) {
          topicContexts.push(context);
          successfulTopics.push(topic);
        }
      }

      if (topicContexts.length === 0) {
        this.logger.debug(`No relevant knowledge found for preload topics in brain ${brainId}`);
        return { context: '', sourcesCount: 0, tokensUsed: 0, topics: [] };
      }

      // Combine contexts into a structured format
      const combinedContext = this.formatInitialContext(topicContexts, successfulTopics);
      const totalSources = topicContexts.reduce((sum, ctx) => sum + ctx.sources.length, 0);
      const totalTokens = topicContexts.reduce((sum, ctx) => sum + ctx.tokensUsed, 0);

      this.logger.log(
        `Auto-injected ${totalSources} knowledge sources for tenant ${tenantId} (${successfulTopics.length} topics)`,
      );

      const result: InjectedKnowledgeContext = {
        context: combinedContext,
        sourcesCount: totalSources,
        tokensUsed: totalTokens,
        topics: successfulTopics,
      };

      // Cache initial context
      if (this.cacheService) {
        this.cacheService
          .set(
            CACHE_KEYS.RAG_INITIAL_CONTEXT(tenantId, brainId),
            JSON.stringify(result),
            CACHE_TTL.RAG_INITIAL_CONTEXT,
          )
          .catch((err) => this.logger.warn(`Failed to cache initial context: ${err}`));
      }

      return result;
    } catch (error) {
      this.logger.error(`Failed to get initial knowledge context: ${error}`);
      return { context: '', sourcesCount: 0, tokensUsed: 0, topics: [] };
    }
  }

  /**
   * Invalidate cached initial context for a tenant (call after document upload/delete).
   */
  async invalidateInitialContext(tenantId: string, brainId: string): Promise<void> {
    if (this.cacheService) {
      await this.cacheService.del(CACHE_KEYS.RAG_INITIAL_CONTEXT(tenantId, brainId));
      this.logger.debug(`Invalidated initial context cache for tenant ${tenantId}`);
    }
  }

  /**
   * Get knowledge context for a specific customer message/question
   * Used for real-time context injection during a call
   */
  async getContextForMessage(
    message: string,
    tenantId: string,
    industryBrainId?: string,
    config?: Partial<AutoRagConfig>,
  ): Promise<InjectedKnowledgeContext> {
    const mergedConfig = { ...this.defaultConfig, ...config };

    if (!mergedConfig.enabled || !mergedConfig.injectOnEveryMessage) {
      return { context: '', sourcesCount: 0, tokensUsed: 0, topics: [] };
    }

    if (!this.ragService || !this.industryBrainService) {
      return { context: '', sourcesCount: 0, tokensUsed: 0, topics: [] };
    }

    // Check if the message is likely to benefit from RAG
    if (!this.ragService.isRagRelevantQuery(message)) {
      return { context: '', sourcesCount: 0, tokensUsed: 0, topics: [] };
    }

    try {
      let brainId = industryBrainId;
      if (!brainId) {
        const brain = await this.industryBrainService.getIndustryBrainForTenant(tenantId);
        brainId = brain?.id;
      }

      if (!brainId) {
        return { context: '', sourcesCount: 0, tokensUsed: 0, topics: [] };
      }

      const context = await this.ragService.getRelevantContext(
        message,
        brainId,
        tenantId,
        {
          maxChunks: mergedConfig.maxChunks,
          maxTokens: mergedConfig.maxContextTokens,
          includeSourceCitations: true,
        },
      );

      if (!context.context || context.sources.length === 0) {
        return { context: '', sourcesCount: 0, tokensUsed: 0, topics: [] };
      }

      const formattedContext = this.formatMessageContext(context, message);

      this.logger.debug(
        `Auto-injected ${context.sources.length} knowledge sources for message: "${message.substring(0, 50)}..."`,
      );

      return {
        context: formattedContext,
        sourcesCount: context.sources.length,
        tokensUsed: context.tokensUsed,
        topics: [message.substring(0, 50)],
      };
    } catch (error) {
      this.logger.error(`Failed to get context for message: ${error}`);
      return { context: '', sourcesCount: 0, tokensUsed: 0, topics: [] };
    }
  }

  /**
   * Enhance a system prompt with auto-injected knowledge
   */
  enhanceSystemPromptWithKnowledge(
    basePrompt: string,
    knowledgeContext: InjectedKnowledgeContext,
  ): string {
    if (!knowledgeContext.context) {
      return basePrompt;
    }

    // Insert knowledge context at the appropriate place in the prompt
    const knowledgeSection = `

[BUSINESS KNOWLEDGE BASE]
The following information from our knowledge base should be used to answer customer questions accurately:

${knowledgeContext.context}

[END KNOWLEDGE BASE]

Use the above knowledge to provide accurate, specific answers about the business. If a customer asks something covered in the knowledge base, refer to this information. If the question is not covered, offer to find out or transfer them to someone who can help.

`;

    // Insert after the first paragraph or at the start
    if (basePrompt.includes('\n\n')) {
      const firstBreak = basePrompt.indexOf('\n\n');
      return basePrompt.slice(0, firstBreak) + knowledgeSection + basePrompt.slice(firstBreak);
    }

    return basePrompt + knowledgeSection;
  }

  /**
   * Format initial context from multiple topics
   */
  private formatInitialContext(contexts: RagContext[], topics: string[]): string {
    const parts: string[] = [];

    for (let i = 0; i < contexts.length; i++) {
      const ctx = contexts[i];
      const topic = topics[i];

      if (ctx.context) {
        // Clean up the context for voice AI consumption
        const cleanedContext = this.cleanContextForVoice(ctx.context);
        parts.push(`## ${this.capitalizeFirst(topic)}\n${cleanedContext}`);
      }
    }

    return parts.join('\n\n');
  }

  /**
   * Format context for a specific message
   */
  private formatMessageContext(context: RagContext, _message: string): string {
    const cleanedContext = this.cleanContextForVoice(context.context);
    return `Relevant information:\n${cleanedContext}`;
  }

  /**
   * Clean up context for voice AI - remove citations, excessive formatting
   */
  private cleanContextForVoice(context: string): string {
    let cleaned = context;

    // Remove source citations
    cleaned = cleaned.replace(/\[Source: Page \d+\]\n?/g, '');

    // Remove markdown-style separators
    cleaned = cleaned.replace(/---\n?/g, '');

    // Clean up multiple newlines
    cleaned = cleaned.replace(/\n{3,}/g, '\n\n');

    // Trim whitespace
    cleaned = cleaned.trim();

    return cleaned;
  }

  /**
   * Capitalize first letter of a string
   */
  private capitalizeFirst(str: string): string {
    return str.charAt(0).toUpperCase() + str.slice(1);
  }

  /**
   * Get tenant-specific auto-RAG configuration
   */
  async getTenantConfig(tenantId: string): Promise<AutoRagConfig> {
    try {
      const tenant = await this.prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { settings: true },
      });

      if (!tenant?.settings) {
        return this.defaultConfig;
      }

      const settings = tenant.settings as Record<string, unknown>;
      const autoRagSettings = settings.autoRag as Partial<AutoRagConfig> | undefined;

      if (!autoRagSettings) {
        return this.defaultConfig;
      }

      return {
        ...this.defaultConfig,
        ...autoRagSettings,
      };
    } catch (error) {
      this.logger.error(`Failed to get tenant config: ${error}`);
      return this.defaultConfig;
    }
  }
}
