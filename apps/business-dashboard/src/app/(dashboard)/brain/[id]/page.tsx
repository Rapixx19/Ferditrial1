'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useKnowledge } from '@/lib/hooks/use-knowledge';
import { useRealtime, useDocumentEvents, DocumentEventData } from '@/lib/hooks/use-realtime';
import { toast } from '@/lib/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { PageWrapper } from '@/components/layout';
import type { KnowledgeDocument } from '@/types';

// =============================================================================
// HELPERS
// =============================================================================

function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '--';
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getTypeBadgeVariant(type: string | null): 'default' | 'primary' | 'info' | 'warning' {
  switch (type) {
    case 'pdf': return 'danger' as 'default';
    case 'text': return 'info';
    case 'document': return 'primary';
    default: return 'default';
  }
}

// Processing indicator with progress
function ProcessingIndicator({ progress, label }: { progress?: number; label?: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="relative flex h-2 w-2">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75" />
        <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500" />
      </span>
      <span className="text-xs font-medium text-blue-600">
        {label || (progress !== undefined ? `${progress}%` : 'Processing...')}
      </span>
    </span>
  );
}

// =============================================================================
// MAIN PAGE COMPONENT
// =============================================================================

// Processing state type
interface ProcessingState {
  status: 'processing' | 'completed' | 'failed';
  progress?: number;
  error?: string;
}

export default function DocumentDetailPage() {
  const params = useParams();
  const router = useRouter();
  const documentId = params.id as string;

  const { fetchDocument, updateDocumentSummary, isSavingSummary } = useKnowledge();

  const [document, setDocument] = useState<KnowledgeDocument | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [editedSummary, setEditedSummary] = useState('');

  // Realtime connection and processing state
  const { isConnected } = useRealtime();
  const [processingState, setProcessingState] = useState<ProcessingState | null>(null);

  // Handle document events for this specific document
  const handleDocumentProcessing = useCallback((data: DocumentEventData) => {
    if (data.documentId === documentId) {
      setProcessingState({
        status: 'processing',
        progress: data.progress,
      });
    }
  }, [documentId]);

  const handleDocumentCompleted = useCallback(async (data: DocumentEventData) => {
    if (data.documentId === documentId) {
      setProcessingState(null);
      toast.success('Processing complete', 'Document is now searchable.');
      // Refresh the document data
      const updatedDoc = await fetchDocument(documentId);
      if (updatedDoc) {
        setDocument(updatedDoc);
      }
    }
  }, [documentId, fetchDocument]);

  const handleDocumentFailed = useCallback((data: DocumentEventData) => {
    if (data.documentId === documentId) {
      setProcessingState({
        status: 'failed',
        error: data.error,
      });
      toast.error('Processing failed', data.error || 'Unknown error occurred.');
    }
  }, [documentId]);

  // Subscribe to document events
  useDocumentEvents({
    onProcessing: handleDocumentProcessing,
    onCompleted: handleDocumentCompleted,
    onFailed: handleDocumentFailed,
  }, [handleDocumentProcessing, handleDocumentCompleted, handleDocumentFailed]);

  // Fetch document on mount
  useEffect(() => {
    let cancelled = false;

    async function load() {
      setIsLoading(true);
      const doc = await fetchDocument(documentId);
      if (!cancelled) {
        setDocument(doc);
        setIsLoading(false);
      }
    }

    load();
    return () => { cancelled = true; };
  }, [documentId, fetchDocument]);

  // Derived values
  const effectiveSummary = document?.clientEditedSummary || document?.aiSummary || null;
  const hasClientEdit = !!document?.clientEditedSummary;

  // Check if extracted text is base64
  const isBase64Content = document?.extractedText
    ? document.extractedText.length > 100 && /^[A-Za-z0-9+/=]+$/.test(document.extractedText.substring(0, 100))
    : false;

  // Handlers
  const handleStartEdit = () => {
    setEditedSummary(effectiveSummary || '');
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    setEditedSummary('');
  };

  const handleSaveSummary = async () => {
    if (!editedSummary.trim()) {
      toast.error('Empty summary', 'Please enter a summary.');
      return;
    }

    try {
      const updated = await updateDocumentSummary(documentId, editedSummary.trim());
      if (updated) {
        setDocument(updated);
      } else {
        // Demo mode: update locally
        setDocument((prev) =>
          prev
            ? {
                ...prev,
                clientEditedSummary: editedSummary.trim(),
                summaryEditedAt: new Date().toISOString(),
                summaryEditedBy: 'current-user',
              }
            : prev
        );
      }
      setIsEditing(false);
      setEditedSummary('');
      toast.success('Summary saved', 'Your edited summary has been saved and will be prioritized by the AI.');
    } catch (err) {
      toast.error('Save failed', err instanceof Error ? err.message : 'Could not save the summary.');
    }
  };

  // ---------------------------------------------------------------------------
  // Loading state
  // ---------------------------------------------------------------------------

  if (isLoading) {
    return (
      <div className="space-y-6 p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-1/3" />
          <div className="h-4 bg-gray-200 rounded w-1/2" />
          <div className="h-48 bg-gray-200 rounded" />
          <div className="h-64 bg-gray-200 rounded" />
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // Not found
  // ---------------------------------------------------------------------------

  if (!document) {
    return (
      <div className="space-y-6 p-6">
        <div className="text-center py-12">
          <h2 className="text-xl font-semibold text-gray-900">Document not found</h2>
          <p className="text-gray-500 mt-2">The document you are looking for does not exist or has been deleted.</p>
          <Button className="mt-4" onClick={() => router.push('/brain')}>
            Back to The Brain
          </Button>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  return (
    <PageWrapper>
    <div className="space-y-6 p-6">
      {/* Breadcrumb & Back Button */}
      <div className="flex items-center gap-2 text-sm text-gray-500">
        <button onClick={() => router.push('/brain')} className="hover:text-gray-700 transition-colors">
          The Brain
        </button>
        <span>/</span>
        <span className="text-gray-900 font-medium truncate">{document.title}</span>
      </div>

      {/* Header Card */}
      <Card>
        <CardContent className="p-6">
          <div className="flex items-start justify-between">
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <h1 className="text-xl font-bold text-gray-900">{document.title}</h1>
                {document.type && (
                  <Badge variant={getTypeBadgeVariant(document.type)} size="sm">
                    {document.type.toUpperCase()}
                  </Badge>
                )}
                {isConnected && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-green-50 border border-green-200">
                    <span className="relative flex h-1.5 w-1.5">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
                      <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-green-500" />
                    </span>
                    <span className="text-xs font-medium text-green-700">Live</span>
                  </span>
                )}
              </div>
              <div className="flex items-center gap-4 text-sm text-gray-500">
                <span>Version {document.version}</span>
                <span>Uploaded {formatDate(document.uploadedAt)}</span>
                {processingState?.status === 'processing' ? (
                  <Badge variant="info" size="sm" className="animate-pulse">
                    Processing{processingState.progress !== undefined ? ` ${processingState.progress}%` : '...'}
                  </Badge>
                ) : processingState?.status === 'failed' ? (
                  <Badge variant="danger" size="sm" title={processingState.error}>
                    Failed
                  </Badge>
                ) : document.embeddedAt ? (
                  <Badge variant="success" size="sm">Embedded</Badge>
                ) : (
                  <Badge variant="warning" size="sm">No Embedding</Badge>
                )}
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => router.push('/brain')}>
              Back
            </Button>
          </div>

          {/* Processing progress bar */}
          {processingState?.status === 'processing' && (
            <div className="mt-4 space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-600">Generating embeddings...</span>
                <ProcessingIndicator progress={processingState.progress} />
              </div>
              {processingState.progress !== undefined && (
                <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-500 transition-all duration-300 rounded-full"
                    style={{ width: `${processingState.progress}%` }}
                  />
                </div>
              )}
            </div>
          )}

          {/* Failed processing error */}
          {processingState?.status === 'failed' && processingState.error && (
            <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-sm text-red-700">
                <span className="font-medium">Processing error:</span> {processingState.error}
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* AI Summary Card */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Summary</CardTitle>
            {!isEditing && (
              <Button variant="outline" size="sm" onClick={handleStartEdit}>
                Edit Summary
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {isEditing ? (
            <div className="space-y-3">
              <Textarea
                value={editedSummary}
                onChange={(e) => setEditedSummary(e.target.value)}
                rows={6}
                placeholder="Enter your summary..."
                className="resize-y"
              />
              <div className="flex items-center justify-between">
                <span className="text-xs text-gray-400">
                  {editedSummary.length} / 10,000 characters
                </span>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={handleCancelEdit} disabled={isSavingSummary}>
                    Cancel
                  </Button>
                  <Button size="sm" onClick={handleSaveSummary} isLoading={isSavingSummary} disabled={isSavingSummary}>
                    Save Summary
                  </Button>
                </div>
              </div>
            </div>
          ) : effectiveSummary ? (
            <div className="space-y-2">
              {hasClientEdit && document.summaryEditedAt && (
                <p className="text-xs text-gray-400">
                  Edited on {formatDate(document.summaryEditedAt)}
                </p>
              )}
              <div className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
                {effectiveSummary}
              </div>
            </div>
          ) : (
            <div className="text-center py-8">
              <p className="text-sm text-gray-500">
                Summary will be generated when document content is available.
              </p>
              <Button variant="outline" size="sm" className="mt-3" onClick={handleStartEdit}>
                Add Summary Manually
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Document Content Card */}
      <Card>
        <CardHeader>
          <CardTitle>Document Content</CardTitle>
        </CardHeader>
        <CardContent>
          {isBase64Content ? (
            <div className="text-center py-8">
              <p className="text-sm text-gray-500">
                Binary file uploaded. Download the original to view.
              </p>
            </div>
          ) : document.extractedText ? (
            <div className="space-y-2">
              <div className="max-h-[500px] overflow-y-auto border border-gray-200 rounded-lg p-4 bg-gray-50">
                <pre className="text-sm text-gray-700 whitespace-pre-wrap font-mono leading-relaxed">
                  {document.extractedText}
                </pre>
              </div>
              <p className="text-xs text-gray-400 text-right">
                {document.extractedText.length.toLocaleString()} characters
              </p>
            </div>
          ) : (
            <div className="text-center py-8">
              <p className="text-sm text-gray-500">No extracted text available for this document.</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
    </PageWrapper>
  );
}
