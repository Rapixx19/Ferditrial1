import { IsString, IsOptional, IsBoolean, IsObject, IsUUID, MaxLength, IsNumber, Max } from 'class-validator';

// =============================================================================
// File Size Limit Constants
// =============================================================================

/** Maximum file size for document uploads (50MB) */
export const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB in bytes

/** Maximum extracted text length (5MB of text) */
export const MAX_EXTRACTED_TEXT_LENGTH = 5 * 1024 * 1024; // 5MB in characters

/** Human-readable file size limit for error messages */
export const MAX_FILE_SIZE_MB = 50;

/** Human-readable extracted text limit for error messages */
export const MAX_EXTRACTED_TEXT_MB = 5;

// =============================================================================
// File Upload DTO
// =============================================================================

export class FileUploadDto {
  @IsNumber()
  @Max(MAX_FILE_SIZE, { message: `File size exceeds maximum limit of ${MAX_FILE_SIZE_MB}MB` })
  size!: number;
}

export class CreateKnowledgeDocumentDto {
  @IsString()
  @MaxLength(255)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  type?: string; // pdf, faq, policy, procedure

  @IsOptional()
  @IsString()
  fileUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(MAX_EXTRACTED_TEXT_LENGTH, {
    message: `Extracted text exceeds maximum limit of ${MAX_EXTRACTED_TEXT_MB}MB`,
  })
  extractedText?: string;

  @IsOptional()
  @IsObject()
  terminology?: Record<string, unknown>;

  @IsOptional()
  @IsUUID()
  industryId?: string;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class UpdateDocumentSummaryDto {
  @IsString()
  @MaxLength(10000)
  clientEditedSummary!: string;
}

export class UpdateKnowledgeDocumentDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  type?: string;

  @IsOptional()
  @IsString()
  fileUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(MAX_EXTRACTED_TEXT_LENGTH, {
    message: `Extracted text exceeds maximum limit of ${MAX_EXTRACTED_TEXT_MB}MB`,
  })
  extractedText?: string;

  @IsOptional()
  @IsObject()
  terminology?: Record<string, unknown>;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export interface KnowledgeDocumentResponse {
  id: string;
  tenantId: string | null;
  industryId: string | null;
  title: string;
  type: string | null;
  fileUrl: string | null;
  extractedText: string | null;
  terminology: Record<string, unknown>;
  version: number;
  active: boolean;
  uploadedAt: Date;
  updatedAt: Date;
  aiSummary: string | null;
  clientEditedSummary: string | null;
  summaryEditedAt: Date | null;
  summaryEditedBy: string | null;
}

export interface KnowledgeDocumentListResponse {
  data: KnowledgeDocumentResponse[];
  total: number;
  page: number;
  limit: number;
}

// =============================================================================
// Semantic Search Types
// =============================================================================

/**
 * Options for semantic search
 */
export interface SemanticSearchOptions {
  /** Maximum number of results to return (default: 10) */
  limit?: number;
  /** Minimum similarity score threshold (0-1, default: 0.5) */
  minScore?: number;
  /** Include keyword search results as fallback (default: true) */
  includeKeywordFallback?: boolean;
  /** Filter by document type */
  type?: string;
}

/**
 * A single semantic search result
 */
export interface SemanticSearchResultItem {
  document: KnowledgeDocumentResponse;
  /** Similarity score (0-1, higher is more similar) */
  score: number;
  /** Type of match: 'semantic' for vector similarity, 'keyword' for text match */
  matchType: 'semantic' | 'keyword';
}

/**
 * Response from semantic search
 */
export interface SemanticSearchResponse {
  results: SemanticSearchResultItem[];
  /** Type of search performed */
  searchType: 'semantic' | 'keyword';
  /** Original search query */
  query: string;
  /** Model used for embedding generation (if semantic) */
  embeddingModel?: string;
}

/**
 * Response from embedding backfill operation
 */
export interface EmbeddingBackfillResponse {
  processed: number;
  succeeded: number;
  failed: number;
}

/**
 * Statistics about embeddings for a tenant
 */
export interface EmbeddingStatsResponse {
  total: number;
  withEmbeddings: number;
  withoutEmbeddings: number;
  embeddingModels: Record<string, number>;
}
