// =============================================================================
// INDUSTRIES & KNOWLEDGE
// =============================================================================

export interface Industry {
  id: string;
  code: string;
  name: string;
  description: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export type KnowledgeDocumentType = 'pdf' | 'text' | 'document' | 'file';

export interface KnowledgeDocument {
  id: string;
  tenantId: string;
  industryId: string | null;
  title: string;
  type: KnowledgeDocumentType | null;
  fileUrl: string | null;
  extractedText: string | null;
  terminology: Record<string, unknown>;
  version: number;
  active: boolean;
  embedding: number[] | null;
  embeddingModel: string | null;
  embeddedAt: string | null;
  uploadedAt: string;
  updatedAt: string;
  deletedAt: string | null;
  aiSummary: string | null;
  clientEditedSummary: string | null;
  summaryEditedAt: string | null;
  summaryEditedBy: string | null;
}

export interface UpdateDocumentSummaryInput {
  clientEditedSummary: string;
}

export interface KnowledgeDocumentListResponse {
  data: KnowledgeDocument[];
  total: number;
  page: number;
  limit: number;
}

export interface EmbeddingStats {
  total: number;
  withEmbeddings: number;
  withoutEmbeddings: number;
  embeddingModels: Record<string, number>;
}

export interface SemanticSearchResult {
  document: KnowledgeDocument;
  score: number;
  matchType: 'semantic' | 'keyword';
}

export interface SemanticSearchResponse {
  results: SemanticSearchResult[];
  searchType: 'semantic' | 'keyword';
  query: string;
  embeddingModel?: string;
}

export interface SemanticSearchOptions {
  limit?: number;
  threshold?: number;
  includeContent?: boolean;
}

export interface UpdateKnowledgeInput {
  title?: string;
  active?: boolean;
  type?: KnowledgeDocumentType;
}

export interface AuditLog {
  id: string;
  tenantId: string | null;
  userId: string | null;
  action: string;
  resource: string;
  resourceId: string | null;
  details: Record<string, unknown>;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
}
