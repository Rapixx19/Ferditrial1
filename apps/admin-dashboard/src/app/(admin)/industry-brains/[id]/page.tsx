'use client';

import { useState, useRef } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Card, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  useIndustryBrainDetail,
  DocumentStatus,
  KnowledgeEntry,
} from '@/lib/hooks/use-industry-brains';
import { formatDate } from '@/lib/utils';
import { TenantDocumentsTab } from '@/components/industry-brains/tenant-documents-tab';

export default function IndustryBrainDetailPage() {
  const params = useParams();
  const brainId = params.id as string;

  const {
    brain,
    isLoading,
    error,
    updateSystemPrompt,
    updatePersonality,
    uploadDocument,
    deleteDocument,
    addKnowledgeEntry,
    testQuery,
    syncToTenants,
  } = useIndustryBrainDetail(brainId);

  const [activeTab, setActiveTab] = useState<
    'overview' | 'documents' | 'tenant-documents' | 'knowledge' | 'test'
  >('overview');
  const [isEditingPrompt, setIsEditingPrompt] = useState(false);
  const [isEditingPersonality, setIsEditingPersonality] = useState(false);
  const [editedPrompt, setEditedPrompt] = useState('');
  const [editedPersonality, setEditedPersonality] = useState('');
  const [testQuestion, setTestQuestion] = useState('');
  const [testResult, setTestResult] = useState<{ answer: string; sources: string[] } | null>(null);
  const [isTestingQuery, setIsTestingQuery] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [showAddKnowledge, setShowAddKnowledge] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const getDocumentStatusBadge = (status: DocumentStatus) => {
    const config: Record<
      DocumentStatus,
      { variant: 'success' | 'warning' | 'danger' | 'info'; label: string }
    > = {
      pending: { variant: 'info', label: 'Pending' },
      processing: { variant: 'warning', label: 'Processing' },
      completed: { variant: 'success', label: 'Completed' },
      failed: { variant: 'danger', label: 'Failed' },
    };
    return <Badge variant={config[status].variant}>{config[status].label}</Badge>;
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const handleSavePrompt = async () => {
    const success = await updateSystemPrompt(editedPrompt);
    if (success) {
      setIsEditingPrompt(false);
    }
  };

  const handleSavePersonality = async () => {
    try {
      const personality = JSON.parse(editedPersonality);
      const success = await updatePersonality(personality);
      if (success) {
        setIsEditingPersonality(false);
      }
    } catch {
      alert('Invalid JSON format');
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      await uploadDocument(file);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleDeleteDocument = async (docId: string) => {
    if (confirm('Are you sure you want to delete this document?')) {
      await deleteDocument(docId);
    }
  };

  const handleTestQuery = async () => {
    if (!testQuestion.trim()) return;
    setIsTestingQuery(true);
    const result = await testQuery(testQuestion);
    setTestResult(result);
    setIsTestingQuery(false);
  };

  const handleSync = async () => {
    if (confirm('This will sync this brain to all tenants in this industry. Continue?')) {
      setIsSyncing(true);
      await syncToTenants();
      setIsSyncing(false);
      alert('Sync completed successfully!');
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/3 mb-2" />
          <div className="h-4 bg-gray-200 rounded w-1/4" />
        </div>
        <Card className="animate-pulse">
          <div className="h-64 bg-gray-200 rounded" />
        </Card>
      </div>
    );
  }

  if (error || !brain) {
    return (
      <div className="space-y-6">
        <Link href="/industry-brains" className="text-indigo-600 hover:text-indigo-800 text-sm">
          &larr; Back to Industry Brains
        </Link>
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
          {error || 'Brain not found'}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <Link
            href="/industry-brains"
            className="text-indigo-600 hover:text-indigo-800 text-sm mb-2 block"
          >
            &larr; Back to Industry Brains
          </Link>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-gray-900">{brain.industryName}</h1>
            <Badge variant={brain.status === 'active' ? 'success' : 'default'}>
              {brain.status}
            </Badge>
          </div>
          <p className="text-gray-500">Industry ID: {brain.industryId}</p>
        </div>
        <button
          onClick={handleSync}
          disabled={isSyncing}
          className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50"
        >
          {isSyncing ? 'Syncing...' : 'Sync to All Tenants'}
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <div className="text-center">
            <p className="text-3xl font-bold text-gray-900">{brain.documentCount}</p>
            <p className="text-sm text-gray-500">Documents</p>
          </div>
        </Card>
        <Card>
          <div className="text-center">
            <p className="text-3xl font-bold text-gray-900">{brain.chunkCount.toLocaleString()}</p>
            <p className="text-sm text-gray-500">Chunks</p>
          </div>
        </Card>
        <Card>
          <div className="text-center">
            <p className="text-3xl font-bold text-gray-900">
              {brain.knowledgeEntries?.length || 0}
            </p>
            <p className="text-sm text-gray-500">Knowledge Entries</p>
          </div>
        </Card>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <nav className="flex gap-8">
          {(['overview', 'documents', 'tenant-documents', 'knowledge', 'test'] as const).map(
            (tab) => {
              const tabLabels: Record<string, string> = {
                overview: 'Overview',
                documents: 'Documents',
                'tenant-documents': 'Tenant Documents',
                knowledge: 'Knowledge',
                test: 'Test',
              };
              return (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`py-3 text-sm font-medium border-b-2 transition-colors ${
                    activeTab === tab
                      ? 'border-indigo-600 text-indigo-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700'
                  }`}
                >
                  {tabLabels[tab]}
                </button>
              );
            },
          )}
        </nav>
      </div>

      {/* Tab Content */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* System Prompt */}
          <Card>
            <div className="flex items-center justify-between mb-4">
              <CardTitle>System Prompt</CardTitle>
              {!isEditingPrompt && (
                <button
                  onClick={() => {
                    setEditedPrompt(brain.systemPrompt);
                    setIsEditingPrompt(true);
                  }}
                  className="text-sm text-indigo-600 hover:text-indigo-800"
                >
                  Edit
                </button>
              )}
            </div>
            {isEditingPrompt ? (
              <div className="space-y-4">
                <textarea
                  value={editedPrompt}
                  onChange={(e) => setEditedPrompt(e.target.value)}
                  rows={8}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 font-mono text-sm"
                />
                <div className="flex gap-2">
                  <button
                    onClick={handleSavePrompt}
                    className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700"
                  >
                    Save
                  </button>
                  <button
                    onClick={() => setIsEditingPrompt(false)}
                    className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <pre className="whitespace-pre-wrap text-sm text-gray-700 bg-gray-50 p-4 rounded-lg">
                {brain.systemPrompt}
              </pre>
            )}
          </Card>

          {/* Personality */}
          <Card>
            <div className="flex items-center justify-between mb-4">
              <div>
                <CardTitle>Personality Configuration</CardTitle>
                <CardDescription>JSON configuration for AI personality traits</CardDescription>
              </div>
              {!isEditingPersonality && (
                <button
                  onClick={() => {
                    setEditedPersonality(JSON.stringify(brain.personality, null, 2));
                    setIsEditingPersonality(true);
                  }}
                  className="text-sm text-indigo-600 hover:text-indigo-800"
                >
                  Edit
                </button>
              )}
            </div>
            {isEditingPersonality ? (
              <div className="space-y-4">
                <textarea
                  value={editedPersonality}
                  onChange={(e) => setEditedPersonality(e.target.value)}
                  rows={8}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 font-mono text-sm"
                  placeholder='{"tone": "warm", "formality": "professional"}'
                />
                <div className="flex gap-2">
                  <button
                    onClick={handleSavePersonality}
                    className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700"
                  >
                    Save
                  </button>
                  <button
                    onClick={() => setIsEditingPersonality(false)}
                    className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <pre className="whitespace-pre-wrap text-sm text-gray-700 bg-gray-50 p-4 rounded-lg font-mono">
                {JSON.stringify(brain.personality, null, 2)}
              </pre>
            )}
          </Card>
        </div>
      )}

      {activeTab === 'documents' && (
        <div className="space-y-6">
          {/* Upload Section */}
          <Card>
            <CardTitle>Upload Document</CardTitle>
            <CardDescription>
              Upload PDF, TXT, or DOCX files to add to the knowledge base
            </CardDescription>
            <div className="mt-4">
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileUpload}
                accept=".pdf,.txt,.docx"
                className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
              />
            </div>
          </Card>

          {/* Document List */}
          <Card padding="none">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50">
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">
                      Filename
                    </th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Type</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Size</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">
                      Status
                    </th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">
                      Chunks
                    </th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">
                      Uploaded
                    </th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {brain.documents?.map((doc) => (
                    <tr key={doc.id} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-3 px-4">
                        <span className="font-medium text-gray-900">{doc.filename}</span>
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-600">
                        {doc.fileType.split('/').pop()?.toUpperCase()}
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-600">
                        {formatFileSize(doc.fileSize)}
                      </td>
                      <td className="py-3 px-4">{getDocumentStatusBadge(doc.status)}</td>
                      <td className="py-3 px-4 text-sm text-gray-600">{doc.chunkCount}</td>
                      <td className="py-3 px-4 text-sm text-gray-600">
                        {formatDate(doc.uploadedAt)}
                      </td>
                      <td className="py-3 px-4">
                        <button
                          onClick={() => handleDeleteDocument(doc.id)}
                          className="text-sm text-red-600 hover:text-red-800"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                  {(!brain.documents || brain.documents.length === 0) && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-gray-500">
                        No documents uploaded yet
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {activeTab === 'tenant-documents' && <TenantDocumentsTab brainId={brainId} />}

      {activeTab === 'knowledge' && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Knowledge Entries</h2>
              <p className="text-sm text-gray-500">
                Manually added FAQs, terminology, and procedures
              </p>
            </div>
            <button
              onClick={() => setShowAddKnowledge(true)}
              className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700"
            >
              Add Entry
            </button>
          </div>

          <div className="space-y-4">
            {brain.knowledgeEntries?.map((entry) => (
              <Card key={entry.id}>
                <div className="flex items-start justify-between">
                  <Badge variant="info" className="mb-2">
                    {entry.type.toUpperCase()}
                  </Badge>
                  <span className="text-xs text-gray-500">{formatDate(entry.updatedAt)}</span>
                </div>
                {entry.type === 'faq' && (
                  <div className="space-y-2">
                    <p className="font-medium text-gray-900">Q: {entry.question}</p>
                    <p className="text-gray-600">A: {entry.answer}</p>
                  </div>
                )}
                {entry.type === 'terminology' && (
                  <div className="space-y-2">
                    <p className="font-medium text-gray-900">{entry.term}</p>
                    <p className="text-gray-600">{entry.definition}</p>
                  </div>
                )}
                {(entry.type === 'procedure' || entry.type === 'general') && (
                  <p className="text-gray-600">{entry.content}</p>
                )}
              </Card>
            ))}
            {(!brain.knowledgeEntries || brain.knowledgeEntries.length === 0) && (
              <Card className="text-center py-8">
                <p className="text-gray-500">No knowledge entries yet</p>
              </Card>
            )}
          </div>

          {/* Add Knowledge Modal */}
          {showAddKnowledge && (
            <AddKnowledgeModal
              onClose={() => setShowAddKnowledge(false)}
              onAdd={addKnowledgeEntry}
            />
          )}
        </div>
      )}

      {activeTab === 'test' && (
        <div className="space-y-6">
          <Card>
            <CardTitle>Test RAG Query</CardTitle>
            <CardDescription>
              Test how the AI responds to questions using this brain's knowledge
            </CardDescription>
            <div className="mt-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Test Question
                </label>
                <input
                  type="text"
                  value={testQuestion}
                  onChange={(e) => setTestQuestion(e.target.value)}
                  placeholder="Enter a question to test..."
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
              <button
                onClick={handleTestQuery}
                disabled={isTestingQuery || !testQuestion.trim()}
                className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50"
              >
                {isTestingQuery ? 'Testing...' : 'Test Query'}
              </button>
            </div>
          </Card>

          {testResult && (
            <Card>
              <CardTitle>Response</CardTitle>
              <div className="mt-4 space-y-4">
                <div>
                  <p className="text-sm font-medium text-gray-700 mb-1">Answer:</p>
                  <div className="bg-gray-50 p-4 rounded-lg">
                    <p className="text-gray-700">{testResult.answer}</p>
                  </div>
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-700 mb-1">Sources:</p>
                  <div className="flex flex-wrap gap-2">
                    {testResult.sources.map((source, index) => (
                      <Badge key={index} variant="default">
                        {source}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}

function AddKnowledgeModal({
  onClose,
  onAdd,
}: {
  onClose: () => void;
  onAdd: (
    entry: Omit<KnowledgeEntry, 'id' | 'brainId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<boolean>;
}) {
  const [type, setType] = useState<KnowledgeEntry['type']>('faq');
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [term, setTerm] = useState('');
  const [definition, setDefinition] = useState('');
  const [content, setContent] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    const entry: Omit<KnowledgeEntry, 'id' | 'brainId' | 'createdAt' | 'updatedAt'> = { type };

    if (type === 'faq') {
      entry.question = question;
      entry.answer = answer;
    } else if (type === 'terminology') {
      entry.term = term;
      entry.definition = definition;
    } else {
      entry.content = content;
    }

    const success = await onAdd(entry);
    setIsSubmitting(false);

    if (success) {
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative bg-white rounded-lg shadow-xl w-full max-w-lg p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Add Knowledge Entry</h2>
        <form onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as KnowledgeEntry['type'])}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              >
                <option value="faq">FAQ</option>
                <option value="terminology">Terminology</option>
                <option value="procedure">Procedure</option>
                <option value="general">General</option>
              </select>
            </div>

            {type === 'faq' && (
              <>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Question</label>
                  <input
                    type="text"
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Answer</label>
                  <textarea
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    required
                  />
                </div>
              </>
            )}

            {type === 'terminology' && (
              <>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Term</label>
                  <input
                    type="text"
                    value={term}
                    onChange={(e) => setTerm(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Definition</label>
                  <textarea
                    value={definition}
                    onChange={(e) => setDefinition(e.target.value)}
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    required
                  />
                </div>
              </>
            )}

            {(type === 'procedure' || type === 'general') && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Content</label>
                <textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  rows={5}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  required
                />
              </div>
            )}
          </div>

          <div className="flex justify-end gap-3 mt-6">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50"
            >
              {isSubmitting ? 'Adding...' : 'Add Entry'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
