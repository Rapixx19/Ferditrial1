import { Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'crypto';
import { CacheService } from '../cache/cache.service.js';
import { CACHE_KEYS, CACHE_TTL } from '../cache/cache.constants.js';

export interface EmbeddingResult {
  embedding: number[];
  tokensUsed: number;
}

@Injectable()
export class EmbeddingService {
  private readonly logger = new Logger(EmbeddingService.name);
  private readonly openaiApiKey: string;
  private readonly model: string;
  private readonly dimensions: number;

  constructor(
    private readonly configService: ConfigService,
    @Optional() private readonly cacheService?: CacheService,
  ) {
    this.openaiApiKey = this.configService.get<string>('OPENAI_API_KEY', '');
    this.model = this.configService.get<string>('OPENAI_EMBEDDING_MODEL', 'text-embedding-3-small');
    this.dimensions = this.configService.get<number>('EMBEDDING_DIMENSIONS', 1536);
  }

  /**
   * Generate embedding for a single text, with cache-through.
   */
  async generateEmbedding(text: string): Promise<EmbeddingResult> {
    if (!this.openaiApiKey) {
      throw new Error('OPENAI_API_KEY not configured');
    }

    // Check cache first
    const cacheKey = this.hashText(text);
    if (this.cacheService) {
      try {
        const cached = await this.cacheService.get(CACHE_KEYS.RAG_EMBEDDING(cacheKey));
        if (cached) {
          const parsed = JSON.parse(cached) as EmbeddingResult;
          this.logger.debug('Embedding cache hit');
          return parsed;
        }
      } catch {
        // Cache miss or parse error — fall through to API
      }
    }

    try {
      const response = await fetch('https://api.openai.com/v1/embeddings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.openaiApiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          input: text,
        }),
      });

      if (!response.ok) {
        const error = await response.text();
        throw new Error(`OpenAI API error: ${response.status} - ${error}`);
      }

      const data = (await response.json()) as {
        data: Array<{ embedding: number[]; index: number }>;
        usage: { prompt_tokens: number; total_tokens: number };
      };

      const result: EmbeddingResult = {
        embedding: data.data[0].embedding,
        tokensUsed: data.usage.total_tokens,
      };

      // Store in cache
      if (this.cacheService) {
        this.cacheService
          .set(CACHE_KEYS.RAG_EMBEDDING(cacheKey), JSON.stringify(result), CACHE_TTL.RAG_EMBEDDING)
          .catch((err) => this.logger.warn(`Failed to cache embedding: ${err}`));
      }

      return result;
    } catch (error) {
      this.logger.error(`Failed to generate embedding: ${error}`);
      throw error;
    }
  }

  /**
   * Generate embeddings for multiple texts (batch)
   */
  async generateEmbeddings(texts: string[]): Promise<EmbeddingResult[]> {
    if (!this.openaiApiKey) {
      throw new Error('OPENAI_API_KEY not configured');
    }

    if (texts.length === 0) {
      return [];
    }

    // OpenAI supports batch embedding
    try {
      const response = await fetch('https://api.openai.com/v1/embeddings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.openaiApiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          input: texts,
        }),
      });

      if (!response.ok) {
        const error = await response.text();
        throw new Error(`OpenAI API error: ${response.status} - ${error}`);
      }

      const data = (await response.json()) as {
        data: Array<{ embedding: number[]; index: number }>;
        usage: { prompt_tokens: number; total_tokens: number };
      };

      // Sort by index to maintain order
      const sorted = data.data.sort((a, b) => a.index - b.index);
      const tokensPerText = Math.ceil(data.usage.total_tokens / texts.length);

      return sorted.map((item) => ({
        embedding: item.embedding,
        tokensUsed: tokensPerText,
      }));
    } catch (error) {
      this.logger.error(`Failed to generate batch embeddings: ${error}`);
      throw error;
    }
  }

  /**
   * Get the embedding dimensions
   */
  getDimensions(): number {
    return this.dimensions;
  }

  /**
   * Get the model name
   */
  getModel(): string {
    return this.model;
  }

  /**
   * Hash text for cache key generation.
   */
  private hashText(text: string): string {
    return createHash('sha256').update(text).digest('hex').slice(0, 16);
  }
}
