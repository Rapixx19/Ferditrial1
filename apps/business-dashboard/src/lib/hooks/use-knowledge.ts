'use client';

import { useState, useCallback, useEffect } from 'react';
import { knowledgeApi } from '../api/knowledge';
import { useTenantId } from './use-auth';
import type {
  KnowledgeDocument,
  KnowledgeDocumentType,
  EmbeddingStats,
  SemanticSearchResult,
  UpdateKnowledgeInput,
  SemanticSearchOptions,
} from '@/types';

// =============================================================================
// CONSTANTS & HELPERS
// =============================================================================

// Check if demo mode is enabled
const isDemoMode = (): boolean => {
  return process.env.NEXT_PUBLIC_DEMO_MODE === 'true';
};

// =============================================================================
// TYPES
// =============================================================================

// Filter state
export interface KnowledgeFilterState {
  search: string;
  type: 'all' | KnowledgeDocumentType;
  status: 'all' | 'active' | 'inactive';
}

// Stats data
export interface KnowledgeStatsData {
  total: number;
  withEmbeddings: number;
  withoutEmbeddings: number;
  byType: Record<string, number>;
  searchReadyPercent: number;
}

// =============================================================================
// MOCK DATA FOR DEMO MODE
// =============================================================================

function getMockDocuments(): KnowledgeDocument[] {
  return [
    {
      id: 'doc-1',
      tenantId: 't1',
      industryId: null,
      title: 'Company Policies Manual',
      type: 'pdf',
      fileUrl: '/uploads/company-policies.pdf',
      extractedText: 'This document contains all company policies regarding employee conduct, leave policies, and workplace guidelines...',
      terminology: {},
      version: 1,
      active: true,
      embedding: [0.1, 0.2, 0.3],
      embeddingModel: 'text-embedding-3-small',
      embeddedAt: '2026-01-15T10:00:00Z',
      uploadedAt: '2026-01-10T09:00:00Z',
      updatedAt: '2026-01-15T10:00:00Z',
      deletedAt: null,
      aiSummary: 'Employee conduct expectations include professional behavior, adherence to dress code, and timely communication. Leave policies cover annual leave (20 days), sick leave (10 days), and parental leave (12 weeks). Workplace guidelines address safety protocols, equipment usage, and conflict resolution procedures.',
      clientEditedSummary: null,
      summaryEditedAt: null,
      summaryEditedBy: null,
    },
    {
      id: 'doc-2',
      tenantId: 't1',
      industryId: null,
      title: 'Service Guidelines',
      type: 'document',
      fileUrl: '/uploads/service-guidelines.docx',
      extractedText: 'Our service guidelines ensure consistent quality across all customer interactions. Key principles include timely responses...',
      terminology: {},
      version: 2,
      active: true,
      embedding: [0.4, 0.5, 0.6],
      embeddingModel: 'text-embedding-3-small',
      embeddedAt: '2026-01-12T14:30:00Z',
      uploadedAt: '2026-01-08T11:00:00Z',
      updatedAt: '2026-01-12T14:30:00Z',
      deletedAt: null,
      aiSummary: 'All customer interactions must be responded to within 2 hours during business hours. Staff should follow the greeting script, identify customer needs, and escalate complex issues to senior team members. Quality assurance reviews are conducted weekly on a random sample of interactions.',
      clientEditedSummary: 'Response time is 2 hours during business hours, 4 hours outside. Use greeting script, identify needs, escalate complex issues. QA reviews happen weekly.',
      summaryEditedAt: '2026-01-13T09:00:00Z',
      summaryEditedBy: 'user-1',
    },
    {
      id: 'doc-3',
      tenantId: 't1',
      industryId: null,
      title: 'FAQ Database',
      type: 'text',
      fileUrl: null,
      extractedText: 'Q: What are your business hours?\nA: We are open Monday through Friday from 9 AM to 5 PM...',
      terminology: {},
      version: 1,
      active: true,
      embedding: [0.7, 0.8, 0.9],
      embeddingModel: 'text-embedding-3-small',
      embeddedAt: '2026-01-18T09:15:00Z',
      uploadedAt: '2026-01-18T09:00:00Z',
      updatedAt: '2026-01-18T09:15:00Z',
      deletedAt: null,
      aiSummary: 'Business hours are Monday through Friday, 9 AM to 5 PM. Weekend support is available via email only. Appointment scheduling can be done online 24/7. Cancellation policy requires 24-hour notice for full refund.',
      clientEditedSummary: null,
      summaryEditedAt: null,
      summaryEditedBy: null,
    },
    {
      id: 'doc-4',
      tenantId: 't1',
      industryId: null,
      title: 'Product Catalog 2026',
      type: 'pdf',
      fileUrl: '/uploads/product-catalog-2026.pdf',
      extractedText: 'Our 2026 product line includes the following new offerings...',
      terminology: {},
      version: 1,
      active: true,
      embedding: null,
      embeddingModel: null,
      embeddedAt: null,
      uploadedAt: '2026-01-20T16:00:00Z',
      updatedAt: '2026-01-20T16:00:00Z',
      deletedAt: null,
      aiSummary: null,
      clientEditedSummary: null,
      summaryEditedAt: null,
      summaryEditedBy: null,
    },
    {
      id: 'doc-5',
      tenantId: 't1',
      industryId: null,
      title: 'Training Materials',
      type: 'pdf',
      fileUrl: '/uploads/training-materials.pdf',
      extractedText: 'Welcome to our comprehensive training program. This guide covers everything you need to know...',
      terminology: {},
      version: 3,
      active: true,
      embedding: [0.11, 0.22, 0.33],
      embeddingModel: 'text-embedding-3-small',
      embeddedAt: '2026-01-14T08:45:00Z',
      uploadedAt: '2026-01-05T10:00:00Z',
      updatedAt: '2026-01-14T08:45:00Z',
      deletedAt: null,
      aiSummary: null,
      clientEditedSummary: null,
      summaryEditedAt: null,
      summaryEditedBy: null,
    },
    {
      id: 'doc-6',
      tenantId: 't1',
      industryId: null,
      title: 'Compliance Documentation',
      type: 'document',
      fileUrl: '/uploads/compliance-docs.docx',
      extractedText: 'This document outlines our compliance requirements with GDPR, HIPAA, and other regulations...',
      terminology: {},
      version: 1,
      active: true,
      embedding: null,
      embeddingModel: null,
      embeddedAt: null,
      uploadedAt: '2026-01-19T13:00:00Z',
      updatedAt: '2026-01-19T13:00:00Z',
      deletedAt: null,
      aiSummary: null,
      clientEditedSummary: null,
      summaryEditedAt: null,
      summaryEditedBy: null,
    },
    {
      id: 'doc-7',
      tenantId: 't1',
      industryId: null,
      title: 'Brand Guidelines',
      type: 'pdf',
      fileUrl: '/uploads/brand-guidelines.pdf',
      extractedText: 'Our brand identity consists of the following key elements: logo usage, color palette, typography...',
      terminology: {},
      version: 2,
      active: true,
      embedding: [0.44, 0.55, 0.66],
      embeddingModel: 'text-embedding-3-small',
      embeddedAt: '2026-01-16T11:20:00Z',
      uploadedAt: '2026-01-03T15:30:00Z',
      updatedAt: '2026-01-16T11:20:00Z',
      deletedAt: null,
      aiSummary: null,
      clientEditedSummary: null,
      summaryEditedAt: null,
      summaryEditedBy: null,
    },
    {
      id: 'doc-8',
      tenantId: 't1',
      industryId: null,
      title: 'Pricing Strategy',
      type: 'text',
      fileUrl: null,
      extractedText: 'Our pricing tiers are structured as follows: Starter at $49/month, Professional at $99/month...',
      terminology: {},
      version: 1,
      active: false,
      embedding: [0.77, 0.88, 0.99],
      embeddingModel: 'text-embedding-3-small',
      embeddedAt: '2026-01-11T09:00:00Z',
      uploadedAt: '2026-01-01T08:00:00Z',
      updatedAt: '2026-01-11T09:00:00Z',
      deletedAt: null,
      aiSummary: null,
      clientEditedSummary: null,
      summaryEditedAt: null,
      summaryEditedBy: null,
    },
    {
      id: 'doc-9',
      tenantId: 't1',
      industryId: null,
      title: 'Customer Success Playbook',
      type: 'document',
      fileUrl: '/uploads/cs-playbook.docx',
      extractedText: 'This playbook outlines our approach to ensuring customer success through proactive engagement...',
      terminology: {},
      version: 1,
      active: true,
      embedding: [0.12, 0.23, 0.34],
      embeddingModel: 'text-embedding-3-small',
      embeddedAt: '2026-01-17T15:00:00Z',
      uploadedAt: '2026-01-17T14:30:00Z',
      updatedAt: '2026-01-17T15:00:00Z',
      deletedAt: null,
      aiSummary: null,
      clientEditedSummary: null,
      summaryEditedAt: null,
      summaryEditedBy: null,
    },
    {
      id: 'doc-10',
      tenantId: 't1',
      industryId: null,
      title: 'API Documentation',
      type: 'text',
      fileUrl: null,
      extractedText: 'Our REST API provides programmatic access to all platform features. Authentication is done via Bearer tokens...',
      terminology: {},
      version: 4,
      active: true,
      embedding: [0.45, 0.56, 0.67],
      embeddingModel: 'text-embedding-3-small',
      embeddedAt: '2026-01-21T10:30:00Z',
      uploadedAt: '2025-12-15T10:00:00Z',
      updatedAt: '2026-01-21T10:30:00Z',
      deletedAt: null,
      aiSummary: null,
      clientEditedSummary: null,
      summaryEditedAt: null,
      summaryEditedBy: null,
    },
    {
      id: 'doc-11',
      tenantId: 't1',
      industryId: null,
      title: 'Emergency Procedures',
      type: 'pdf',
      fileUrl: '/uploads/emergency-procedures.pdf',
      extractedText: 'In case of emergency, follow these procedures: 1. Stay calm, 2. Contact emergency services...',
      terminology: {},
      version: 1,
      active: true,
      embedding: [0.78, 0.89, 0.90],
      embeddingModel: 'text-embedding-3-small',
      embeddedAt: '2026-01-13T12:00:00Z',
      uploadedAt: '2026-01-13T11:00:00Z',
      updatedAt: '2026-01-13T12:00:00Z',
      deletedAt: null,
      aiSummary: null,
      clientEditedSummary: null,
      summaryEditedAt: null,
      summaryEditedBy: null,
    },
    {
      id: 'doc-12',
      tenantId: 't1',
      industryId: null,
      title: 'Onboarding Checklist',
      type: 'document',
      fileUrl: '/uploads/onboarding-checklist.docx',
      extractedText: 'New customer onboarding steps: 1. Welcome call, 2. Account setup, 3. Training session...',
      terminology: {},
      version: 2,
      active: true,
      embedding: [0.13, 0.24, 0.35],
      embeddingModel: 'text-embedding-3-small',
      embeddedAt: '2026-01-19T16:45:00Z',
      uploadedAt: '2026-01-06T09:00:00Z',
      updatedAt: '2026-01-19T16:45:00Z',
      deletedAt: null,
      aiSummary: null,
      clientEditedSummary: null,
      summaryEditedAt: null,
      summaryEditedBy: null,
    },
  ];
}

function getMockStats(): EmbeddingStats {
  const docs = getMockDocuments();
  const withEmbeddings = docs.filter((d) => d.embedding !== null).length;
  return {
    total: docs.length,
    withEmbeddings,
    withoutEmbeddings: docs.length - withEmbeddings,
    embeddingModels: {
      'text-embedding-3-small': withEmbeddings,
    },
  };
}

// =============================================================================
// HOOK STATE INTERFACE
// =============================================================================

interface UseKnowledgeState {
  documents: KnowledgeDocument[];
  stats: EmbeddingStats | null;
  searchResults: SemanticSearchResult[];
  total: number;
  isLoading: boolean;
  isLoadingStats: boolean;
  error: Error | null;
}

interface UseKnowledgeOptions {
  initialPage?: number;
  initialLimit?: number;
}

// =============================================================================
// MAIN HOOK
// =============================================================================

export function useKnowledge(options: UseKnowledgeOptions = {}) {
  const tenantId = useTenantId();
  const { initialPage = 1, initialLimit = 10 } = options;

  // Pagination state
  const [page, setPage] = useState(initialPage);
  const [limit, setLimit] = useState(initialLimit);

  // Filter state
  const [filters, setFilters] = useState<KnowledgeFilterState>({
    search: '',
    type: 'all',
    status: 'all',
  });

  // Data state
  const [state, setState] = useState<UseKnowledgeState>({
    documents: [],
    stats: null,
    searchResults: [],
    total: 0,
    isLoading: true,
    isLoadingStats: true,
    error: null,
  });

  // Mutation loading states
  const [isUploading, setIsUploading] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isGeneratingEmbeddings, setIsGeneratingEmbeddings] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [isSavingSummary, setIsSavingSummary] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  // Fetch documents from API
  const fetchDocuments = useCallback(async () => {
    const useMockData = !tenantId || isDemoMode();

    if (useMockData) {
      setState((prev) => ({ ...prev, isLoading: true, error: null }));

      // Simulate loading delay
      await new Promise((resolve) => setTimeout(resolve, 300));

      let documents = getMockDocuments();

      // Apply filters client-side for mock data
      if (filters.type !== 'all') {
        documents = documents.filter((d) => d.type === filters.type);
      }

      if (filters.status !== 'all') {
        documents = documents.filter((d) =>
          filters.status === 'active' ? d.active : !d.active
        );
      }

      if (filters.search) {
        const query = filters.search.toLowerCase();
        documents = documents.filter(
          (d) =>
            d.title.toLowerCase().includes(query) ||
            d.extractedText?.toLowerCase().includes(query)
        );
      }

      // Paginate
      const start = (page - 1) * limit;
      const paginatedDocuments = documents.slice(start, start + limit);

      setState((prev) => ({
        ...prev,
        documents: paginatedDocuments,
        total: documents.length,
        isLoading: false,
        error: null,
      }));

      return;
    }

    setState((prev) => ({ ...prev, isLoading: true, error: null }));

    try {
      // Build API filters
      const apiFilters: Record<string, string | number | boolean> = {
        page,
        limit,
      };

      if (filters.type !== 'all') {
        apiFilters.type = filters.type;
      }

      if (filters.status === 'active') {
        apiFilters.active = true;
      } else if (filters.status === 'inactive') {
        apiFilters.active = false;
      }

      const response = await knowledgeApi.list(tenantId, apiFilters);

      // Apply client-side search filter if API doesn't support it
      let filteredDocs = response.data || [];
      if (filters.search) {
        const query = filters.search.toLowerCase();
        filteredDocs = filteredDocs.filter(
          (d) =>
            d.title.toLowerCase().includes(query) ||
            d.extractedText?.toLowerCase().includes(query)
        );
      }

      setState((prev) => ({
        ...prev,
        documents: filteredDocs,
        total: response.total || filteredDocs.length,
        isLoading: false,
        error: null,
      }));
    } catch (err) {
      setState((prev) => ({
        ...prev,
        isLoading: false,
        error: err instanceof Error ? err : new Error('Failed to fetch documents'),
      }));
    }
  }, [tenantId, page, limit, filters]);

  // Fetch stats from API
  const fetchStats = useCallback(async () => {
    const useMockData = !tenantId || isDemoMode();

    if (useMockData) {
      setState((prev) => ({ ...prev, isLoadingStats: true }));
      await new Promise((resolve) => setTimeout(resolve, 200));
      setState((prev) => ({
        ...prev,
        stats: getMockStats(),
        isLoadingStats: false,
      }));
      return;
    }

    setState((prev) => ({ ...prev, isLoadingStats: true }));

    try {
      const stats = await knowledgeApi.getEmbeddingStats(tenantId);
      setState((prev) => ({
        ...prev,
        stats,
        isLoadingStats: false,
      }));
    } catch {
      setState((prev) => ({ ...prev, isLoadingStats: false }));
    }
  }, [tenantId]);

  // Upload a new document
  const uploadDocument = useCallback(
    async (file: File, title: string, type?: KnowledgeDocumentType): Promise<KnowledgeDocument | null> => {
      const useMockData = !tenantId || isDemoMode();

      setIsUploading(true);
      setUploadProgress(0);

      if (useMockData) {
        // Simulate upload progress
        for (let i = 0; i <= 100; i += 10) {
          await new Promise((resolve) => setTimeout(resolve, 100));
          setUploadProgress(i);
        }

        const newDocument: KnowledgeDocument = {
          id: `doc-${Date.now()}`,
          tenantId: 'tenant-1',
          industryId: null,
          title,
          type: type || 'file',
          fileUrl: `/uploads/${file.name}`,
          extractedText: null,
          terminology: {},
          version: 1,
          active: true,
          embedding: null,
          embeddingModel: null,
          embeddedAt: null,
          uploadedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          deletedAt: null,
          aiSummary: null,
          clientEditedSummary: null,
          summaryEditedAt: null,
          summaryEditedBy: null,
        };

        setState((prev) => ({
          ...prev,
          documents: [newDocument, ...prev.documents],
          total: prev.total + 1,
          stats: prev.stats
            ? {
                ...prev.stats,
                total: prev.stats.total + 1,
                withoutEmbeddings: prev.stats.withoutEmbeddings + 1,
              }
            : null,
        }));

        setIsUploading(false);
        setUploadProgress(0);
        return newDocument;
      }

      try {
        const created = await knowledgeApi.upload(tenantId, file, {
          title,
          type,
          onProgress: setUploadProgress,
        });

        setState((prev) => ({
          ...prev,
          documents: [created, ...prev.documents],
          total: prev.total + 1,
        }));

        // Refresh stats
        fetchStats();

        setIsUploading(false);
        setUploadProgress(0);
        return created;
      } catch (err) {
        setIsUploading(false);
        setUploadProgress(0);
        throw err;
      }
    },
    [tenantId, fetchStats]
  );

  // Update a document
  const updateDocument = useCallback(
    async (documentId: string, data: UpdateKnowledgeInput): Promise<KnowledgeDocument | null> => {
      const useMockData = !tenantId || isDemoMode();

      setIsUpdating(true);

      if (useMockData) {
        await new Promise((resolve) => setTimeout(resolve, 500));

        setState((prev) => ({
          ...prev,
          documents: prev.documents.map((d) =>
            d.id === documentId
              ? { ...d, ...data, updatedAt: new Date().toISOString() }
              : d
          ),
        }));

        setIsUpdating(false);
        return null;
      }

      try {
        const updated = await knowledgeApi.update(tenantId, documentId, data);

        setState((prev) => ({
          ...prev,
          documents: prev.documents.map((d) => (d.id === documentId ? updated : d)),
        }));

        setIsUpdating(false);
        return updated;
      } catch (err) {
        setIsUpdating(false);
        throw err;
      }
    },
    [tenantId]
  );

  // Delete a document
  const deleteDocument = useCallback(
    async (documentId: string): Promise<void> => {
      const useMockData = !tenantId || isDemoMode();

      setIsDeleting(true);

      if (useMockData) {
        await new Promise((resolve) => setTimeout(resolve, 500));

        const deletedDoc = state.documents.find((d) => d.id === documentId);
        setState((prev) => ({
          ...prev,
          documents: prev.documents.filter((d) => d.id !== documentId),
          total: prev.total - 1,
          stats: prev.stats && deletedDoc
            ? {
                ...prev.stats,
                total: prev.stats.total - 1,
                withEmbeddings: deletedDoc.embedding
                  ? prev.stats.withEmbeddings - 1
                  : prev.stats.withEmbeddings,
                withoutEmbeddings: !deletedDoc.embedding
                  ? prev.stats.withoutEmbeddings - 1
                  : prev.stats.withoutEmbeddings,
              }
            : prev.stats,
        }));

        setIsDeleting(false);
        return;
      }

      try {
        await knowledgeApi.delete(tenantId, documentId);

        setState((prev) => ({
          ...prev,
          documents: prev.documents.filter((d) => d.id !== documentId),
          total: prev.total - 1,
        }));

        // Refresh stats
        fetchStats();

        setIsDeleting(false);
      } catch (err) {
        setIsDeleting(false);
        throw err;
      }
    },
    [tenantId, state.documents, fetchStats]
  );

  // Restore a deleted document
  const restoreDocument = useCallback(
    async (documentId: string): Promise<KnowledgeDocument | null> => {
      const useMockData = !tenantId || isDemoMode();

      if (useMockData) {
        await new Promise((resolve) => setTimeout(resolve, 500));
        return null;
      }

      const restored = await knowledgeApi.restore(tenantId, documentId);
      fetchDocuments();
      fetchStats();
      return restored;
    },
    [tenantId, fetchDocuments, fetchStats]
  );

  // Download a document
  const downloadDocument = useCallback(
    async (documentId: string, filename?: string): Promise<void> => {
      const useMockData = !tenantId || isDemoMode();

      if (useMockData) {
        // In demo mode, just show a message
        return;
      }

      const document = state.documents.find((d) => d.id === documentId);
      await knowledgeApi.download(tenantId, documentId, filename || document?.title);
    },
    [tenantId, state.documents]
  );

  // Semantic search
  const semanticSearch = useCallback(
    async (query: string, options?: SemanticSearchOptions): Promise<SemanticSearchResult[]> => {
      const useMockData = !tenantId || isDemoMode();

      setIsSearching(true);

      if (useMockData) {
        await new Promise((resolve) => setTimeout(resolve, 500));

        // Mock semantic search results
        const docs = getMockDocuments().filter((d) => d.embedding !== null);
        const results: SemanticSearchResult[] = docs
          .filter(
            (d) =>
              d.title.toLowerCase().includes(query.toLowerCase()) ||
              d.extractedText?.toLowerCase().includes(query.toLowerCase())
          )
          .slice(0, options?.limit || 5)
          .map((document, index) => ({
            document,
            score: 1 - index * 0.1,
            matchType: 'semantic' as const,
          }));

        setState((prev) => ({ ...prev, searchResults: results }));
        setIsSearching(false);
        return results;
      }

      try {
        const response = await knowledgeApi.semanticSearch(tenantId, query, options);
        setState((prev) => ({ ...prev, searchResults: response.results }));
        setIsSearching(false);
        return response.results;
      } catch (err) {
        setIsSearching(false);
        throw err;
      }
    },
    [tenantId]
  );

  // Generate embeddings for documents without them
  const generateEmbeddings = useCallback(async (): Promise<{ processed: number; failed: number }> => {
    const useMockData = !tenantId || isDemoMode();

    setIsGeneratingEmbeddings(true);

    if (useMockData) {
      await new Promise((resolve) => setTimeout(resolve, 2000));

      // Update mock documents to have embeddings
      setState((prev) => ({
        ...prev,
        documents: prev.documents.map((d) =>
          d.embedding === null
            ? {
                ...d,
                embedding: [0.1, 0.2, 0.3],
                embeddingModel: 'text-embedding-3-small',
                embeddedAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              }
            : d
        ),
        stats: prev.stats
          ? {
              ...prev.stats,
              withEmbeddings: prev.stats.total,
              withoutEmbeddings: 0,
            }
          : null,
      }));

      setIsGeneratingEmbeddings(false);
      return { processed: 2, failed: 0 };
    }

    try {
      const result = await knowledgeApi.generateEmbeddings(tenantId);

      // Refresh documents and stats
      fetchDocuments();
      fetchStats();

      setIsGeneratingEmbeddings(false);
      return result;
    } catch (err) {
      setIsGeneratingEmbeddings(false);
      throw err;
    }
  }, [tenantId, fetchDocuments, fetchStats]);

  // Clear search results
  const clearSearchResults = useCallback(() => {
    setState((prev) => ({ ...prev, searchResults: [] }));
  }, []);

  // Update document summary
  const updateDocumentSummary = useCallback(
    async (documentId: string, clientEditedSummary: string): Promise<KnowledgeDocument | null> => {
      const useMockData = !tenantId || isDemoMode();

      setIsSavingSummary(true);

      if (useMockData) {
        await new Promise((resolve) => setTimeout(resolve, 500));

        setState((prev) => ({
          ...prev,
          documents: prev.documents.map((d) =>
            d.id === documentId
              ? {
                  ...d,
                  clientEditedSummary,
                  summaryEditedAt: new Date().toISOString(),
                  summaryEditedBy: 'current-user',
                  updatedAt: new Date().toISOString(),
                }
              : d
          ),
        }));

        setIsSavingSummary(false);
        return null;
      }

      try {
        const updated = await knowledgeApi.updateSummary(tenantId, documentId, { clientEditedSummary });

        setState((prev) => ({
          ...prev,
          documents: prev.documents.map((d) => (d.id === documentId ? updated : d)),
        }));

        setIsSavingSummary(false);
        return updated;
      } catch (err) {
        setIsSavingSummary(false);
        throw err;
      }
    },
    [tenantId]
  );

  // Fetch a single document by ID
  const fetchDocument = useCallback(
    async (documentId: string): Promise<KnowledgeDocument | null> => {
      const useMockData = !tenantId || isDemoMode();

      if (useMockData) {
        await new Promise((resolve) => setTimeout(resolve, 200));
        const doc = getMockDocuments().find((d) => d.id === documentId);
        return doc || null;
      }

      try {
        return await knowledgeApi.get(tenantId, documentId);
      } catch {
        return null;
      }
    },
    [tenantId]
  );

  // Fetch data on mount and when dependencies change
  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  // Update filters
  const updateFilters = useCallback((newFilters: Partial<KnowledgeFilterState>) => {
    setFilters((prev) => ({ ...prev, ...newFilters }));
    setPage(1); // Reset to first page when filters change
  }, []);

  // Refresh function
  const refresh = useCallback(() => {
    fetchDocuments();
    fetchStats();
  }, [fetchDocuments, fetchStats]);

  // Get document by ID helper
  const getDocumentById = useCallback(
    (documentId: string): KnowledgeDocument | undefined => {
      return state.documents.find((d) => d.id === documentId);
    },
    [state.documents]
  );

  // Computed stats
  const computedStats: KnowledgeStatsData | null = state.stats
    ? {
        total: state.stats.total,
        withEmbeddings: state.stats.withEmbeddings,
        withoutEmbeddings: state.stats.withoutEmbeddings,
        byType: {},
        searchReadyPercent:
          state.stats.total > 0
            ? Math.round((state.stats.withEmbeddings / state.stats.total) * 100)
            : 0,
      }
    : null;

  const totalPages = Math.ceil(state.total / limit);

  return {
    // Data
    documents: state.documents,
    stats: computedStats,
    searchResults: state.searchResults,

    // Pagination
    page,
    limit,
    total: state.total,
    totalPages,
    setPage,
    setLimit: (newLimit: number) => {
      setLimit(newLimit);
      setPage(1);
    },

    // Filters
    filters,
    updateFilters,

    // Loading states
    isLoading: state.isLoading,
    isLoadingStats: state.isLoadingStats,
    isUploading,
    isDeleting,
    isUpdating,
    isGeneratingEmbeddings,
    isSearching,
    isSavingSummary,
    uploadProgress,
    isMutating: isUploading || isDeleting || isUpdating || isGeneratingEmbeddings || isSavingSummary,

    // Error
    error: state.error,

    // Helpers
    getDocumentById,

    // Actions
    refresh,
    uploadDocument,
    updateDocument,
    deleteDocument,
    restoreDocument,
    downloadDocument,
    semanticSearch,
    generateEmbeddings,
    clearSearchResults,
    updateDocumentSummary,
    fetchDocument,
  };
}

export default useKnowledge;
