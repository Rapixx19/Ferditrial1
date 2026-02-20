'use client';

import { useState, useEffect, useCallback } from 'react';
import { apiClient, isDemoMode } from '../api/client';

export type DocumentStatus = 'pending' | 'processing' | 'completed' | 'failed';

export interface IndustryBrain {
  id: string;
  industryId: string;
  industryName: string;
  systemPrompt: string;
  personality: Record<string, unknown>;
  documentCount: number;
  chunkCount: number;
  status: 'active' | 'inactive';
  lastUpdated: string;
  createdAt: string;
}

export interface BrainDocument {
  id: string;
  brainId: string;
  filename: string;
  fileType: string;
  fileSize: number;
  status: DocumentStatus;
  chunkCount: number;
  error?: string;
  uploadedAt: string;
  processedAt?: string;
}

export interface KnowledgeEntry {
  id: string;
  brainId: string;
  type: 'faq' | 'terminology' | 'procedure' | 'general';
  question?: string;
  answer?: string;
  term?: string;
  definition?: string;
  content?: string;
  createdAt: string;
  updatedAt: string;
}

export interface IndustryBrainDetail extends IndustryBrain {
  documents: BrainDocument[];
  knowledgeEntries: KnowledgeEntry[];
}

// Tenant documents types
export interface TenantInfo {
  id: string;
  name: string;
  subdomain: string;
  active: boolean;
}

export interface TenantDocument {
  id: string;
  title: string;
  type: string;
  status: string;
  chunkCount: number;
  uploadedAt: string;
}

export interface TenantWithDocuments {
  tenant: TenantInfo;
  documents: TenantDocument[];
  totalChunks: number;
}

export interface TenantDocumentsData {
  industryBrainId: string;
  industryId: string;
  totalTenants: number;
  tenantsWithDocuments: number;
  tenants: TenantWithDocuments[];
}

// Demo data
const demoBrains: IndustryBrain[] = [
  {
    id: '1',
    industryId: 'spa',
    industryName: 'Spa & Wellness',
    systemPrompt: 'You are a friendly and professional spa receptionist AI assistant...',
    personality: { tone: 'warm', formality: 'professional' },
    documentCount: 12,
    chunkCount: 458,
    status: 'active',
    lastUpdated: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
    createdAt: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: '2',
    industryId: 'dental',
    industryName: 'Dental Practice',
    systemPrompt: 'You are a knowledgeable dental practice assistant...',
    personality: { tone: 'reassuring', formality: 'professional' },
    documentCount: 8,
    chunkCount: 312,
    status: 'active',
    lastUpdated: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
    createdAt: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: '3',
    industryId: 'fitness',
    industryName: 'Fitness Studio',
    systemPrompt: 'You are an energetic fitness studio assistant...',
    personality: { tone: 'energetic', formality: 'casual' },
    documentCount: 15,
    chunkCount: 623,
    status: 'active',
    lastUpdated: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
    createdAt: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: '4',
    industryId: 'restaurant',
    industryName: 'Restaurant',
    systemPrompt: 'You are a helpful restaurant reservation assistant...',
    personality: { tone: 'friendly', formality: 'casual' },
    documentCount: 6,
    chunkCount: 189,
    status: 'active',
    lastUpdated: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
    createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: '5',
    industryId: 'salon',
    industryName: 'Hair Salon',
    systemPrompt: 'You are a stylish and friendly hair salon assistant...',
    personality: { tone: 'trendy', formality: 'casual' },
    documentCount: 10,
    chunkCount: 387,
    status: 'inactive',
    lastUpdated: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString(),
    createdAt: new Date(Date.now() - 120 * 24 * 60 * 60 * 1000).toISOString(),
  },
];

const demoBrainDetail: IndustryBrainDetail = {
  ...demoBrains[0],
  documents: [
    {
      id: 'doc-1',
      brainId: '1',
      filename: 'spa-services-guide.pdf',
      fileType: 'application/pdf',
      fileSize: 2456000,
      status: 'completed',
      chunkCount: 145,
      uploadedAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
      processedAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: 'doc-2',
      brainId: '1',
      filename: 'pricing-menu.pdf',
      fileType: 'application/pdf',
      fileSize: 1234000,
      status: 'completed',
      chunkCount: 78,
      uploadedAt: new Date(Date.now() - 25 * 24 * 60 * 60 * 1000).toISOString(),
      processedAt: new Date(Date.now() - 25 * 24 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: 'doc-3',
      brainId: '1',
      filename: 'faq-document.docx',
      fileType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      fileSize: 567000,
      status: 'processing',
      chunkCount: 0,
      uploadedAt: new Date(Date.now() - 1 * 60 * 60 * 1000).toISOString(),
    },
  ],
  knowledgeEntries: [
    {
      id: 'ke-1',
      brainId: '1',
      type: 'faq',
      question: 'What are your opening hours?',
      answer: 'We are open Monday to Saturday, 9 AM to 8 PM, and Sunday 10 AM to 6 PM.',
      createdAt: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000).toISOString(),
      updatedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: 'ke-2',
      brainId: '1',
      type: 'terminology',
      term: 'Deep Tissue Massage',
      definition:
        'A massage technique that focuses on realigning deeper layers of muscles and connective tissue.',
      createdAt: new Date(Date.now() - 18 * 24 * 60 * 60 * 1000).toISOString(),
      updatedAt: new Date(Date.now() - 18 * 24 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: 'ke-3',
      brainId: '1',
      type: 'procedure',
      content:
        'For cancellations, customers should call at least 24 hours in advance to avoid a cancellation fee.',
      createdAt: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString(),
      updatedAt: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString(),
    },
  ],
};

export function useIndustryBrains() {
  const [brains, setBrains] = useState<IndustryBrain[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchBrains = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    if (isDemoMode) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      setBrains(demoBrains);
      setIsLoading(false);
      return;
    }

    try {
      const data = await apiClient.get<IndustryBrain[]>('/api/v1/admin/industry-brains');
      setBrains(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load industry brains');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBrains();
  }, [fetchBrains]);

  const getTotalStats = () => {
    return {
      totalBrains: brains.length,
      activeBrains: brains.filter((b) => b.status === 'active').length,
      totalDocuments: brains.reduce((sum, b) => sum + b.documentCount, 0),
      totalChunks: brains.reduce((sum, b) => sum + b.chunkCount, 0),
    };
  };

  return {
    brains,
    isLoading,
    error,
    refetch: fetchBrains,
    stats: getTotalStats(),
  };
}

export function useIndustryBrainDetail(brainId: string) {
  const [brain, setBrain] = useState<IndustryBrainDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchBrain = useCallback(async () => {
    if (!brainId) return;

    setIsLoading(true);
    setError(null);

    if (isDemoMode) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      const baseBrain = demoBrains.find((b) => b.id === brainId);
      if (baseBrain) {
        setBrain({ ...demoBrainDetail, ...baseBrain });
      } else {
        setError('Industry brain not found');
      }
      setIsLoading(false);
      return;
    }

    try {
      const data = await apiClient.get<IndustryBrainDetail>(
        `/api/v1/admin/industry-brains/${brainId}`,
      );
      setBrain(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load industry brain');
    } finally {
      setIsLoading(false);
    }
  }, [brainId]);

  useEffect(() => {
    fetchBrain();
  }, [fetchBrain]);

  const updateSystemPrompt = async (newPrompt: string): Promise<boolean> => {
    if (isDemoMode) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      setBrain((prev) => (prev ? { ...prev, systemPrompt: newPrompt } : null));
      return true;
    }

    try {
      await apiClient.patch(`/api/v1/admin/industry-brains/${brainId}`, {
        systemPrompt: newPrompt,
      });
      await fetchBrain();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update system prompt');
      return false;
    }
  };

  const updatePersonality = async (personality: Record<string, unknown>): Promise<boolean> => {
    if (isDemoMode) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      setBrain((prev) => (prev ? { ...prev, personality } : null));
      return true;
    }

    try {
      await apiClient.patch(`/api/v1/admin/industry-brains/${brainId}`, { personality });
      await fetchBrain();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update personality');
      return false;
    }
  };

  const uploadDocument = async (file: File): Promise<boolean> => {
    if (isDemoMode) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      const newDoc: BrainDocument = {
        id: `doc-${Date.now()}`,
        brainId,
        filename: file.name,
        fileType: file.type,
        fileSize: file.size,
        status: 'processing',
        chunkCount: 0,
        uploadedAt: new Date().toISOString(),
      };
      setBrain((prev) => (prev ? { ...prev, documents: [...prev.documents, newDoc] } : null));
      return true;
    }

    try {
      const formData = new FormData();
      formData.append('file', file);
      await apiClient.request(`/api/v1/admin/industry-brains/${brainId}/documents`, {
        method: 'POST',
        body: formData,
        headers: {},
      });
      await fetchBrain();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload document');
      return false;
    }
  };

  const deleteDocument = async (documentId: string): Promise<boolean> => {
    if (isDemoMode) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      setBrain((prev) =>
        prev ? { ...prev, documents: prev.documents.filter((d) => d.id !== documentId) } : null,
      );
      return true;
    }

    try {
      await apiClient.delete(`/api/v1/admin/industry-brains/${brainId}/documents/${documentId}`);
      await fetchBrain();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete document');
      return false;
    }
  };

  const addKnowledgeEntry = async (
    entry: Omit<KnowledgeEntry, 'id' | 'brainId' | 'createdAt' | 'updatedAt'>,
  ): Promise<boolean> => {
    if (isDemoMode) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      const newEntry: KnowledgeEntry = {
        ...entry,
        id: `ke-${Date.now()}`,
        brainId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      setBrain((prev) =>
        prev ? { ...prev, knowledgeEntries: [...prev.knowledgeEntries, newEntry] } : null,
      );
      return true;
    }

    try {
      await apiClient.post(`/api/v1/admin/industry-brains/${brainId}/knowledge`, entry);
      await fetchBrain();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add knowledge entry');
      return false;
    }
  };

  const testQuery = async (
    query: string,
  ): Promise<{ answer: string; sources: string[] } | null> => {
    if (isDemoMode) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      return {
        answer: `Based on the ${brain?.industryName} knowledge base, here is a sample response to your query: "${query}". This would contain relevant information from the uploaded documents and knowledge entries.`,
        sources: ['spa-services-guide.pdf', 'FAQ Entry #1'],
      };
    }

    try {
      const result = await apiClient.post<{ answer: string; sources: string[] }>(
        `/api/v1/admin/industry-brains/${brainId}/test-query`,
        { query },
      );
      return result;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to test query');
      return null;
    }
  };

  const syncToTenants = async (): Promise<boolean> => {
    if (isDemoMode) {
      await new Promise((resolve) => setTimeout(resolve, 2000));
      return true;
    }

    try {
      await apiClient.post(`/api/v1/admin/industry-brains/${brainId}/sync`);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to sync to tenants');
      return false;
    }
  };

  return {
    brain,
    isLoading,
    error,
    refetch: fetchBrain,
    updateSystemPrompt,
    updatePersonality,
    uploadDocument,
    deleteDocument,
    addKnowledgeEntry,
    testQuery,
    syncToTenants,
  };
}

// Demo data for tenant documents
const demoTenantDocumentsData: TenantDocumentsData = {
  industryBrainId: '1',
  industryId: 'spa',
  totalTenants: 5,
  tenantsWithDocuments: 3,
  tenants: [
    {
      tenant: {
        id: 't1',
        name: 'Wellness Spa Center',
        subdomain: 'wellness-spa',
        active: true,
      },
      documents: [
        {
          id: 'td1',
          title: 'service-menu.pdf',
          type: 'pdf',
          status: 'completed',
          chunkCount: 45,
          uploadedAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
        },
        {
          id: 'td2',
          title: 'faq.txt',
          type: 'txt',
          status: 'completed',
          chunkCount: 12,
          uploadedAt: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString(),
        },
      ],
      totalChunks: 57,
    },
    {
      tenant: {
        id: 't2',
        name: 'Serenity Day Spa',
        subdomain: 'serenity',
        active: true,
      },
      documents: [
        {
          id: 'td3',
          title: 'treatments.pdf',
          type: 'pdf',
          status: 'processing',
          chunkCount: 0,
          uploadedAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
        },
      ],
      totalChunks: 0,
    },
    {
      tenant: {
        id: 't3',
        name: 'Harmony Wellness',
        subdomain: 'harmony',
        active: false,
      },
      documents: [
        {
          id: 'td4',
          title: 'pricing-2024.pdf',
          type: 'pdf',
          status: 'completed',
          chunkCount: 28,
          uploadedAt: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(),
        },
      ],
      totalChunks: 28,
    },
  ],
};

// All tenants for the upload modal (includes empty ones)
const demoAllTenants: TenantInfo[] = [
  { id: 't1', name: 'Wellness Spa Center', subdomain: 'wellness-spa', active: true },
  { id: 't2', name: 'Serenity Day Spa', subdomain: 'serenity', active: true },
  { id: 't3', name: 'Harmony Wellness', subdomain: 'harmony', active: false },
  { id: 't4', name: 'Relaxation Retreat', subdomain: 'relaxation', active: true },
  { id: 't5', name: 'Bliss Spa', subdomain: 'bliss', active: true },
];

export function useIndustryBrainTenantDocuments(brainId: string) {
  const [data, setData] = useState<TenantDocumentsData | null>(null);
  const [allTenants, setAllTenants] = useState<TenantInfo[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [includeEmpty, setIncludeEmpty] = useState(false);

  const fetchTenantDocuments = useCallback(async () => {
    if (!brainId) return;

    setIsLoading(true);
    setError(null);

    if (isDemoMode) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      // In demo mode, add empty tenants if includeEmpty is true
      const demoData = { ...demoTenantDocumentsData, industryBrainId: brainId };
      if (includeEmpty) {
        demoData.tenants = [
          ...demoData.tenants,
          {
            tenant: {
              id: 't4',
              name: 'Relaxation Retreat',
              subdomain: 'relaxation',
              active: true,
            },
            documents: [],
            totalChunks: 0,
          },
          {
            tenant: {
              id: 't5',
              name: 'Bliss Spa',
              subdomain: 'bliss',
              active: true,
            },
            documents: [],
            totalChunks: 0,
          },
        ];
      }
      setData(demoData);
      setIsLoading(false);
      return;
    }

    try {
      const url = `/api/v1/admin/industry-brains/${brainId}/tenant-documents?includeEmpty=${includeEmpty}`;
      const result = await apiClient.get<TenantDocumentsData>(url);
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load tenant documents');
    } finally {
      setIsLoading(false);
    }
  }, [brainId, includeEmpty]);

  useEffect(() => {
    fetchTenantDocuments();
  }, [fetchTenantDocuments]);

  const uploadForTenant = async (tenantId: string, file: File): Promise<boolean> => {
    if (isDemoMode) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      const newDoc: TenantDocument = {
        id: `td-${Date.now()}`,
        title: file.name,
        type: file.name.split('.').pop() || 'unknown',
        status: 'processing',
        chunkCount: 0,
        uploadedAt: new Date().toISOString(),
      };
      setData((prev) => {
        if (!prev) return prev;
        const updatedTenants = prev.tenants.map((t) => {
          if (t.tenant.id === tenantId) {
            return { ...t, documents: [...t.documents, newDoc] };
          }
          return t;
        });
        return { ...prev, tenants: updatedTenants };
      });
      return true;
    }

    try {
      const formData = new FormData();
      formData.append('file', file);
      await apiClient.request(
        `/api/v1/admin/industry-brains/${brainId}/tenant/${tenantId}/documents`,
        {
          method: 'POST',
          body: formData,
          headers: {},
        },
      );
      await fetchTenantDocuments();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload document');
      return false;
    }
  };

  const deleteDocument = async (documentId: string): Promise<boolean> => {
    if (isDemoMode) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      setData((prev) => {
        if (!prev) return prev;
        const updatedTenants = prev.tenants.map((t) => ({
          ...t,
          documents: t.documents.filter((d) => d.id !== documentId),
          totalChunks: t.documents
            .filter((d) => d.id !== documentId)
            .reduce((sum, d) => sum + d.chunkCount, 0),
        }));
        return { ...prev, tenants: updatedTenants };
      });
      return true;
    }

    try {
      await apiClient.delete(`/api/v1/admin/industry-brains/${brainId}/documents/${documentId}`);
      await fetchTenantDocuments();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete document');
      return false;
    }
  };

  // Fetch all tenants for the upload modal (always includes empty tenants)
  const fetchAllTenants = useCallback(async () => {
    if (!brainId) return;

    if (isDemoMode) {
      setAllTenants(demoAllTenants);
      return;
    }

    try {
      const url = `/api/v1/admin/industry-brains/${brainId}/tenant-documents?includeEmpty=true`;
      const result = await apiClient.get<TenantDocumentsData>(url);
      setAllTenants(result.tenants.map((t) => t.tenant));
    } catch {
      // Fallback to current tenants if fetch fails
      if (data) {
        setAllTenants(data.tenants.map((t) => t.tenant));
      }
    }
  }, [brainId, data]);

  return {
    data,
    allTenants,
    isLoading,
    error,
    includeEmpty,
    setIncludeEmpty,
    refetch: fetchTenantDocuments,
    fetchAllTenants,
    uploadForTenant,
    deleteDocument,
  };
}
