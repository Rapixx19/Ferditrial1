import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EmbeddingService, EmbeddingResult } from './embedding.service.js';

export interface ProcessedQuery {
  embedding: number[];
  tokensUsed: number;
  hypotheticalAnswer?: string;
}

/**
 * HyDE — Hypothetical Document Embedding.
 *
 * Instead of embedding the raw user question, we first ask an LLM to generate
 * a brief hypothetical answer, then embed that answer.  Because document chunks
 * are "answer-like" rather than "question-like", the hypothetical answer
 * embedding lands closer to relevant chunks in vector space, improving recall
 * by 10–20%.
 */
@Injectable()
export class QueryProcessorService {
  private readonly logger = new Logger(QueryProcessorService.name);
  private readonly openaiApiKey: string;
  private readonly model: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly embeddingService: EmbeddingService,
  ) {
    this.openaiApiKey = this.configService.get<string>('OPENAI_API_KEY', '');
    this.model = this.configService.get<string>('HYDE_MODEL', 'gpt-4o-mini');
  }

  /**
   * Process a raw user query into a search-optimised embedding.
   *
   * 1. Generate a hypothetical answer using an LLM.
   * 2. Embed the hypothetical answer instead of the raw question.
   */
  async processQuery(query: string): Promise<ProcessedQuery> {
    try {
      const hypothetical = await this.generateHypotheticalAnswer(query);

      const result: EmbeddingResult = await this.embeddingService.generateEmbedding(hypothetical);

      this.logger.debug(`HyDE: embedded hypothetical answer (${hypothetical.length} chars)`);

      return {
        embedding: result.embedding,
        tokensUsed: result.tokensUsed,
        hypotheticalAnswer: hypothetical,
      };
    } catch (error) {
      this.logger.warn(`HyDE generation failed, falling back to raw query embedding: ${error}`);
      // Graceful fallback — embed the original query directly
      const fallback = await this.embeddingService.generateEmbedding(query);
      return {
        embedding: fallback.embedding,
        tokensUsed: fallback.tokensUsed,
      };
    }
  }

  /**
   * Ask an LLM to produce a brief hypothetical answer for the query.
   */
  private async generateHypotheticalAnswer(query: string): Promise<string> {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.openaiApiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        messages: [
          {
            role: 'system',
            content:
              'Generate a brief, factual answer as if quoting from a business knowledge base document. ' +
              'Do not say "I don\'t know". Write a plausible informative paragraph that directly answers the question.',
          },
          { role: 'user', content: query },
        ],
        temperature: 0,
        max_tokens: 150,
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      throw new Error(`OpenAI HyDE API error: ${response.status} - ${err}`);
    }

    const data = (await response.json()) as {
      choices: Array<{ message: { content: string } }>;
    };

    return data.choices[0]?.message?.content?.trim() || query;
  }
}
