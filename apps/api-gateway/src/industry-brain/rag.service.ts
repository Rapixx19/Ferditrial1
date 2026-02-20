import { Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'crypto';
import { CacheService } from '../cache/cache.service.js';
import { CACHE_KEYS, CACHE_TTL } from '../cache/cache.constants.js';
import { EmbeddingService } from './embedding.service.js';
import { VectorStoreService, ChunkSearchResult } from './vector-store.service.js';
import { RerankerService } from './reranker.service.js';
import { QueryProcessorService } from './query-processor.service.js';

export interface RagContext {
  context: string;
  sources: Array<{
    documentId: string;
    pageNumber?: number;
    similarity: number;
    preview: string;
  }>;
  tokensUsed: number;
}

export interface RagOptions {
  maxChunks?: number;
  maxTokens?: number;
  includeSourceCitations?: boolean;
  documentIds?: string[];
  metadataFilter?: Record<string, unknown>;
  enableReranking?: boolean;
  enableHyDE?: boolean;
  enableHybridSearch?: boolean;
}

@Injectable()
export class RagService {
  private readonly logger = new Logger(RagService.name);
  private readonly maxContextTokens: number;
  private readonly defaultMaxChunks: number;
  private readonly rerankEnabled: boolean;
  private readonly hydeEnabled: boolean;
  private readonly hybridSearchEnabled: boolean;
  private readonly vectorWeight: number;
  private readonly keywordWeight: number;

  /**
   * Language-specific character-to-token ratios
   * German has compound words = more tokens per character
   * Spanish has more vowels = fewer tokens per character
   */
  private readonly TOKEN_CHAR_RATIOS: Record<string, number> = {
    en: 4.0, // English baseline
    de: 3.5, // German: compound words = more tokens per char
    es: 4.5, // Spanish: more vowels = fewer tokens per char
    it: 4.0, // Italian: similar to English
  };

  /**
   * Language-specific RAG keywords for relevance detection
   */
  private readonly RAG_KEYWORDS: Record<string, string[]> = {
    en: [
      'what', 'how', 'when', 'where', 'why', 'who', 'tell me', 'explain',
      'describe', 'price', 'cost', 'service', 'procedure', 'hours', 'location', 'policy', 'faq',
    ],
    de: [
      'was', 'wie', 'wann', 'wo', 'warum', 'wer', 'erkläre', 'beschreibe',
      'preis', 'kosten', 'dienst', 'service', 'öffnungszeiten', 'standort', 'richtlinie',
    ],
    es: [
      'qué', 'cómo', 'cuándo', 'dónde', 'por qué', 'quién', 'explica', 'describe',
      'precio', 'costo', 'servicio', 'procedimiento', 'horario', 'ubicación', 'política',
    ],
    it: [
      'cosa', 'come', 'quando', 'dove', 'perché', 'chi', 'spiega', 'descrivi',
      'prezzo', 'costo', 'servizio', 'procedura', 'orario', 'posizione', 'politica',
    ],
  };

  /**
   * Patterns that indicate non-RAG queries (quick responses, confirmations)
   */
  private readonly NON_RAG_PATTERNS = [
    /^(yes|no|ok|okay|sure|thanks|bye|hello|hi|sì|si|no|grazie|ciao|ja|nein|danke|hallo)$/i,
    /^(confirm|cancel|reschedule|conferma|annulla|bestätigen|stornieren)$/i,
    /^\d{1,2}:\d{2}$/, // Time patterns
  ];

  constructor(
    private readonly embeddingService: EmbeddingService,
    private readonly vectorStore: VectorStoreService,
    private readonly configService: ConfigService,
    @Optional() private readonly cacheService?: CacheService,
    @Optional() private readonly rerankerService?: RerankerService,
    @Optional() private readonly queryProcessorService?: QueryProcessorService,
  ) {
    this.maxContextTokens = this.configService.get<number>('RAG_MAX_CONTEXT_TOKENS', 2000);
    this.defaultMaxChunks = this.configService.get<number>('RAG_TOP_K', 5);
    this.rerankEnabled = this.configService.get<boolean>('RAG_RERANK_ENABLED', false);
    this.hydeEnabled = this.configService.get<boolean>('RAG_HYDE_ENABLED', false);
    this.hybridSearchEnabled = this.configService.get<boolean>('RAG_HYBRID_SEARCH_ENABLED', false);
    this.vectorWeight = this.configService.get<number>('RAG_VECTOR_WEIGHT', 0.7);
    this.keywordWeight = this.configService.get<number>('RAG_KEYWORD_WEIGHT', 0.3);
  }

  /**
   * Get relevant context for a user query
   * Implements the knowledge hierarchy: Tenant-specific > Industry > General
   */
  async getRelevantContext(
    query: string,
    industryBrainId: string,
    tenantId?: string,
    options?: RagOptions,
  ): Promise<RagContext> {
    const maxChunks = options?.maxChunks || this.defaultMaxChunks;
    const maxTokens = options?.maxTokens || this.maxContextTokens;
    const includeCitations = options?.includeSourceCitations ?? true;

    // Check search results cache - tenantId required for cache isolation
    const searchCacheKey = this.buildSearchCacheKey(
      query,
      industryBrainId,
      tenantId || 'global',
      options,
    );
    if (this.cacheService) {
      try {
        const cached = await this.cacheService.get(CACHE_KEYS.RAG_SEARCH_RESULTS(searchCacheKey));
        if (cached) {
          this.logger.debug('RAG search results cache hit');
          return JSON.parse(cached) as RagContext;
        }
      } catch {
        // Cache miss — fall through
      }
    }

    try {
      const useReranking = (options?.enableReranking ?? this.rerankEnabled) && !!this.rerankerService;
      const useHyDE = (options?.enableHyDE ?? this.hydeEnabled) && !!this.queryProcessorService;
      const useHybrid = options?.enableHybridSearch ?? this.hybridSearchEnabled;

      // 1. Generate embedding — optionally via HyDE (hypothetical document)
      let embedding: number[];
      let queryTokens: number;

      if (useHyDE && this.queryProcessorService) {
        const hydeResult = await this.queryProcessorService.processQuery(query);
        embedding = hydeResult.embedding;
        queryTokens = hydeResult.tokensUsed;
      } else {
        const result = await this.embeddingService.generateEmbedding(query);
        embedding = result.embedding;
        queryTokens = result.tokensUsed;
      }

      // 2. Search for similar chunks — over-fetch when reranking is enabled
      const fetchLimit = useReranking ? maxChunks * 3 : maxChunks;

      let chunks: ChunkSearchResult[];
      if (useHybrid) {
        chunks = await this.vectorStore.hybridSearch(embedding, query, {
          industryBrainId,
          tenantId,
          limit: fetchLimit,
          documentIds: options?.documentIds,
          metadataFilter: options?.metadataFilter,
          vectorWeight: this.vectorWeight,
          keywordWeight: this.keywordWeight,
        });
      } else {
        chunks = await this.vectorStore.similaritySearch(embedding, {
          industryBrainId,
          tenantId,
          limit: fetchLimit,
          documentIds: options?.documentIds,
          metadataFilter: options?.metadataFilter,
        });
      }

      if (chunks.length === 0) {
        this.logger.log(`No relevant context found for query in brain ${industryBrainId}`);
        return {
          context: '',
          sources: [],
          tokensUsed: queryTokens,
        };
      }

      // 3. Rerank if enabled
      if (useReranking && this.rerankerService) {
        chunks = await this.rerankerService.rerank(query, chunks, maxChunks);
      }

      // 4. Deduplicate overlapping chunks from the same document
      chunks = this.deduplicateOverlappingChunks(chunks);

      // 5. Build context string with token limit
      const { context, includedChunks } = this.buildContext(chunks, maxTokens, includeCitations);

      // 6. Build sources array
      const sources = includedChunks.map((chunk) => ({
        documentId: chunk.documentId,
        pageNumber: chunk.pageNumber || undefined,
        similarity: chunk.similarity,
        preview: chunk.content.substring(0, 100) + (chunk.content.length > 100 ? '...' : ''),
      }));

      this.logger.log(
        `Retrieved ${includedChunks.length} chunks for query (top similarity: ${chunks[0]?.similarity.toFixed(3)})`,
      );

      const result: RagContext = {
        context,
        sources,
        tokensUsed: queryTokens,
      };

      // Cache the result
      if (this.cacheService) {
        this.cacheService
          .set(
            CACHE_KEYS.RAG_SEARCH_RESULTS(searchCacheKey),
            JSON.stringify(result),
            CACHE_TTL.RAG_SEARCH_RESULTS,
          )
          .catch((err) => this.logger.warn(`Failed to cache search results: ${err}`));
      }

      return result;
    } catch (error) {
      this.logger.error(`Failed to get relevant context: ${error}`);
      return {
        context: '',
        sources: [],
        tokensUsed: 0,
      };
    }
  }

  /**
   * Build context string from chunks, respecting token limit
   */
  private buildContext(
    chunks: ChunkSearchResult[],
    maxTokens: number,
    includeCitations: boolean,
  ): { context: string; includedChunks: ChunkSearchResult[] } {
    const includedChunks: ChunkSearchResult[] = [];
    const contextParts: string[] = [];
    let estimatedTokens = 0;

    for (const chunk of chunks) {
      const chunkTokens = this.estimateTokens(chunk.content);

      // Check if adding this chunk would exceed limit
      if (estimatedTokens + chunkTokens > maxTokens && includedChunks.length > 0) {
        break;
      }

      let chunkText = chunk.content;

      if (includeCitations && chunk.pageNumber) {
        chunkText = `[Source: Page ${chunk.pageNumber}]\n${chunkText}`;
      }

      contextParts.push(chunkText);
      includedChunks.push(chunk);
      estimatedTokens += chunkTokens;
    }

    // Join with clear separators
    const context = contextParts.join('\n\n---\n\n');

    return { context, includedChunks };
  }

  /**
   * Estimate token count using language-specific character ratios
   * @param text - The text to estimate tokens for
   * @param language - Optional language code for more accurate estimation
   */
  private estimateTokens(text: string, language?: string): number {
    const ratio = this.TOKEN_CHAR_RATIOS[language || 'en'] ?? 4.0;
    return Math.ceil(text.length / ratio);
  }

  /**
   * Merge adjacent chunks from the same document to eliminate overlap redundancy.
   * Two chunks are considered overlapping if they share the same documentId
   * and have consecutive chunkIndex values.
   */
  private deduplicateOverlappingChunks(chunks: ChunkSearchResult[]): ChunkSearchResult[] {
    if (chunks.length <= 1) return chunks;

    // Group by documentId
    const grouped = new Map<string, ChunkSearchResult[]>();
    for (const chunk of chunks) {
      const existing = grouped.get(chunk.documentId) || [];
      existing.push(chunk);
      grouped.set(chunk.documentId, existing);
    }

    const result: ChunkSearchResult[] = [];

    for (const [, docChunks] of grouped) {
      // Sort by chunkIndex within same document
      docChunks.sort((a, b) => a.chunkIndex - b.chunkIndex);

      let current = docChunks[0];

      for (let i = 1; i < docChunks.length; i++) {
        const next = docChunks[i];

        if (next.chunkIndex === current.chunkIndex + 1) {
          // Adjacent chunks — merge content by removing approximate overlap
          const overlapSize = 200; // Matches default chunk overlap
          const nextContent = next.content.length > overlapSize
            ? next.content.substring(overlapSize)
            : next.content;

          current = {
            ...current,
            content: current.content + '\n' + nextContent,
            similarity: Math.max(current.similarity, next.similarity),
          };
        } else {
          result.push(current);
          current = next;
        }
      }
      result.push(current);
    }

    // Preserve the original relevance ordering
    result.sort((a, b) => b.similarity - a.similarity);

    if (result.length < chunks.length) {
      this.logger.debug(
        `Deduplicated ${chunks.length} chunks → ${result.length} (merged overlapping)`,
      );
    }

    return result;
  }

  /**
   * Format context for inclusion in AI prompt
   */
  formatContextForPrompt(context: RagContext): string {
    if (!context.context) {
      return '';
    }

    return `
RELEVANT KNOWLEDGE BASE CONTEXT:
================================
${context.context}
================================

Use the above context to help answer the user's question. If the context is relevant, incorporate it into your response. If you use information from the context, you may reference the source page numbers.
`;
  }

  /**
   * Check if a query is likely to benefit from RAG
   * @param query - The user's query
   * @param language - Optional language code for multilingual keyword matching
   */
  isRagRelevantQuery(query: string, language?: string): boolean {
    const trimmedQuery = query.trim();

    // Quick reject for obvious non-RAG patterns (confirmations, short responses)
    if (this.NON_RAG_PATTERNS.some((pattern) => pattern.test(trimmedQuery))) {
      return false;
    }

    const lowerQuery = trimmedQuery.toLowerCase();

    // Get language-specific keywords, falling back to English
    const keywords = this.RAG_KEYWORDS[language || 'en'] ?? this.RAG_KEYWORDS.en;

    return keywords.some((keyword) => lowerQuery.includes(keyword));
  }

  /**
   * Build a deterministic cache key from search parameters.
   * Uses full SHA-256 hash to prevent collisions.
   * TenantId is required to ensure tenant isolation in cache.
   */
  private buildSearchCacheKey(
    query: string,
    industryBrainId: string,
    tenantId: string,
    options?: RagOptions,
  ): string {
    // Include tenantId as required prefix for cache isolation
    const raw = JSON.stringify({
      t: tenantId,
      q: query,
      b: industryBrainId,
      opts: options || {},
    });
    // Use full hash (64 chars) to prevent collision attacks
    return `rag:${tenantId}:${createHash('sha256').update(raw).digest('hex')}`;
  }
}
