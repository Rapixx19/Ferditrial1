'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  getKnowledgeDocuments,
  deleteKnowledgeDocument,
  type KnowledgeDocument,
} from '../api/tenant-knowledge';

export function useTenantKnowledge(tenantId: string) {
  const [documents, setDocuments] = useState<KnowledgeDocument[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchDocuments = useCallback(async () => {
    if (!tenantId) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await getKnowledgeDocuments(tenantId);
      setDocuments(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load knowledge documents');
    } finally {
      setIsLoading(false);
    }
  }, [tenantId]);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  const removeDocument = useCallback(async (documentId: string) => {
    try {
      await deleteKnowledgeDocument(documentId);
      setDocuments((prev) => prev.filter((d) => d.id !== documentId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete document');
    }
  }, []);

  return { documents, isLoading, error, refetch: fetchDocuments, removeDocument };
}
