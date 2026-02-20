import { apiClient, isDemoMode } from './client';

// =============================================================================
// Types
// =============================================================================

export interface KnowledgeDocument {
  id: string;
  tenantId: string;
  title: string;
  type: string;
  extractedText: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

// =============================================================================
// Demo Data
// =============================================================================

const demoDocuments: KnowledgeDocument[] = [
  {
    id: '1',
    tenantId: 'demo-1',
    title: 'FAQ - Business Hours',
    type: 'faq',
    extractedText: 'Q: What are your business hours?\nA: We are open Monday to Friday 9am to 5pm.',
    active: true,
    createdAt: '2024-06-15T10:00:00Z',
    updatedAt: '2024-06-15T10:00:00Z',
  },
  {
    id: '2',
    tenantId: 'demo-1',
    title: 'FAQ - Cancellation Policy',
    type: 'faq',
    extractedText:
      'Q: What is your cancellation policy?\nA: Please cancel at least 24 hours in advance.',
    active: true,
    createdAt: '2024-06-15T10:00:00Z',
    updatedAt: '2024-06-15T10:00:00Z',
  },
];

// =============================================================================
// API Functions
// =============================================================================

export async function getKnowledgeDocuments(tenantId: string): Promise<KnowledgeDocument[]> {
  if (isDemoMode) {
    await new Promise((r) => setTimeout(r, 200));
    return demoDocuments.map((d) => ({ ...d, tenantId }));
  }
  const result = await apiClient.get<{ data: KnowledgeDocument[] }>(`/api/v1/knowledge-documents`, {
    tenantId,
  });
  return result.data;
}

export async function deleteKnowledgeDocument(documentId: string): Promise<void> {
  if (isDemoMode) {
    await new Promise((r) => setTimeout(r, 200));
    return;
  }
  await apiClient.delete(`/api/v1/knowledge-documents/${documentId}`);
}
