'use client';

import { useState, type ReactNode } from 'react';
import { Card, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  useIndustryBrainTenantDocuments,
  TenantWithDocuments,
  TenantInfo,
} from '@/lib/hooks/use-industry-brains';
import { formatDate } from '@/lib/utils';

interface TenantDocumentsTabProps {
  brainId: string;
}

export function TenantDocumentsTab({ brainId }: TenantDocumentsTabProps) {
  const {
    data,
    allTenants,
    isLoading,
    error,
    includeEmpty,
    setIncludeEmpty,
    refetch,
    fetchAllTenants,
    uploadForTenant,
    deleteDocument,
  } = useIndustryBrainTenantDocuments(brainId);

  const [searchQuery, setSearchQuery] = useState('');
  const [expandedTenants, setExpandedTenants] = useState<Set<string>>(new Set());
  const [showUploadModal, setShowUploadModal] = useState(false);

  const handleOpenUploadModal = () => {
    fetchAllTenants();
    setShowUploadModal(true);
  };

  const toggleTenant = (tenantId: string) => {
    setExpandedTenants((prev) => {
      const next = new Set(prev);
      if (next.has(tenantId)) {
        next.delete(tenantId);
      } else {
        next.add(tenantId);
      }
      return next;
    });
  };

  const handleDeleteDocument = async (docId: string) => {
    if (confirm('Are you sure you want to delete this document?')) {
      await deleteDocument(docId);
    }
  };

  // Filter tenants based on search
  const filteredTenants = data?.tenants.filter(
    (t) =>
      t.tenant.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.tenant.subdomain.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const getStatusBadge = (status: string) => {
    const config: Record<
      string,
      { variant: 'success' | 'warning' | 'danger' | 'info'; label: string }
    > = {
      pending: { variant: 'info', label: 'Pending' },
      processing: { variant: 'warning', label: 'Processing' },
      completed: { variant: 'success', label: 'Completed' },
      failed: { variant: 'danger', label: 'Failed' },
    };
    const c = config[status] || { variant: 'default' as const, label: status };
    return <Badge variant={c.variant}>{c.label}</Badge>;
  };

  if (isLoading) {
    return (
      <Card>
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
        </div>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
          {error}
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header with stats */}
      <Card>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Tenant Documents</CardTitle>
            <CardDescription>
              {data?.tenantsWithDocuments} of {data?.totalTenants} tenants have documents
            </CardDescription>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={refetch}>
              Refresh
            </Button>
            <Button size="sm" onClick={handleOpenUploadModal}>
              Upload for Tenant
            </Button>
          </div>
        </div>
      </Card>

      {/* Filters */}
      <div className="flex items-center gap-4">
        <input
          type="text"
          placeholder="Search tenants..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="flex-1 max-w-xs px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm"
        />
        <label className="flex items-center gap-2 text-sm text-gray-600">
          <input
            type="checkbox"
            checked={includeEmpty}
            onChange={(e) => setIncludeEmpty(e.target.checked)}
            className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
          />
          Show all tenants
        </label>
      </div>

      {/* Tenant Accordions */}
      <div className="space-y-3">
        {filteredTenants?.length === 0 ? (
          <Card className="text-center py-8">
            <p className="text-gray-500">No tenants found</p>
            {!includeEmpty && (
              <p className="text-sm text-gray-400 mt-1">
                Try enabling "Show all tenants" to see tenants without documents
              </p>
            )}
          </Card>
        ) : (
          filteredTenants?.map((tenantData) => (
            <TenantAccordion
              key={tenantData.tenant.id}
              tenantData={tenantData}
              isExpanded={expandedTenants.has(tenantData.tenant.id)}
              onToggle={() => toggleTenant(tenantData.tenant.id)}
              onDeleteDocument={handleDeleteDocument}
              getStatusBadge={getStatusBadge}
            />
          ))
        )}
      </div>

      {/* Upload Modal */}
      {showUploadModal && (
        <UploadForTenantModal
          tenants={allTenants}
          onClose={() => setShowUploadModal(false)}
          onUpload={uploadForTenant}
        />
      )}
    </div>
  );
}

interface TenantAccordionProps {
  tenantData: TenantWithDocuments;
  isExpanded: boolean;
  onToggle: () => void;
  onDeleteDocument: (docId: string) => void;
  getStatusBadge: (status: string) => ReactNode;
}

function TenantAccordion({
  tenantData,
  isExpanded,
  onToggle,
  onDeleteDocument,
  getStatusBadge,
}: TenantAccordionProps) {
  const { tenant, documents, totalChunks } = tenantData;

  return (
    <div className="border border-gray-200 rounded-lg bg-white overflow-hidden">
      {/* Accordion Header */}
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-gray-50 transition-colors"
      >
        <div className="flex items-center gap-3">
          <span className="text-gray-400">{isExpanded ? '▼' : '▶'}</span>
          <div className="text-left">
            <span className="font-medium text-gray-900">{tenant.name}</span>
            <span className="text-gray-500 ml-2">({tenant.subdomain})</span>
          </div>
          <Badge variant={tenant.active ? 'success' : 'default'}>
            {tenant.active ? 'Active' : 'Inactive'}
          </Badge>
        </div>
        <div className="flex items-center gap-4 text-sm text-gray-500">
          <span>
            {documents.length} doc{documents.length !== 1 ? 's' : ''}
          </span>
          <span>{totalChunks} chunks</span>
        </div>
      </button>

      {/* Accordion Content */}
      {isExpanded && (
        <div className="border-t border-gray-100 px-4 py-3">
          {documents.length === 0 ? (
            <p className="text-gray-500 text-sm py-4 text-center">
              No documents uploaded for this tenant
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100">
                    <th className="text-left py-2 font-medium text-gray-500">Title</th>
                    <th className="text-left py-2 font-medium text-gray-500">Type</th>
                    <th className="text-left py-2 font-medium text-gray-500">Status</th>
                    <th className="text-left py-2 font-medium text-gray-500">Chunks</th>
                    <th className="text-left py-2 font-medium text-gray-500">Uploaded</th>
                    <th className="text-left py-2 font-medium text-gray-500">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {documents.map((doc) => (
                    <tr key={doc.id} className="border-b border-gray-50 hover:bg-gray-50">
                      <td className="py-2 text-gray-900">{doc.title}</td>
                      <td className="py-2 text-gray-600">{doc.type.toUpperCase()}</td>
                      <td className="py-2">{getStatusBadge(doc.status)}</td>
                      <td className="py-2 text-gray-600">{doc.chunkCount}</td>
                      <td className="py-2 text-gray-600">{formatDate(doc.uploadedAt)}</td>
                      <td className="py-2">
                        <button
                          onClick={() => onDeleteDocument(doc.id)}
                          className="text-red-600 hover:text-red-800 text-sm"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

interface UploadForTenantModalProps {
  tenants: TenantInfo[];
  onClose: () => void;
  onUpload: (tenantId: string, file: File) => Promise<boolean>;
}

function UploadForTenantModal({ tenants, onClose, onUpload }: UploadForTenantModalProps) {
  const [selectedTenantId, setSelectedTenantId] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTenantId || !selectedFile) return;

    setIsUploading(true);
    const success = await onUpload(selectedTenantId, selectedFile);
    setIsUploading(false);

    if (success) {
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative bg-white rounded-lg shadow-xl w-full max-w-md p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Upload Document for Tenant</h2>
        <form onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Target Tenant</label>
              <select
                value={selectedTenantId}
                onChange={(e) => setSelectedTenantId(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                required
              >
                <option value="">Select a tenant...</option>
                {tenants.map((tenant) => (
                  <option key={tenant.id} value={tenant.id}>
                    {tenant.name} ({tenant.subdomain})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Document</label>
              <input
                type="file"
                onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                accept=".pdf,.txt,.docx"
                className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
                required
              />
              <p className="text-xs text-gray-500 mt-1">Supported: PDF, TXT, DOCX</p>
            </div>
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
              disabled={isUploading || !selectedTenantId || !selectedFile}
              className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50"
            >
              {isUploading ? 'Uploading...' : 'Upload'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
