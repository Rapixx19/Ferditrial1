import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * Configuration for embedding generation
 */
export interface EmbeddingConfig {
  model: string;
  dimensions: number;
}

/**
 * Result of embedding generation
 */
export interface EmbeddingResult {
  embedding: number[];
  model: string;
  tokensUsed: number;
}

/**
 * Result of semantic search
 */
export interface SemanticSearchResult<T> {
  item: T;
  score: number; // Cosine similarity score (0-1, higher is more similar)
}

/**
 * Service for generating and managing vector embeddings using OpenAI's API
 */
@Injectable()
export class EmbeddingService {
  private readonly logger = new Logger(EmbeddingService.name);
  private readonly openaiApiKey: string;
  private readonly embeddingModel: string;
  private readonly embeddingDimensions: number;

  constructor(private readonly configService: ConfigService) {
    this.openaiApiKey = this.configService.get<string>('OPENAI_API_KEY', '');
    this.embeddingModel = this.configService.get<string>(
      'OPENAI_EMBEDDING_MODEL',
      'text-embedding-ada-002',
    );
    // text-embedding-ada-002 produces 1536-dimensional vectors
    // text-embedding-3-small produces 1536-dimensional vectors (default)
    // text-embedding-3-large produces 3072-dimensional vectors
    this.embeddingDimensions = this.configService.get<number>('OPENAI_EMBEDDING_DIMENSIONS', 1536);
  }

  /**
   * Check if the embedding service is properly configured
   */
  isConfigured(): boolean {
    return !!this.openaiApiKey;
  }

  /**
   * Get the current embedding configuration
   */
  getConfig(): EmbeddingConfig {
    return {
      model: this.embeddingModel,
      dimensions: this.embeddingDimensions,
    };
  }

  /**
   * Generate embeddings for a single text string
   */
  async generateEmbedding(text: string): Promise<EmbeddingResult | null> {
    if (!this.isConfigured()) {
      this.logger.warn('OpenAI API key not configured, skipping embedding generation');
      return null;
    }

    if (!text || text.trim().length === 0) {
      this.logger.warn('Empty text provided for embedding generation');
      return null;
    }

    try {
      // Clean and truncate text if necessary (OpenAI has token limits)
      const cleanedText = this.preprocessText(text);

      const response = await fetch('https://api.openai.com/v1/embeddings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.openaiApiKey}`,
        },
        body: JSON.stringify({
          model: this.embeddingModel,
          input: cleanedText,
        }),
      });

      if (!response.ok) {
        const errorBody = await response.text();
        throw new Error(`OpenAI API error: ${response.status} - ${errorBody}`);
      }

      interface OpenAIEmbeddingResponse {
        data: Array<{
          embedding: number[];
          index: number;
        }>;
        model: string;
        usage: {
          prompt_tokens: number;
          total_tokens: number;
        };
      }

      const data = (await response.json()) as OpenAIEmbeddingResponse;

      if (!data.data?.[0]?.embedding) {
        throw new Error('Invalid response from OpenAI API');
      }

      return {
        embedding: data.data[0].embedding,
        model: data.model,
        tokensUsed: data.usage?.total_tokens || 0,
      };
    } catch (error) {
      this.logger.error(
        `Failed to generate embedding: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
      return null;
    }
  }

  /**
   * Generate embeddings for multiple texts in a batch
   */
  async generateEmbeddings(texts: string[]): Promise<(EmbeddingResult | null)[]> {
    if (!this.isConfigured()) {
      this.logger.warn('OpenAI API key not configured, skipping embedding generation');
      return texts.map(() => null);
    }

    const validTexts = texts.filter((t) => t && t.trim().length > 0);
    if (validTexts.length === 0) {
      return texts.map(() => null);
    }

    try {
      const cleanedTexts = validTexts.map((t) => this.preprocessText(t));

      const response = await fetch('https://api.openai.com/v1/embeddings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.openaiApiKey}`,
        },
        body: JSON.stringify({
          model: this.embeddingModel,
          input: cleanedTexts,
        }),
      });

      if (!response.ok) {
        const errorBody = await response.text();
        throw new Error(`OpenAI API error: ${response.status} - ${errorBody}`);
      }

      interface OpenAIEmbeddingResponse {
        data: Array<{
          embedding: number[];
          index: number;
        }>;
        model: string;
        usage: {
          prompt_tokens: number;
          total_tokens: number;
        };
      }

      const data = (await response.json()) as OpenAIEmbeddingResponse;

      // Map results back, handling sparse arrays
      const results: (EmbeddingResult | null)[] = [];
      let validIndex = 0;

      for (const text of texts) {
        if (!text || text.trim().length === 0) {
          results.push(null);
        } else {
          const embeddingData = data.data.find((d) => d.index === validIndex);
          if (embeddingData) {
            results.push({
              embedding: embeddingData.embedding,
              model: data.model,
              tokensUsed: Math.floor((data.usage?.total_tokens || 0) / validTexts.length),
            });
          } else {
            results.push(null);
          }
          validIndex++;
        }
      }

      return results;
    } catch (error) {
      this.logger.error(
        `Failed to generate batch embeddings: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
      return texts.map(() => null);
    }
  }

  /**
   * Calculate cosine similarity between two vectors
   * Returns a value between -1 and 1, where 1 means identical vectors
   */
  cosineSimilarity(vectorA: number[], vectorB: number[]): number {
    if (vectorA.length !== vectorB.length) {
      throw new Error('Vectors must have the same dimensions');
    }

    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < vectorA.length; i++) {
      dotProduct += vectorA[i] * vectorB[i];
      normA += vectorA[i] * vectorA[i];
      normB += vectorB[i] * vectorB[i];
    }

    const magnitude = Math.sqrt(normA) * Math.sqrt(normB);
    if (magnitude === 0) {
      return 0;
    }

    return dotProduct / magnitude;
  }

  /**
   * Perform semantic search by comparing a query embedding against a collection of embeddings
   * Returns items sorted by similarity score (highest first)
   */
  semanticSearch<T>(
    queryEmbedding: number[],
    items: Array<{ item: T; embedding: number[] }>,
    options: {
      limit?: number;
      minScore?: number;
    } = {},
  ): SemanticSearchResult<T>[] {
    const { limit = 10, minScore = 0 } = options;

    const results: SemanticSearchResult<T>[] = items
      .map(({ item, embedding }) => ({
        item,
        score: this.cosineSimilarity(queryEmbedding, embedding),
      }))
      .filter((result) => result.score >= minScore)
      .sort((a, b) => b.score - a.score);

    return limit > 0 ? results.slice(0, limit) : results;
  }

  /**
   * Preprocess text before embedding generation
   * - Removes excessive whitespace
   * - Truncates to reasonable length (OpenAI has ~8191 token limit for ada-002)
   */
  private preprocessText(text: string): string {
    // Remove excessive whitespace
    let cleaned = text.replace(/\s+/g, ' ').trim();

    // Rough approximation: 1 token ~= 4 characters for English text
    // Keep under 8000 tokens (~32000 characters) to be safe
    const maxChars = 32000;
    if (cleaned.length > maxChars) {
      cleaned = cleaned.substring(0, maxChars);
      this.logger.debug(`Text truncated from ${text.length} to ${maxChars} characters`);
    }

    return cleaned;
  }

  /**
   * Create searchable text from a knowledge document
   * Combines title, optional client-edited summary, and extracted text for better semantic matching
   * If a clientEditedSummary is provided, it is inserted between the title and content
   * to ensure the client's corrected understanding influences the embedding vector.
   */
  createSearchableText(title: string, extractedText?: string | null, clientEditedSummary?: string | null): string {
    const parts: string[] = [];

    if (title) {
      parts.push(`Title: ${title}`);
    }

    if (clientEditedSummary) {
      parts.push(`Summary (verified): ${clientEditedSummary}`);
    }

    if (extractedText) {
      // Check if it's base64 encoded (file content) - skip if so
      const isBase64 =
        extractedText.length > 100 && /^[A-Za-z0-9+/=]+$/.test(extractedText.substring(0, 100));
      if (!isBase64) {
        parts.push(`Content: ${extractedText}`);
      }
    }

    return parts.join('\n\n');
  }
}
