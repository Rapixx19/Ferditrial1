'use client';

import { useState, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useKnowledge } from '@/lib/hooks/use-knowledge';
import { useRealtime, useDocumentEvents, DocumentEventData } from '@/lib/hooks/use-realtime';
import { toast } from '@/lib/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Modal, ModalFooter } from '@/components/ui/modal';
import { DataTable, Column } from '@/components/data-table/data-table';
import { PageWrapper } from '@/components/layout';

// =============================================================================
// TYPES
// =============================================================================

interface DocumentRow {
  id: string;
  name: string;
  summary: string;
  status: 'ready' | 'pending' | 'processing' | 'failed';
  chunkCount: number;
  hasEmbeddings: boolean;
  fileSize: string;
  mimeType: string;
  createdAt: string;
}

// Processing state for documents being processed in real-time
interface ProcessingState {
  status: 'processing' | 'completed' | 'failed';
  progress?: number;
  error?: string;
}

// Processing indicator with progress
function ProcessingIndicator({ progress }: { progress?: number }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="relative flex h-2 w-2">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75" />
        <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500" />
      </span>
      <span className="text-xs font-medium text-blue-600">
        {progress !== undefined ? `${progress}%` : 'Processing...'}
      </span>
    </span>
  );
}

// =============================================================================
// HELPERS
// =============================================================================

function formatFileSize(bytes: number | null | undefined): string {
  if (!bytes) return '--';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '--';
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function getMimeFromType(type: string | null): string {
  switch (type) {
    case 'pdf': return 'application/pdf';
    case 'text': return 'text/plain';
    case 'document': return 'application/msword';
    default: return 'application/octet-stream';
  }
}

function getStatusFromDoc(doc: { embedding: unknown; active: boolean }): 'ready' | 'pending' | 'processing' {
  if (doc.embedding) return 'ready';
  return 'pending';
}

function getStatusBadgeVariant(status: string): 'success' | 'warning' | 'info' | 'default' | 'danger' {
  switch (status) {
    case 'ready': return 'success';
    case 'processing': return 'info';
    case 'pending': return 'warning';
    case 'failed': return 'danger';
    default: return 'default';
  }
}

// =============================================================================
// MAIN PAGE COMPONENT
// =============================================================================

export default function BrainPage() {
  const router = useRouter();
  const {
    documents,
    stats,
    isLoading,
    isGeneratingEmbeddings,
    isSearching,
    uploadProgress,
    searchResults,
    uploadDocument,
    deleteDocument,
    generateEmbeddings,
    semanticSearch,
    clearSearchResults,
    refresh,
  } = useKnowledge();

  // Upload modal state
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Search state
  const [searchQuery, setSearchQuery] = useState('');

  // Delete confirmation
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  // Realtime connection status
  const { isConnected } = useRealtime();

  // Track document processing states from realtime events
  const [processingStates, setProcessingStates] = useState<Map<string, ProcessingState>>(new Map());

  // Track recently completed documents for visual feedback
  const [recentlyCompleted, setRecentlyCompleted] = useState<Set<string>>(new Set());

  // Handle document processing events
  const handleDocumentProcessing = useCallback((data: DocumentEventData) => {
    setProcessingStates((prev) => {
      const next = new Map(prev);
      next.set(data.documentId, {
        status: 'processing',
        progress: data.progress,
      });
      return next;
    });
    toast.info(
      'Processing document',
      `"${data.documentTitle}" is being processed${data.progress ? ` (${data.progress}%)` : ''}...`
    );
  }, []);

  const handleDocumentCompleted = useCallback((data: DocumentEventData) => {
    setProcessingStates((prev) => {
      const next = new Map(prev);
      next.delete(data.documentId);
      return next;
    });
    // Mark as recently completed for visual feedback
    setRecentlyCompleted((prev) => new Set(prev).add(data.documentId));
    setTimeout(() => {
      setRecentlyCompleted((prev) => {
        const next = new Set(prev);
        next.delete(data.documentId);
        return next;
      });
    }, 5000);
    toast.success(
      'Document ready',
      `"${data.documentTitle}" has been processed and is now searchable.`
    );
    // Refresh to get updated document data
    refresh();
  }, [refresh]);

  const handleDocumentFailed = useCallback((data: DocumentEventData) => {
    setProcessingStates((prev) => {
      const next = new Map(prev);
      next.set(data.documentId, {
        status: 'failed',
        error: data.error,
      });
      return next;
    });
    toast.error(
      'Processing failed',
      `Failed to process "${data.documentTitle}": ${data.error || 'Unknown error'}`
    );
    // Clear the failed state after showing it
    setTimeout(() => {
      setProcessingStates((prev) => {
        const next = new Map(prev);
        next.delete(data.documentId);
        return next;
      });
    }, 10000);
  }, []);

  // Subscribe to document events
  useDocumentEvents({
    onProcessing: handleDocumentProcessing,
    onCompleted: handleDocumentCompleted,
    onFailed: handleDocumentFailed,
  }, [handleDocumentProcessing, handleDocumentCompleted, handleDocumentFailed]);

  // ---------------------------------------------------------------------------
  // Derived data: map hook documents to table rows
  // ---------------------------------------------------------------------------

  const rows: DocumentRow[] = documents.map((doc) => {
    const effectiveSummary = doc.clientEditedSummary || doc.aiSummary || '';
    const processingState = processingStates.get(doc.id);

    // Determine status based on realtime state or document state
    let status: DocumentRow['status'];
    if (processingState?.status === 'processing') {
      status = 'processing';
    } else if (processingState?.status === 'failed') {
      status = 'failed';
    } else {
      status = getStatusFromDoc(doc);
    }

    return {
      id: doc.id,
      name: doc.title,
      summary: effectiveSummary,
      status,
      chunkCount: doc.embedding ? 1 : 0,
      hasEmbeddings: !!doc.embedding,
      fileSize: formatFileSize(null), // actual file size not stored in hook data
      mimeType: getMimeFromType(doc.type),
      createdAt: doc.uploadedAt,
    };
  });

  // Count of documents being processed
  const processingCount = Array.from(processingStates.values()).filter(
    (s) => s.status === 'processing'
  ).length;

  // ---------------------------------------------------------------------------
  // Stats
  // ---------------------------------------------------------------------------

  const totalDocs = stats?.total ?? 0;
  const searchReadyPercent = stats?.searchReadyPercent ?? 0;
  const withEmbeddings = stats?.withEmbeddings ?? 0;
  const pending = stats?.withoutEmbeddings ?? 0;

  // ---------------------------------------------------------------------------
  // Handlers
  // ---------------------------------------------------------------------------

  const handleUpload = async () => {
    if (!uploadFile) {
      toast.error('No file selected', 'Please choose a file to upload.');
      return;
    }

    setIsUploading(true);
    try {
      const title = uploadFile.name.replace(/\.[^/.]+$/, '');
      await uploadDocument(uploadFile, title);
      toast.success('Upload complete', `"${uploadFile.name}" has been uploaded successfully.`);
      setShowUploadModal(false);
      setUploadFile(null);
    } catch (err) {
      toast.error('Upload failed', err instanceof Error ? err.message : 'An error occurred during upload.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleGenerateAll = async () => {
    try {
      const result = await generateEmbeddings();
      toast.success(
        'Embeddings generated',
        `Processed ${result.processed} document${result.processed !== 1 ? 's' : ''}${result.failed > 0 ? `, ${result.failed} failed` : ''}.`,
      );
    } catch (err) {
      toast.error('Generation failed', err instanceof Error ? err.message : 'Failed to generate embeddings.');
    }
  };

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    try {
      await semanticSearch(searchQuery.trim());
    } catch (err) {
      toast.error('Search failed', err instanceof Error ? err.message : 'Semantic search encountered an error.');
    }
  };

  const handleDelete = async () => {
    if (!deleteTargetId) return;
    try {
      await deleteDocument(deleteTargetId);
      toast.success('Document deleted', 'The document has been removed from your knowledge base.');
    } catch (err) {
      toast.error('Delete failed', err instanceof Error ? err.message : 'Could not delete the document.');
    } finally {
      setDeleteTargetId(null);
    }
  };

  const handleGenerateSingle = async (_docId: string) => {
    try {
      await generateEmbeddings();
      toast.success('Embeddings generated', 'Embeddings have been generated for the document.');
    } catch (err) {
      toast.error('Generation failed', err instanceof Error ? err.message : 'Failed to generate embeddings.');
    }
  };

  // Drag and drop handlers
  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      setUploadFile(files[0]);
    }
  }, []);

  const handleFileInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      setUploadFile(files[0]);
    }
    e.target.value = '';
  }, []);

  // ---------------------------------------------------------------------------
  // DataTable columns
  // ---------------------------------------------------------------------------

  const columns: Column<DocumentRow>[] = [
    {
      key: 'status_indicator',
      header: '',
      cell: (row) => {
        const processingState = processingStates.get(row.id);
        const wasCompleted = recentlyCompleted.has(row.id);

        if (processingState?.status === 'processing') {
          return <ProcessingIndicator progress={processingState.progress} />;
        }
        if (processingState?.status === 'failed') {
          return (
            <span className="relative flex h-2 w-2" title={processingState.error || 'Processing failed'}>
              <span className="inline-flex h-full w-full rounded-full bg-red-500" />
            </span>
          );
        }
        if (wasCompleted) {
          return (
            <span className="relative flex h-2 w-2">
              <span className="animate-pulse inline-flex h-full w-full rounded-full bg-green-400" />
            </span>
          );
        }
        return null;
      },
    },
    {
      key: 'name',
      header: 'Name',
      cell: (row) => {
        const processingState = processingStates.get(row.id);
        const wasCompleted = recentlyCompleted.has(row.id);
        const isProcessing = processingState?.status === 'processing';
        const isFailed = processingState?.status === 'failed';

        return (
          <div className="flex items-center gap-3">
            <div className={`w-8 h-8 rounded flex items-center justify-center flex-shrink-0 ${
              isProcessing ? 'bg-blue-100' : isFailed ? 'bg-red-100' : wasCompleted ? 'bg-green-100' : 'bg-gray-100'
            }`}>
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={`w-4 h-4 ${
                isProcessing ? 'text-blue-500 animate-pulse' : isFailed ? 'text-red-500' : wasCompleted ? 'text-green-500' : 'text-gray-500'
              }`}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
              </svg>
            </div>
            <button
              className={`font-medium truncate hover:text-primary hover:underline text-left ${
                isProcessing ? 'text-blue-700' : isFailed ? 'text-red-700' : wasCompleted ? 'text-green-700' : 'text-gray-900'
              }`}
              onClick={(e) => {
                e.stopPropagation();
                router.push(`/brain/${row.id}`);
              }}
            >
              {row.name}
            </button>
          </div>
        );
      },
    },
    {
      key: 'summary',
      header: 'Summary',
      cell: (row) => (
        <span className="text-sm text-gray-500 truncate block max-w-[200px]">
          {row.summary ? (row.summary.length > 60 ? row.summary.substring(0, 60) + '...' : row.summary) : '--'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      cell: (row) => {
        const processingState = processingStates.get(row.id);
        const isProcessing = row.status === 'processing' || processingState?.status === 'processing';

        if (isProcessing) {
          return (
            <Badge variant="info" size="sm" className="animate-pulse">
              {processingState?.progress !== undefined ? `Processing ${processingState.progress}%` : 'Processing'}
            </Badge>
          );
        }

        if (row.status === 'failed' || processingState?.status === 'failed') {
          return (
            <Badge variant="danger" size="sm" title={processingState?.error}>
              Failed
            </Badge>
          );
        }

        return (
          <Badge variant={getStatusBadgeVariant(row.status)} size="sm">
            {row.status === 'ready' ? 'Ready' : 'Pending'}
          </Badge>
        );
      },
    },
    {
      key: 'chunkCount',
      header: 'Chunks',
      cell: (row) => (
        <span className="text-sm text-gray-600">{row.chunkCount}</span>
      ),
      align: 'center',
    },
    {
      key: 'fileSize',
      header: 'Size',
      cell: (row) => (
        <span className="text-sm text-gray-600">{row.fileSize}</span>
      ),
    },
    {
      key: 'createdAt',
      header: 'Date',
      cell: (row) => (
        <span className="text-sm text-gray-500">{formatDate(row.createdAt)}</span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      cell: (row) => (
        <div className="flex items-center justify-end gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              router.push(`/brain/${row.id}`);
            }}
            title="View document"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
              <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </Button>
          {!row.hasEmbeddings && (
            <Button
              variant="ghost"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                handleGenerateSingle(row.id);
              }}
              title="Generate embeddings"
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
              </svg>
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            className="text-red-600 hover:bg-red-50"
            onClick={(e) => {
              e.stopPropagation();
              setDeleteTargetId(row.id);
            }}
            title="Delete document"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
              <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
            </svg>
          </Button>
        </div>
      ),
    },
  ];

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  return (
    <PageWrapper>
    <div className="space-y-6 p-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2 bg-gradient-to-br from-primary/20 to-primary/10 dark:from-primary/30 dark:to-primary/20 rounded-xl">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6 text-primary">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
              </svg>
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Knowledge Brain</h1>
              <p className="text-gray-500 dark:text-gray-400 mt-0.5">
                Train your AI assistant with documents and knowledge
              </p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {isConnected && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-800">
              <span className="relative flex h-1.5 w-1.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-green-500" />
              </span>
              <span className="text-xs font-medium text-green-700 dark:text-green-400">Live Updates</span>
            </span>
          )}
          {processingCount > 0 && (
            <div className="flex items-center gap-2 px-3 py-1.5 bg-blue-50 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-800 rounded-lg">
              <ProcessingIndicator />
              <span className="text-sm font-medium text-blue-700 dark:text-blue-400">
                {processingCount} processing
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Getting Started Tips - show when no documents */}
      {!isLoading && totalDocs === 0 && (
        <div className="bg-gradient-to-r from-primary/5 to-primary/10 dark:from-primary/10 dark:to-primary/20 rounded-xl p-6 border border-primary/20">
          <div className="flex items-start gap-4">
            <div className="p-3 bg-primary/10 dark:bg-primary/20 rounded-lg">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6 text-primary">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 18v-5.25m0 0a6.01 6.01 0 001.5-.189m-1.5.189a6.01 6.01 0 01-1.5-.189m3.75 7.478a12.06 12.06 0 01-4.5 0m3.75 2.383a14.406 14.406 0 01-3 0M14.25 18v-.192c0-.983.658-1.823 1.508-2.316a7.5 7.5 0 10-7.517 0c.85.493 1.509 1.333 1.509 2.316V18" />
              </svg>
            </div>
            <div className="flex-1">
              <h3 className="font-semibold text-gray-900 dark:text-white mb-1">Get Started with Your Knowledge Base</h3>
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                Upload documents to train your AI assistant. It will learn from your content and provide accurate, contextual responses to your customers.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                  <span className="flex items-center justify-center w-5 h-5 rounded-full bg-primary text-white text-xs font-bold">1</span>
                  Upload documents (PDF, DOCX, TXT)
                </div>
                <div className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                  <span className="flex items-center justify-center w-5 h-5 rounded-full bg-primary text-white text-xs font-bold">2</span>
                  Generate embeddings
                </div>
                <div className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                  <span className="flex items-center justify-center w-5 h-5 rounded-full bg-primary text-white text-xs font-bold">3</span>
                  AI learns automatically
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Total Documents</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white mt-1">{totalDocs}</p>
              </div>
              <div className="p-2 bg-gray-100 dark:bg-gray-700 rounded-lg">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 text-gray-600 dark:text-gray-400">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
                </svg>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Search Ready</p>
                <p className="text-2xl font-bold text-primary mt-1">{searchReadyPercent}%</p>
              </div>
              <div className="p-2 bg-primary/10 dark:bg-primary/20 rounded-lg">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 text-primary">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
                </svg>
              </div>
            </div>
            <div className="mt-2 w-full h-1.5 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
              <div className="h-full bg-primary rounded-full transition-all duration-500" style={{ width: `${searchReadyPercent}%` }} />
            </div>
          </CardContent>
        </Card>
        <Card className="bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-500 dark:text-gray-400">With Embeddings</p>
                <p className="text-2xl font-bold text-green-600 dark:text-green-400 mt-1">{withEmbeddings}</p>
              </div>
              <div className="p-2 bg-green-100 dark:bg-green-900/30 rounded-lg">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 text-green-600 dark:text-green-400">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Pending</p>
                <p className="text-2xl font-bold text-yellow-600 dark:text-yellow-400 mt-1">{pending}</p>
              </div>
              <div className="p-2 bg-yellow-100 dark:bg-yellow-900/30 rounded-lg">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 text-yellow-600 dark:text-yellow-400">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Action Bar */}
      <div className="flex items-center gap-3">
        <Button onClick={() => setShowUploadModal(true)}>
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4 mr-2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
          </svg>
          Upload Document
        </Button>
        <Button
          variant="outline"
          onClick={handleGenerateAll}
          isLoading={isGeneratingEmbeddings}
          disabled={isGeneratingEmbeddings || pending === 0}
        >
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4 mr-2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
          </svg>
          Generate All Embeddings
        </Button>
      </div>

      {/* Semantic Search Test Card */}
      <Card className="bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 text-blue-600 dark:text-blue-400">
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
              </svg>
            </div>
            <div>
              <CardTitle className="text-gray-900 dark:text-white">Test Your Knowledge Base</CardTitle>
              <CardDescription className="text-gray-500 dark:text-gray-400">
                Try a semantic search to see how your AI will answer customer questions
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex gap-3">
            <div className="flex-1 relative">
              <Input
                placeholder="Ask a question like your customers would..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSearch();
                }}
                className="pr-10 dark:bg-gray-700 dark:border-gray-600 dark:text-white dark:placeholder-gray-400"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>
            <Button
              onClick={handleSearch}
              disabled={!searchQuery.trim() || isSearching}
              isLoading={isSearching}
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4 mr-2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
              </svg>
              Search
            </Button>
          </div>

          {/* Example queries */}
          {!searchResults.length && !searchQuery && withEmbeddings > 0 && (
            <div className="mt-4 p-3 bg-gray-50 dark:bg-gray-700/50 rounded-lg">
              <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-2">Try asking:</p>
              <div className="flex flex-wrap gap-2">
                {['What are your business hours?', 'How do I book an appointment?', 'What services do you offer?'].map((q) => (
                  <button
                    key={q}
                    onClick={() => setSearchQuery(q)}
                    className="text-xs px-2.5 py-1 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-full text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Search Results */}
          {searchResults.length > 0 && (
            <div className="mt-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  {searchResults.length} result{searchResults.length !== 1 ? 's' : ''} found
                </p>
                <button
                  onClick={() => {
                    clearSearchResults();
                    setSearchQuery('');
                  }}
                  className="text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 underline"
                >
                  Clear
                </button>
              </div>
              {searchResults.map((result, idx) => (
                <div
                  key={`${result.document.id}-${idx}`}
                  className="border border-gray-200 dark:border-gray-600 rounded-lg p-4 bg-gray-50 dark:bg-gray-700/50 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors cursor-pointer"
                  onClick={() => router.push(`/brain/${result.document.id}`)}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-gray-900 dark:text-white">{result.document.title}</span>
                    <Badge variant={result.score >= 0.7 ? 'success' : 'default'} size="sm">
                      {Math.round(result.score * 100)}% match
                    </Badge>
                  </div>
                  {result.document.extractedText && (
                    <p className="text-sm text-gray-600 dark:text-gray-400 mt-2 line-clamp-2">
                      {result.document.extractedText.substring(0, 200)}
                      {result.document.extractedText.length > 200 ? '...' : ''}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Documents DataTable */}
      <Card className="bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-gray-100 dark:bg-gray-700 rounded-lg">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 text-gray-600 dark:text-gray-400">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12.75V12A2.25 2.25 0 014.5 9.75h15A2.25 2.25 0 0121.75 12v.75m-8.69-6.44l-2.12-2.12a1.5 1.5 0 00-1.061-.44H4.5A2.25 2.25 0 002.25 6v12a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9a2.25 2.25 0 00-2.25-2.25h-5.379a1.5 1.5 0 01-1.06-.44z" />
                </svg>
              </div>
              <div>
                <CardTitle className="text-gray-900 dark:text-white">Documents</CardTitle>
                <CardDescription className="text-gray-500 dark:text-gray-400">
                  Your uploaded knowledge documents
                </CardDescription>
              </div>
            </div>
            {totalDocs > 0 && (
              <div className="text-sm text-gray-500 dark:text-gray-400">
                {withEmbeddings} of {totalDocs} ready
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <DataTable
            data={rows}
            columns={columns}
            keyExtractor={(row) => row.id}
            isLoading={isLoading}
            emptyMessage="No documents uploaded yet. Click 'Upload Document' to get started."
          />
        </CardContent>
      </Card>

      {/* Upload Modal */}
      <Modal
        isOpen={showUploadModal}
        onClose={() => {
          if (!isUploading) {
            setShowUploadModal(false);
            setUploadFile(null);
          }
        }}
        title="Upload Document"
        description="Upload a file to add to your knowledge base. Supported formats: PDF, DOCX, TXT, MD."
      >
        <div className="space-y-4">
          {/* Drag & Drop Area */}
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => !isUploading && fileInputRef.current?.click()}
            className={`
              border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors
              ${isDragOver
                ? 'border-primary bg-primary/5'
                : uploadFile
                  ? 'border-green-400 bg-green-50'
                  : 'border-gray-300 hover:border-gray-400'
              }
              ${isUploading ? 'pointer-events-none opacity-60' : ''}
            `}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.doc,.docx,.txt,.md"
              onChange={handleFileInputChange}
              className="hidden"
              disabled={isUploading}
            />
            <div className="flex flex-col items-center gap-2">
              <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6 text-gray-400">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
                </svg>
              </div>
              {uploadFile ? (
                <div>
                  <p className="font-medium text-gray-900">{uploadFile.name}</p>
                  <p className="text-sm text-gray-500">
                    {(uploadFile.size / (1024 * 1024)).toFixed(2)} MB
                  </p>
                </div>
              ) : (
                <div>
                  <p className="font-medium text-gray-700">
                    Drop your file here, or click to browse
                  </p>
                  <p className="text-sm text-gray-500 mt-1">
                    PDF, DOCX, TXT, MD up to 10MB
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Upload Progress Bar */}
          {isUploading && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-600">Uploading...</span>
                <span className="font-medium text-gray-900">{uploadProgress}%</span>
              </div>
              <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary transition-all duration-300 rounded-full"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          <ModalFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowUploadModal(false);
                setUploadFile(null);
              }}
              disabled={isUploading}
            >
              Cancel
            </Button>
            <Button
              onClick={handleUpload}
              isLoading={isUploading}
              disabled={!uploadFile || isUploading}
            >
              Upload
            </Button>
          </ModalFooter>
        </div>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={!!deleteTargetId}
        onClose={() => setDeleteTargetId(null)}
        title="Delete Document"
        description="Are you sure you want to delete this document? This action cannot be undone and any associated embeddings will be removed."
      >
        <div className="space-y-4">
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <p className="text-sm text-red-700">
              This will permanently delete the document and remove it from your AI knowledge base.
            </p>
          </div>
          <ModalFooter>
            <Button variant="outline" onClick={() => setDeleteTargetId(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleDelete}>
              Delete Document
            </Button>
          </ModalFooter>
        </div>
      </Modal>
    </div>
    </PageWrapper>
  );
}
