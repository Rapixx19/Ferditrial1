/**
 * Knowledge API Client
 * Handles document upload, management, and semantic search
 */

import { apiClient } from './client';
import type {
  KnowledgeDocument,
  KnowledgeDocumentListResponse,
  EmbeddingStats,
  SemanticSearchResponse,
  SemanticSearchOptions,
  UpdateKnowledgeInput,
  UpdateDocumentSummaryInput,
} from '@/types';

export interface KnowledgeListParams {
  page?: number;
  limit?: number;
  type?: string;
  active?: boolean;
  [key: string]: string | number | boolean | undefined;
}

export interface UploadOptions {
  title: string;
  type?: string;
  onProgress?: (progress: number) => void;
}

export const knowledgeApi = {
  /**
   * Upload a new knowledge document
   */
  upload: async (
    tenantId: string,
    file: File,
    options: UploadOptions,
  ): Promise<KnowledgeDocument> => {
    const additionalData: Record<string, string> = {
      title: options.title,
    };
    if (options.type) {
      additionalData.type = options.type;
    }
    return apiClient.upload<KnowledgeDocument>(
      `/api/v1/tenants/${tenantId}/knowledge/upload`,
      file,
      additionalData,
      { onProgress: options.onProgress },
    );
  },

  /**
   * List knowledge documents with pagination and filters
   */
  list: async (
    tenantId: string,
    params?: KnowledgeListParams,
  ): Promise<KnowledgeDocumentListResponse> => {
    return apiClient.get<KnowledgeDocumentListResponse>(
      `/api/v1/tenants/${tenantId}/knowledge`,
      params,
    );
  },

  /**
   * Get a single knowledge document by ID
   */
  get: async (tenantId: string, id: string): Promise<KnowledgeDocument> => {
    return apiClient.get<KnowledgeDocument>(`/api/v1/tenants/${tenantId}/knowledge/${id}`);
  },

  /**
   * Update a knowledge document
   */
  update: async (
    tenantId: string,
    id: string,
    data: UpdateKnowledgeInput,
  ): Promise<KnowledgeDocument> => {
    return apiClient.put<KnowledgeDocument>(`/api/v1/tenants/${tenantId}/knowledge/${id}`, data);
  },

  /**
   * Update the client-edited summary for a document
   */
  updateSummary: async (
    tenantId: string,
    id: string,
    data: UpdateDocumentSummaryInput,
  ): Promise<KnowledgeDocument> => {
    return apiClient.patch<KnowledgeDocument>(
      `/api/v1/tenants/${tenantId}/knowledge/${id}/summary`,
      data,
    );
  },

  /**
   * Delete a knowledge document (soft delete)
   */
  delete: async (tenantId: string, id: string): Promise<void> => {
    return apiClient.delete<void>(`/api/v1/tenants/${tenantId}/knowledge/${id}`);
  },

  /**
   * Restore a deleted knowledge document
   */
  restore: async (tenantId: string, id: string): Promise<KnowledgeDocument> => {
    return apiClient.post<KnowledgeDocument>(`/api/v1/tenants/${tenantId}/knowledge/${id}/restore`);
  },

  /**
   * Download a knowledge document file
   */
  download: async (tenantId: string, id: string, filename?: string): Promise<Blob> => {
    return apiClient.download(`/api/v1/tenants/${tenantId}/knowledge/${id}/download`, filename);
  },

  /**
   * Search knowledge documents by keyword
   */
  search: async (tenantId: string, query: string): Promise<KnowledgeDocumentListResponse> => {
    return apiClient.get<KnowledgeDocumentListResponse>(
      `/api/v1/tenants/${tenantId}/knowledge/search`,
      { q: query },
    );
  },

  /**
   * Semantic (AI-powered) search of knowledge documents
   */
  semanticSearch: async (
    tenantId: string,
    query: string,
    options?: SemanticSearchOptions,
  ): Promise<SemanticSearchResponse> => {
    return apiClient.get<SemanticSearchResponse>(
      `/api/v1/tenants/${tenantId}/knowledge/semantic-search`,
      { q: query, ...options },
    );
  },

  /**
   * Get embedding statistics for the tenant
   */
  getEmbeddingStats: async (tenantId: string): Promise<EmbeddingStats> => {
    return apiClient.get<EmbeddingStats>(`/api/v1/tenants/${tenantId}/knowledge/embeddings/stats`);
  },

  /**
   * Generate embeddings for all documents without them
   */
  generateEmbeddings: async (tenantId: string): Promise<{ processed: number; failed: number }> => {
    return apiClient.post<{ processed: number; failed: number }>(
      `/api/v1/tenants/${tenantId}/knowledge/embeddings/generate`,
    );
  },
};

export default knowledgeApi;
