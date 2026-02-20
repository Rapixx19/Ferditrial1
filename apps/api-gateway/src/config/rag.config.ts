import { registerAs } from '@nestjs/config';

/**
 * Chunking configuration for document processing.
 */
export interface ChunkingConfig {
  /** Target chunk size in characters */
  chunkSize: number;
  /** Overlap between chunks in characters */
  chunkOverlap: number;
  /** Minimum chunk size in characters */
  minChunkSize: number;
  /** Maximum chunk size in characters */
  maxChunkSize: number;
}

/**
 * Embedding configuration for vector generation.
 */
export interface EmbeddingConfig {
  /** Embedding model name */
  model: string;
  /** Embedding vector dimensions */
  dimensions: number;
  /** Batch size for bulk embedding operations */
  batchSize: number;
  /** Maximum tokens per embedding request */
  maxTokensPerRequest: number;
}

/**
 * Vector search configuration.
 */
export interface VectorSearchConfig {
  /** Number of top results to return (Top K) */
  topK: number;
  /** Minimum similarity threshold (0-1) */
  similarityThreshold: number;
  /** Maximum context tokens to include in prompts */
  maxContextTokens: number;
  /** Enable hybrid search (vector + keyword) */
  hybridSearchEnabled: boolean;
  /** Weight for vector similarity in hybrid search (0-1) */
  vectorWeight: number;
  /** Weight for keyword relevance in hybrid search (0-1) */
  keywordWeight: number;
  /** HNSW ef_search parameter — higher = better recall, slower queries (default 64) */
  hnswEfSearch: number;
}

/**
 * Document processing configuration.
 */
export interface DocumentProcessingConfig {
  /** Maximum document size in bytes */
  maxDocumentSize: number;
  /** Supported file types */
  supportedFileTypes: string[];
  /** Enable OCR for images/scanned PDFs */
  ocrEnabled: boolean;
  /** Language for OCR processing */
  ocrLanguage: string;
  /** Extract metadata from documents */
  extractMetadata: boolean;
}

/**
 * Reranking configuration.
 */
export interface RerankingConfig {
  /** Enable LLM-based reranking of search results */
  enabled: boolean;
  /** Model to use for reranking */
  model: string;
}

/**
 * HyDE (Hypothetical Document Embedding) configuration.
 */
export interface HydeConfig {
  /** Enable HyDE query processing */
  enabled: boolean;
  /** Model for hypothetical answer generation */
  model: string;
}

/**
 * Adaptive ef_search configuration.
 */
export interface AdaptiveEfSearchConfig {
  /** Enable adaptive ef_search retry */
  enabled: boolean;
  /** Higher ef_search value for retry */
  highEfSearch: number;
  /** Retry if top result similarity is below this threshold */
  retryThreshold: number;
}

/**
 * Industry Brain specific configuration.
 */
export interface IndustryBrainConfig {
  /** Enable automatic reindexing on document changes */
  autoReindexEnabled: boolean;
  /** Reindex batch size */
  reindexBatchSize: number;
  /** Cache embeddings for frequently accessed content */
  cacheEmbeddings: boolean;
  /** Embedding cache TTL in seconds */
  embeddingCacheTtl: number;
  /** Enable semantic deduplication */
  deduplicationEnabled: boolean;
  /** Deduplication similarity threshold */
  deduplicationThreshold: number;
}

/**
 * Prompt configuration for RAG responses.
 */
export interface PromptConfig {
  /** System prompt template for RAG queries */
  systemPromptTemplate: string;
  /** Include source citations in responses */
  includeSourceCitations: boolean;
  /** Maximum sources to cite */
  maxSourceCitations: number;
  /** Response language (or 'auto' for detection) */
  responseLanguage: string;
}

/**
 * Combined RAG/Industry Brain configuration interface.
 */
export interface RagConfig {
  chunking: ChunkingConfig;
  embedding: EmbeddingConfig;
  vectorSearch: VectorSearchConfig;
  documentProcessing: DocumentProcessingConfig;
  industryBrain: IndustryBrainConfig;
  prompt: PromptConfig;
  reranking: RerankingConfig;
  hyde: HydeConfig;
  adaptiveEfSearch: AdaptiveEfSearchConfig;
}

export const ragConfig = registerAs(
  'rag',
  (): RagConfig => ({
    chunking: {
      chunkSize: parseInt(process.env.CHUNK_SIZE_CHARS || '1000', 10),
      chunkOverlap: parseInt(process.env.CHUNK_OVERLAP_CHARS || '200', 10),
      minChunkSize: parseInt(process.env.CHUNK_MIN_SIZE || '100', 10),
      maxChunkSize: parseInt(process.env.CHUNK_MAX_SIZE || '2000', 10),
    },
    embedding: {
      model: process.env.EMBEDDING_MODEL || 'text-embedding-3-small',
      dimensions: parseInt(process.env.EMBEDDING_DIMENSIONS || '1536', 10),
      batchSize: parseInt(process.env.EMBEDDING_BATCH_SIZE || '100', 10),
      maxTokensPerRequest: parseInt(process.env.EMBEDDING_MAX_TOKENS || '8191', 10),
    },
    vectorSearch: {
      topK: parseInt(process.env.RAG_TOP_K || '5', 10),
      similarityThreshold: parseFloat(process.env.RAG_SIMILARITY_THRESHOLD || '0.7'),
      maxContextTokens: parseInt(process.env.RAG_MAX_CONTEXT_TOKENS || '2000', 10),
      hybridSearchEnabled: process.env.RAG_HYBRID_SEARCH_ENABLED === 'true',
      vectorWeight: parseFloat(process.env.RAG_VECTOR_WEIGHT || '0.7'),
      keywordWeight: parseFloat(process.env.RAG_KEYWORD_WEIGHT || '0.3'),
      hnswEfSearch: parseInt(process.env.RAG_HNSW_EF_SEARCH || '64', 10),
    },
    documentProcessing: {
      maxDocumentSize: parseInt(process.env.DOC_MAX_SIZE || '10485760', 10), // 10MB
      supportedFileTypes: (process.env.DOC_SUPPORTED_TYPES || 'pdf,txt,md,docx').split(','),
      ocrEnabled: process.env.DOC_OCR_ENABLED === 'true',
      ocrLanguage: process.env.DOC_OCR_LANGUAGE || 'eng',
      extractMetadata: process.env.DOC_EXTRACT_METADATA !== 'false',
    },
    industryBrain: {
      autoReindexEnabled: process.env.BRAIN_AUTO_REINDEX !== 'false',
      reindexBatchSize: parseInt(process.env.BRAIN_REINDEX_BATCH_SIZE || '50', 10),
      cacheEmbeddings: process.env.BRAIN_CACHE_EMBEDDINGS === 'true',
      embeddingCacheTtl: parseInt(process.env.BRAIN_EMBEDDING_CACHE_TTL || '3600', 10),
      deduplicationEnabled: process.env.BRAIN_DEDUP_ENABLED === 'true',
      deduplicationThreshold: parseFloat(process.env.BRAIN_DEDUP_THRESHOLD || '0.95'),
    },
    reranking: {
      enabled: process.env.RAG_RERANK_ENABLED === 'true',
      model: process.env.RERANKER_MODEL || 'gpt-4o-mini',
    },
    hyde: {
      enabled: process.env.RAG_HYDE_ENABLED === 'true',
      model: process.env.HYDE_MODEL || 'gpt-4o-mini',
    },
    adaptiveEfSearch: {
      enabled: process.env.RAG_ADAPTIVE_EF_SEARCH === 'true',
      highEfSearch: parseInt(process.env.RAG_ADAPTIVE_EF_SEARCH_HIGH || '200', 10),
      retryThreshold: parseFloat(process.env.RAG_ADAPTIVE_RETRY_THRESHOLD || '0.75'),
    },
    prompt: {
      systemPromptTemplate: process.env.RAG_SYSTEM_PROMPT_TEMPLATE || `
RELEVANT KNOWLEDGE BASE CONTEXT:
================================
{context}
================================

Use the above context to help answer the user's question. If the context is relevant, incorporate it into your response. If you use information from the context, you may reference the source page numbers.
`.trim(),
      includeSourceCitations: process.env.RAG_INCLUDE_CITATIONS !== 'false',
      maxSourceCitations: parseInt(process.env.RAG_MAX_CITATIONS || '5', 10),
      responseLanguage: process.env.RAG_RESPONSE_LANGUAGE || 'auto',
    },
  }),
);

export type RagConfigType = ReturnType<typeof ragConfig>;
