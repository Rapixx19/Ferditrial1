'use client';

import { Card, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useTenantKnowledge } from '@/lib/hooks/use-tenant-knowledge';
import { formatDate } from '@/lib/utils';

interface KnowledgeTabProps {
  tenantId: string;
}

export function KnowledgeTab({ tenantId }: KnowledgeTabProps) {
  const { documents, isLoading, error, refetch, removeDocument } = useTenantKnowledge(tenantId);

  const handleDelete = async (docId: string) => {
    if (confirm('Are you sure you want to delete this document?')) {
      await removeDocument(docId);
    }
  };

  return (
    <Card>
      <div className="flex items-center justify-between">
        <CardTitle>Knowledge Documents</CardTitle>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={refetch} disabled={isLoading}>
            Refresh
          </Button>
        </div>
      </div>

      {error && (
        <div className="mt-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
          {error}
        </div>
      )}

      <div className="mt-4">
        {isLoading ? (
          <div className="flex justify-center py-8">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-indigo-600" />
          </div>
        ) : documents.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <p>No knowledge documents found.</p>
            <p className="text-sm mt-1">
              Knowledge documents are seeded from the industry template during onboarding.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {documents.map((doc) => (
              <div key={doc.id} className="border border-gray-200 rounded-lg p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <h4 className="font-medium text-gray-900">{doc.title}</h4>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant="default">{doc.type}</Badge>
                      <Badge variant={doc.active ? 'success' : 'warning'}>
                        {doc.active ? 'Active' : 'Inactive'}
                      </Badge>
                      <span className="text-xs text-gray-400">{formatDate(doc.createdAt)}</span>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-red-600 hover:text-red-700 hover:bg-red-50"
                    onClick={() => handleDelete(doc.id)}
                  >
                    Delete
                  </Button>
                </div>
                {doc.extractedText && (
                  <pre className="mt-3 text-xs bg-gray-50 p-3 rounded text-gray-600 overflow-x-auto whitespace-pre-wrap">
                    {doc.extractedText.slice(0, 300)}
                    {doc.extractedText.length > 300 ? '...' : ''}
                  </pre>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}
