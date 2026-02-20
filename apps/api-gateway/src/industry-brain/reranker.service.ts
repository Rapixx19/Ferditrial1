import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ChunkSearchResult } from './vector-store.service.js';

export interface RerankResult {
  chunk: ChunkSearchResult;
  relevanceScore: number;
}

@Injectable()
export class RerankerService {
  private readonly logger = new Logger(RerankerService.name);
  private readonly openaiApiKey: string;
  private readonly model: string;

  constructor(private readonly configService: ConfigService) {
    this.openaiApiKey = this.configService.get<string>('OPENAI_API_KEY', '');
    this.model = this.configService.get<string>('RERANKER_MODEL', 'gpt-4o-mini');
  }

  /**
   * Rerank a list of candidate chunks against the original query.
   * Uses LLM-based scoring: each chunk is scored 0–10 for relevance.
   *
   * @param query   The user query
   * @param chunks  Candidate chunks from vector search (over-fetched)
   * @param topK    How many results to return after reranking
   */
  async rerank(
    query: string,
    chunks: ChunkSearchResult[],
    topK: number,
  ): Promise<ChunkSearchResult[]> {
    if (chunks.length === 0) return [];
    if (chunks.length <= topK) return chunks;

    try {
      const scored = await this.scoreChunks(query, chunks);

      // Sort descending by relevance score
      scored.sort((a, b) => b.relevanceScore - a.relevanceScore);

      const reranked = scored.slice(0, topK).map((s) => s.chunk);

      this.logger.log(
        `Reranked ${chunks.length} candidates → top ${topK} (best score: ${scored[0]?.relevanceScore})`,
      );

      return reranked;
    } catch (error) {
      this.logger.error(`Reranking failed, returning original order: ${error}`);
      // Graceful fallback: return the first topK from the original vector ranking
      return chunks.slice(0, topK);
    }
  }

  /**
   * Score each chunk for relevance to the query using an LLM.
   * Sends a single batched prompt to minimize latency.
   */
  private async scoreChunks(
    query: string,
    chunks: ChunkSearchResult[],
  ): Promise<RerankResult[]> {
    // Build a prompt with numbered passages
    const passages = chunks
      .map((c, i) => `[${i + 1}] ${c.content.substring(0, 500)}`)
      .join('\n\n');

    const systemPrompt = `You are a relevance scoring engine. Given a query and numbered text passages, score each passage from 0 to 10 for how relevant it is to answering the query. 10 = perfectly relevant, 0 = completely irrelevant.

Respond ONLY with a JSON array of objects like: [{"index":1,"score":8},{"index":2,"score":3}]
No other text.`;

    const userPrompt = `Query: "${query}"

Passages:
${passages}

Score each passage (1-${chunks.length}) for relevance to the query.`;

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.openaiApiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0,
        max_tokens: 500,
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      throw new Error(`OpenAI reranking API error: ${response.status} - ${err}`);
    }

    const data = (await response.json()) as {
      choices: Array<{ message: { content: string } }>;
    };

    const content = data.choices[0]?.message?.content?.trim() || '[]';

    // Parse the JSON scores
    let scores: Array<{ index: number; score: number }>;
    try {
      scores = JSON.parse(content);
    } catch {
      this.logger.warn(`Failed to parse reranker response: ${content}`);
      // Return chunks with their original similarity as fallback
      return chunks.map((chunk) => ({
        chunk,
        relevanceScore: chunk.similarity * 10,
      }));
    }

    // Map scores back to chunks
    const scoreMap = new Map<number, number>();
    for (const s of scores) {
      scoreMap.set(s.index, s.score);
    }

    return chunks.map((chunk, i) => ({
      chunk,
      relevanceScore: scoreMap.get(i + 1) ?? chunk.similarity * 10,
    }));
  }
}
