'use client';

import { useState, useEffect } from 'react';
import { Card, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  useDeploymentStatus,
  useGeneratePreviewToken,
  useActivateTenant,
} from '@/lib/hooks/use-admin-onboarding';

interface LaunchTabProps {
  tenantId: string;
  onUpdated: () => void;
}

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  draft: { label: 'Draft', color: 'default' },
  qa_ready: { label: 'QA Ready', color: 'warning' },
  preview: { label: 'Preview', color: 'primary' },
  live: { label: 'Live', color: 'success' },
};

export function LaunchTab({ tenantId, onUpdated }: LaunchTabProps) {
  const deployment = useDeploymentStatus(tenantId);
  const previewToken = useGeneratePreviewToken();
  const activate = useActivateTenant();
  const [showConfirm, setShowConfirm] = useState(false);

  useEffect(() => {
    deployment.refetch();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Intentionally fetch only on mount
  }, []);

  const handleGeneratePreview = async () => {
    try {
      await previewToken.execute(tenantId);
      deployment.refetch();
      onUpdated();
    } catch {
      // Error handled by hook
    }
  };

  const handleActivate = async () => {
    try {
      await activate.execute(tenantId);
      setShowConfirm(false);
      deployment.refetch();
      onUpdated();
    } catch {
      // Error handled by hook
    }
  };

  const status = deployment.status;
  const checklist = status?.checklist;
  const statusInfo = STATUS_LABELS[status?.deploymentStatus || 'draft'] || STATUS_LABELS.draft;

  return (
    <div className="space-y-6">
      {/* Current Status */}
      <Card>
        <div className="flex items-center justify-between">
          <CardTitle>Deployment Status</CardTitle>
          {status && (
            <Badge variant={statusInfo.color as 'default' | 'primary' | 'success' | 'warning'}>
              {statusInfo.label}
            </Badge>
          )}
        </div>
        {deployment.isLoading ? (
          <div className="mt-4 flex justify-center py-4">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-indigo-600" />
          </div>
        ) : status ? (
          <div className="mt-4">
            <h4 className="text-sm font-medium text-gray-700 mb-3">Deployment Checklist</h4>
            <div className="space-y-2">
              {[
                { key: 'tenantCreated', label: 'Tenant created' },
                { key: 'ownerAssigned', label: 'Owner user assigned' },
                { key: 'settingsConfigured', label: 'Settings configured' },
                { key: 'aiProvisioned', label: 'AI assistant provisioned' },
                { key: 'phoneAssigned', label: 'Phone number assigned' },
                { key: 'knowledgeSeeded', label: 'Knowledge base seeded' },
                { key: 'qaCompleted', label: 'QA simulation completed' },
                { key: 'previewGenerated', label: 'Preview link generated' },
              ].map((item) => {
                const done = checklist?.[item.key as keyof typeof checklist];
                return (
                  <div key={item.key} className="flex items-center gap-3 text-sm">
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center text-xs ${
                        done
                          ? 'bg-green-100 text-green-700'
                          : 'bg-gray-100 text-gray-400'
                      }`}
                    >
                      {done ? '\u2713' : '\u2022'}
                    </span>
                    <span className={done ? 'text-gray-900' : 'text-gray-400'}>{item.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}
      </Card>

      {/* Preview */}
      <Card>
        <CardTitle>Preview Link</CardTitle>
        <p className="mt-2 text-sm text-gray-500">
          Generate a preview link to share with the business owner. The link expires after 72 hours.
        </p>
        <div className="mt-4 space-y-3">
          {previewToken.result && (
            <div className="bg-gray-50 p-3 rounded-lg">
              <p className="text-xs text-gray-500 mb-1">Preview URL:</p>
              <div className="flex items-center gap-2">
                <code className="text-xs bg-white px-2 py-1 rounded border flex-1 truncate">
                  {previewToken.result.previewUrl}
                </code>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => navigator.clipboard.writeText(previewToken.result!.previewUrl)}
                >
                  Copy
                </Button>
              </div>
              <p className="text-xs text-gray-400 mt-1">
                Expires: {new Date(previewToken.result.expiresAt).toLocaleString()}
              </p>
            </div>
          )}
          <Button
            variant="outline"
            onClick={handleGeneratePreview}
            disabled={previewToken.isLoading}
          >
            {previewToken.isLoading ? 'Generating...' : previewToken.result ? 'Regenerate Preview Link' : 'Generate Preview Link'}
          </Button>
          {previewToken.error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-lg text-sm">
              {previewToken.error}
            </div>
          )}
        </div>
      </Card>

      {/* Go Live */}
      <Card>
        <CardTitle>Go Live</CardTitle>
        <p className="mt-2 text-sm text-gray-500">
          Activate the tenant to make it live. The business owner will receive a welcome email.
        </p>
        <div className="mt-4">
          {status?.deploymentStatus === 'live' ? (
            <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg text-sm">
              This tenant is already live.
            </div>
          ) : showConfirm ? (
            <div className="bg-yellow-50 border border-yellow-200 p-4 rounded-lg">
              <p className="text-sm text-yellow-800 font-medium">
                Are you sure you want to activate this tenant?
              </p>
              <p className="text-xs text-yellow-700 mt-1">
                This will set the tenant to live, activate the owner account, and send a welcome email.
              </p>
              <div className="flex gap-2 mt-3">
                <Button variant="primary" onClick={handleActivate} disabled={activate.isLoading}>
                  {activate.isLoading ? 'Activating...' : 'Yes, Go Live'}
                </Button>
                <Button variant="outline" onClick={() => setShowConfirm(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <Button variant="primary" onClick={() => setShowConfirm(true)}>
              Go Live
            </Button>
          )}
          {activate.error && (
            <div className="mt-3 bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-lg text-sm">
              {activate.error}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
