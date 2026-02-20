import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../database/prisma.service.js';

export interface ChunkWithEmbedding {
  id?: string;
  documentId: string;
  industryBrainId?: string;
  tenantId?: string;
  content: string;
  chunkIndex: number;
  pageNumber?: number;
  metadata?: Record<string, unknown>;
  embedding: number[];
}

export interface ChunkSearchResult {
  id: string;
  documentId: string;
  industryBrainId: string | null;
  tenantId: string | null;
  content: string;
  chunkIndex: number;
  pageNumber: number | null;
  metadata: Record<string, unknown>;
  similarity: number;
}

export interface SearchOptions {
  industryBrainId: string;
  tenantId?: string;
  limit?: number;
  similarityThreshold?: number;
  documentIds?: string[];
  metadataFilter?: Record<string, unknown>;
}

@Injectable()
export class VectorStoreService {
  private readonly logger = new Logger(VectorStoreService.name);
  private readonly similarityThreshold: number;
  private readonly defaultLimit: number;
  private readonly hnswEfSearch: number;

  private readonly adaptiveEfSearch: boolean;
  private readonly adaptiveEfSearchHigh: number;
  private readonly adaptiveRetryThreshold: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {
    this.similarityThreshold = this.configService.get<number>('RAG_SIMILARITY_THRESHOLD', 0.7);
    this.defaultLimit = this.configService.get<number>('RAG_TOP_K', 5);
    this.hnswEfSearch = this.configService.get<number>('RAG_HNSW_EF_SEARCH', 64);
    this.adaptiveEfSearch = this.configService.get<boolean>('RAG_ADAPTIVE_EF_SEARCH', false);
    this.adaptiveEfSearchHigh = this.configService.get<number>('RAG_ADAPTIVE_EF_SEARCH_HIGH', 200);
    this.adaptiveRetryThreshold = this.configService.get<number>('RAG_ADAPTIVE_RETRY_THRESHOLD', 0.75);
  }

  /**
   * Store a single chunk with its embedding
   */
  async storeChunk(chunk: ChunkWithEmbedding): Promise<string> {
    const embeddingStr = `[${chunk.embedding.join(',')}]`;

    const result = await this.prisma.$queryRaw<Array<{ id: string }>>`
      INSERT INTO knowledge_chunks (
        id, document_id, industry_brain_id, tenant_id,
        content, chunk_index, page_number, metadata, embedding, created_at
      ) VALUES (
        gen_random_uuid(),
        ${chunk.documentId}::uuid,
        ${chunk.industryBrainId || null}::uuid,
        ${chunk.tenantId || null}::uuid,
        ${chunk.content},
        ${chunk.chunkIndex},
        ${chunk.pageNumber || null},
        ${JSON.stringify(chunk.metadata || {})}::jsonb,
        ${embeddingStr}::vector,
        NOW()
      )
      RETURNING id
    `;

    return result[0].id;
  }

  /**
   * Store multiple chunks with embeddings (batch insert)
   * Uses a single INSERT statement with multiple VALUES for efficiency
   */
  async storeChunks(chunks: ChunkWithEmbedding[]): Promise<string[]> {
    if (chunks.length === 0) {
      return [];
    }

    const allIds: string[] = [];

    // Process in batches of 100 to avoid query size limits
    const batchSize = 100;
    for (let i = 0; i < chunks.length; i += batchSize) {
      const batch = chunks.slice(i, i + batchSize);
      const batchIds = await this.insertChunkBatch(batch);
      allIds.push(...batchIds);
    }

    this.logger.log(`Stored ${allIds.length} chunks in ${Math.ceil(chunks.length / batchSize)} batch(es)`);
    return allIds;
  }

  /**
   * Internal: insert a batch of chunks with a single INSERT statement
   * This avoids the N+1 query problem by combining multiple inserts
   */
  private async insertChunkBatch(chunks: ChunkWithEmbedding[]): Promise<string[]> {
    if (chunks.length === 0) {
      return [];
    }

    // Build VALUES clause with parameterized placeholders
    const params: unknown[] = [];
    const valueClauses: string[] = [];

    chunks.forEach((chunk, idx) => {
      const offset = idx * 7; // 7 params per chunk
      const embeddingStr = `[${chunk.embedding.join(',')}]`;

      valueClauses.push(`(
        gen_random_uuid(),
        $${offset + 1}::uuid,
        $${offset + 2}::uuid,
        $${offset + 3}::uuid,
        $${offset + 4},
        $${offset + 5},
        $${offset + 6},
        $${offset + 7}::jsonb,
        '${embeddingStr}'::vector,
        NOW()
      )`);

      params.push(
        chunk.documentId,
        chunk.industryBrainId || null,
        chunk.tenantId || null,
        chunk.content,
        chunk.chunkIndex,
        chunk.pageNumber || null,
        JSON.stringify(chunk.metadata || {}),
      );
    });

    const query = `
      INSERT INTO knowledge_chunks (
        id, document_id, industry_brain_id, tenant_id,
        content, chunk_index, page_number, metadata, embedding, created_at
      ) VALUES ${valueClauses.join(',\n')}
      RETURNING id::text
    `;

    const results = await this.prisma.$queryRawUnsafe<Array<{ id: string }>>(query, ...params);
    return results.map((r) => r.id);
  }

  /**
   * Search for similar chunks using cosine similarity.
   * Supports optional document ID and JSONB metadata pre-filters.
   */
  async similaritySearch(
    queryEmbedding: number[],
    options: SearchOptions,
  ): Promise<ChunkSearchResult[]> {
    const results = await this.executeVectorSearch(queryEmbedding, options, this.hnswEfSearch);

    // Adaptive ef_search: if top result similarity is below threshold, retry with higher ef_search
    if (
      this.adaptiveEfSearch &&
      results.length > 0 &&
      Number(results[0].similarity) < this.adaptiveRetryThreshold &&
      this.hnswEfSearch < this.adaptiveEfSearchHigh
    ) {
      this.logger.debug(
        `Adaptive ef_search: top similarity ${results[0].similarity} < ${this.adaptiveRetryThreshold}, retrying with ef_search=${this.adaptiveEfSearchHigh}`,
      );
      const retryResults = await this.executeVectorSearch(
        queryEmbedding,
        options,
        this.adaptiveEfSearchHigh,
      );
      this.logger.log(
        `Adaptive retry found ${retryResults.length} chunks (ef_search=${this.adaptiveEfSearchHigh})`,
      );
      return retryResults;
    }

    this.logger.log(
      `Found ${results.length} similar chunks for industry brain ${options.industryBrainId}`,
    );
    return results;
  }

  /**
   * Internal: execute vector similarity search with a specific ef_search value.
   * Shared by similaritySearch (default ef) and adaptive retry (high ef).
   * All user-supplied values are passed as positional parameters to prevent SQL injection.
   */
  private async executeVectorSearch(
    queryEmbedding: number[],
    options: SearchOptions,
    efSearch: number,
  ): Promise<ChunkSearchResult[]> {
    const limit = options.limit || this.defaultLimit;
    const threshold = options.similarityThreshold || this.similarityThreshold;
    const embeddingStr = `[${queryEmbedding.join(',')}]`;

    // Build parameterized query dynamically
    // Base params: $1=embedding, $2=industryBrainId
    const params: unknown[] = [embeddingStr, options.industryBrainId];
    let nextIdx = 3;

    // Tenant filter
    let tenantFilterClause: string;
    let orderPrefix = '';
    if (options.tenantId) {
      tenantFilterClause = `AND (tenant_id = $${nextIdx}::uuid OR tenant_id IS NULL)`;
      orderPrefix = `CASE WHEN tenant_id = $${nextIdx}::uuid THEN 0 ELSE 1 END,`;
      params.push(options.tenantId);
      nextIdx++;
    } else {
      tenantFilterClause = 'AND tenant_id IS NULL';
    }

    // Threshold
    const thresholdIdx = nextIdx;
    params.push(threshold);
    nextIdx++;

    // Document IDs filter
    let docIdsClause = '';
    if (options.documentIds?.length) {
      docIdsClause = `AND document_id = ANY($${nextIdx}::uuid[])`;
      params.push(options.documentIds);
      nextIdx++;
    }

    // Metadata filter
    let metadataClause = '';
    if (options.metadataFilter) {
      metadataClause = `AND metadata @> $${nextIdx}::jsonb`;
      params.push(JSON.stringify(options.metadataFilter));
      nextIdx++;
    }

    // Limit
    const limitIdx = nextIdx;
    params.push(limit);

    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe(`SET LOCAL hnsw.ef_search = ${efSearch}`);
      return tx.$queryRawUnsafe<ChunkSearchResult[]>(
        `SELECT
          id::text,
          document_id::text as "documentId",
          industry_brain_id::text as "industryBrainId",
          tenant_id::text as "tenantId",
          content,
          chunk_index as "chunkIndex",
          page_number as "pageNumber",
          metadata,
          1 - (embedding <=> $1::vector) as similarity
        FROM knowledge_chunks
        WHERE industry_brain_id = $2::uuid
          ${tenantFilterClause}
          AND 1 - (embedding <=> $1::vector) >= $${thresholdIdx}
          ${docIdsClause}
          ${metadataClause}
        ORDER BY ${orderPrefix} embedding <=> $1::vector
        LIMIT $${limitIdx}`,
        ...params,
      );
    });
  }

  /**
   * Hybrid search: combines vector similarity (cosine) with full-text keyword search
   * via Reciprocal Rank Fusion (RRF).
   * All user-supplied values are passed as positional parameters to prevent SQL injection.
   */
  async hybridSearch(
    queryEmbedding: number[],
    queryText: string,
    options: SearchOptions & { vectorWeight?: number; keywordWeight?: number },
  ): Promise<ChunkSearchResult[]> {
    const limit = options.limit || this.defaultLimit;
    const threshold = options.similarityThreshold || this.similarityThreshold;
    const embeddingStr = `[${queryEmbedding.join(',')}]`;
    const efSearch = this.hnswEfSearch;
    const vectorWeight = options.vectorWeight ?? 0.7;
    const keywordWeight = options.keywordWeight ?? 0.3;
    const overFetch = limit * 2;

    // Convert query text to tsquery-safe form
    const tsQueryText = queryText
      .replace(/[^\w\s]/g, '')
      .split(/\s+/)
      .filter(Boolean)
      .join(' | ');

    // Build parameterized query
    // Base params: $1=embedding, $2=industryBrainId, $3=threshold, $4=tsQueryText, $5=overFetch
    const params: unknown[] = [embeddingStr, options.industryBrainId, threshold, tsQueryText, overFetch];
    let nextIdx = 6;

    // Tenant filter
    let tenantClause: string;
    if (options.tenantId) {
      tenantClause = `AND (tenant_id = $${nextIdx}::uuid OR tenant_id IS NULL)`;
      params.push(options.tenantId);
      nextIdx++;
    } else {
      tenantClause = 'AND tenant_id IS NULL';
    }

    // Document IDs filter
    let docIdsClause = '';
    if (options.documentIds?.length) {
      docIdsClause = `AND document_id = ANY($${nextIdx}::uuid[])`;
      params.push(options.documentIds);
      nextIdx++;
    }

    // Metadata filter
    let metadataClause = '';
    if (options.metadataFilter) {
      metadataClause = `AND metadata @> $${nextIdx}::jsonb`;
      params.push(JSON.stringify(options.metadataFilter));
      nextIdx++;
    }

    // Weights and final limit
    const vectorWeightIdx = nextIdx;
    params.push(vectorWeight);
    nextIdx++;

    const keywordWeightIdx = nextIdx;
    params.push(keywordWeight);
    nextIdx++;

    const limitIdx = nextIdx;
    params.push(limit);

    const results = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe(`SET LOCAL hnsw.ef_search = ${efSearch}`);
      return tx.$queryRawUnsafe<ChunkSearchResult[]>(
        `WITH vector_results AS (
          SELECT id, content, document_id, industry_brain_id, tenant_id,
            chunk_index, page_number, metadata,
            1 - (embedding <=> $1::vector) as similarity,
            ROW_NUMBER() OVER (ORDER BY embedding <=> $1::vector) AS vrank
          FROM knowledge_chunks
          WHERE industry_brain_id = $2::uuid
            ${tenantClause}
            AND 1 - (embedding <=> $1::vector) >= $3
            ${docIdsClause}
            ${metadataClause}
          LIMIT $5
        ),
        keyword_results AS (
          SELECT id, content, document_id, industry_brain_id, tenant_id,
            chunk_index, page_number, metadata,
            ts_rank(to_tsvector('english', content), to_tsquery('english', $4)) AS kw_score,
            ROW_NUMBER() OVER (
              ORDER BY ts_rank(to_tsvector('english', content), to_tsquery('english', $4)) DESC
            ) AS krank
          FROM knowledge_chunks
          WHERE industry_brain_id = $2::uuid
            ${tenantClause}
            AND to_tsvector('english', content) @@ to_tsquery('english', $4)
            ${docIdsClause}
            ${metadataClause}
          LIMIT $5
        )
        SELECT
          COALESCE(v.id, k.id)::text AS id,
          COALESCE(v.document_id, k.document_id)::text AS "documentId",
          COALESCE(v.industry_brain_id, k.industry_brain_id)::text AS "industryBrainId",
          COALESCE(v.tenant_id, k.tenant_id)::text AS "tenantId",
          COALESCE(v.content, k.content) AS content,
          COALESCE(v.chunk_index, k.chunk_index) AS "chunkIndex",
          COALESCE(v.page_number, k.page_number) AS "pageNumber",
          COALESCE(v.metadata, k.metadata) AS metadata,
          COALESCE(v.similarity, $3) AS similarity
        FROM vector_results v
        FULL OUTER JOIN keyword_results k ON v.id = k.id
        ORDER BY
          (1.0 / (60 + COALESCE(v.vrank, 1000))) * $${vectorWeightIdx}::float8 +
          (1.0 / (60 + COALESCE(k.krank, 1000))) * $${keywordWeightIdx}::float8
          DESC
        LIMIT $${limitIdx}`,
        ...params,
      );
    });

    this.logger.log(
      `Hybrid search found ${results.length} chunks for brain ${options.industryBrainId}`,
    );
    return results;
  }

  /**
   * Delete all chunks for a document
   */
  async deleteByDocument(documentId: string): Promise<number> {
    const result = await this.prisma.$executeRaw`
      DELETE FROM knowledge_chunks WHERE document_id = ${documentId}::uuid
    `;
    this.logger.log(`Deleted ${result} chunks for document ${documentId}`);
    return result;
  }

  /**
   * Delete all chunks for an industry brain
   */
  async deleteByIndustryBrain(industryBrainId: string): Promise<number> {
    const result = await this.prisma.$executeRaw`
      DELETE FROM knowledge_chunks WHERE industry_brain_id = ${industryBrainId}::uuid
    `;
    this.logger.log(`Deleted ${result} chunks for industry brain ${industryBrainId}`);
    return result;
  }

  /**
   * Delete all chunks for a tenant
   */
  async deleteByTenant(tenantId: string): Promise<number> {
    const result = await this.prisma.$executeRaw`
      DELETE FROM knowledge_chunks WHERE tenant_id = ${tenantId}::uuid
    `;
    this.logger.log(`Deleted ${result} chunks for tenant ${tenantId}`);
    return result;
  }

  /**
   * Get chunk count for a document
   */
  async getChunkCount(documentId: string): Promise<number> {
    const result = await this.prisma.knowledgeChunk.count({
      where: { documentId },
    });
    return result;
  }

  /**
   * Check if pgvector extension is available
   */
  async checkVectorExtension(): Promise<boolean> {
    try {
      await this.prisma.$queryRaw`SELECT 'test'::vector(3)`;
      return true;
    } catch {
      this.logger.warn('pgvector extension not available');
      return false;
    }
  }
}
