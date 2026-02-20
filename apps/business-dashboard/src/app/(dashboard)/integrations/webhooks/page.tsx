'use client';

import { useState, useEffect } from 'react';
// DashboardLayout is provided by the route layout, do not import here
// import { DashboardLayout } from '@/components/layout';
import { PageWrapper } from '@/components/layout';
import { Button, Input, Modal, Badge, Switch } from '@/components/ui';
import { useWebhooks, WEBHOOK_EVENTS } from '@/lib/hooks';
import type { WebhookConfig, CreateWebhookInput } from '@/types';
import { toast } from '@/lib/hooks/use-toast';

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

function formatDate(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

// =============================================================================
// CREATE/EDIT WEBHOOK MODAL
// =============================================================================

interface WebhookModalProps {
  isOpen: boolean;
  onClose: () => void;
  webhook?: WebhookConfig | null;
  onSave: (data: CreateWebhookInput) => Promise<void>;
}

function WebhookModal({ isOpen, onClose, webhook, onSave }: WebhookModalProps) {
  const [url, setUrl] = useState('');
  const [selectedEvents, setSelectedEvents] = useState<string[]>([]);
  const [secret, setSecret] = useState('');
  const [retryCount, setRetryCount] = useState(3);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Reset form when modal opens
  useEffect(() => {
    if (isOpen) {
      if (webhook) {
        setUrl(webhook.url);
        setSelectedEvents(webhook.events);
        setSecret('');
        setRetryCount(webhook.retryCount);
      } else {
        setUrl('');
        setSelectedEvents([]);
        setSecret('');
        setRetryCount(3);
      }
    }
  }, [isOpen, webhook]);

  const handleEventToggle = (event: string) => {
    setSelectedEvents((prev) =>
      prev.includes(event) ? prev.filter((e) => e !== event) : [...prev, event]
    );
  };

  const handleSelectAll = () => {
    if (selectedEvents.length === WEBHOOK_EVENTS.length) {
      setSelectedEvents([]);
    } else {
      setSelectedEvents([...WEBHOOK_EVENTS]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!url.trim()) {
      toast.error('Validation Error', 'Please enter a webhook URL');
      return;
    }

    if (selectedEvents.length === 0) {
      toast.error('Validation Error', 'Please select at least one event');
      return;
    }

    // Validate URL format
    try {
      new URL(url);
    } catch {
      toast.error('Validation Error', 'Please enter a valid URL');
      return;
    }

    setIsSubmitting(true);
    try {
      await onSave({
        url: url.trim(),
        events: selectedEvents,
        secret: secret.trim() || undefined,
        retryCount,
        active: true,
      });
      onClose();
    } catch {
      // Error handled by hook
    } finally {
      setIsSubmitting(false);
    }
  };

  // Group events by category
  const eventCategories = {
    Appointments: WEBHOOK_EVENTS.filter((e) => e.startsWith('appointment.')),
    Calls: WEBHOOK_EVENTS.filter((e) => e.startsWith('call.')),
    Customers: WEBHOOK_EVENTS.filter((e) => e.startsWith('customer.')),
    Messages: WEBHOOK_EVENTS.filter((e) => e.startsWith('message.')),
    Leads: WEBHOOK_EVENTS.filter((e) => e.startsWith('lead.')),
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={webhook ? 'Edit Webhook' : 'Add Webhook'}
      className="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* URL */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Endpoint URL <span className="text-red-500">*</span>
          </label>
          <Input
            type="url"
            placeholder="https://your-server.com/webhook"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            required
          />
          <p className="text-xs text-gray-500 mt-1">
            We will send POST requests to this URL when events occur
          </p>
        </div>

        {/* Events */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="block text-sm font-medium text-gray-700">
              Events <span className="text-red-500">*</span>
            </label>
            <button
              type="button"
              onClick={handleSelectAll}
              className="text-sm text-primary hover:underline"
            >
              {selectedEvents.length === WEBHOOK_EVENTS.length ? 'Deselect All' : 'Select All'}
            </button>
          </div>
          <div className="border border-gray-200 rounded-lg p-4 max-h-64 overflow-y-auto space-y-4">
            {Object.entries(eventCategories).map(([category, events]) => (
              <div key={category}>
                <h4 className="text-sm font-medium text-gray-900 mb-2">{category}</h4>
                <div className="grid grid-cols-2 gap-2">
                  {events.map((event) => (
                    <label
                      key={event}
                      className="flex items-center gap-2 text-sm cursor-pointer hover:bg-gray-50 p-1 rounded"
                    >
                      <input
                        type="checkbox"
                        checked={selectedEvents.includes(event)}
                        onChange={() => handleEventToggle(event)}
                        className="rounded border-gray-300 text-primary focus:ring-primary"
                      />
                      <code className="text-xs bg-gray-100 px-1.5 py-0.5 rounded">{event}</code>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <p className="text-xs text-gray-500 mt-1">
            {selectedEvents.length} event{selectedEvents.length !== 1 ? 's' : ''} selected
          </p>
        </div>

        {/* Secret */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Secret {webhook?.hasSecret && <span className="text-gray-400">(leave blank to keep current)</span>}
          </label>
          <Input
            type="password"
            placeholder={webhook?.hasSecret ? '••••••••' : 'Optional signing secret'}
            value={secret}
            onChange={(e) => setSecret(e.target.value)}
          />
          <p className="text-xs text-gray-500 mt-1">
            Used to sign webhook payloads for verification. The signature will be included in the
            X-Webhook-Signature header.
          </p>
        </div>

        {/* Retry Count */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Retry Attempts</label>
          <select
            value={retryCount}
            onChange={(e) => setRetryCount(parseInt(e.target.value))}
            className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
          >
            <option value={0}>No retries</option>
            <option value={1}>1 retry</option>
            <option value={2}>2 retries</option>
            <option value={3}>3 retries</option>
            <option value={5}>5 retries</option>
          </select>
          <p className="text-xs text-gray-500 mt-1">
            Number of times to retry failed deliveries with exponential backoff
          </p>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-3 pt-2">
          <Button
            type="button"
            variant="outline"
            className="flex-1"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button type="submit" className="flex-1" disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : webhook ? 'Save Changes' : 'Create Webhook'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

// =============================================================================
// WEBHOOK ROW COMPONENT
// =============================================================================

interface WebhookRowProps {
  webhook: WebhookConfig;
  onEdit: (webhook: WebhookConfig) => void;
  onDelete: (webhookId: string) => void;
  onToggle: (webhookId: string) => void;
  onTest: (webhookId: string) => void;
  onRegenerateSecret: (webhookId: string) => Promise<string | null>;
}

function WebhookRow({
  webhook,
  onEdit,
  onDelete,
  onToggle,
  onTest,
  onRegenerateSecret,
}: WebhookRowProps) {
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [showSecretModal, setShowSecretModal] = useState(false);
  const [newSecret, setNewSecret] = useState<string | null>(null);

  const handleTest = async () => {
    setIsTesting(true);
    try {
      await onTest(webhook.id);
    } finally {
      setIsTesting(false);
    }
  };

  const handleRegenerateSecret = async () => {
    const secret = await onRegenerateSecret(webhook.id);
    if (secret !== null) {
      setNewSecret(secret);
      setShowSecretModal(true);
    }
  };

  return (
    <>
      <tr className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
        <td className="px-4 py-3">
          <div className="flex items-center gap-2">
            <div className="flex-1 min-w-0">
              <code className="text-sm font-mono text-gray-900 break-all">{webhook.url}</code>
            </div>
          </div>
        </td>
        <td className="px-4 py-3">
          <div className="flex flex-wrap gap-1 max-w-xs">
            {webhook.events.slice(0, 3).map((event) => (
              <code
                key={event}
                className="px-1.5 py-0.5 bg-gray-100 text-gray-700 text-xs rounded"
              >
                {event}
              </code>
            ))}
            {webhook.events.length > 3 && (
              <span className="px-1.5 py-0.5 bg-gray-100 text-gray-500 text-xs rounded">
                +{webhook.events.length - 3} more
              </span>
            )}
          </div>
        </td>
        <td className="px-4 py-3">
          <div className="flex items-center gap-2">
            <Switch checked={webhook.active} onChange={() => onToggle(webhook.id)} />
            <Badge variant={webhook.active ? 'success' : 'default'}>
              {webhook.active ? 'Active' : 'Inactive'}
            </Badge>
          </div>
        </td>
        <td className="px-4 py-3 text-sm text-gray-500">{formatDate(webhook.updatedAt)}</td>
        <td className="px-4 py-3">
          <div className="flex items-center gap-1">
            <Button
              size="sm"
              variant="ghost"
              onClick={handleTest}
              disabled={isTesting || !webhook.active}
              title={!webhook.active ? 'Enable webhook to test' : 'Send test event'}
            >
              {isTesting ? 'Testing...' : 'Test'}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => onEdit(webhook)}>
              Edit
            </Button>
            {webhook.hasSecret && (
              <Button
                size="sm"
                variant="ghost"
                onClick={handleRegenerateSecret}
                title="Regenerate signing secret"
              >
                Regenerate
              </Button>
            )}
            <Button
              size="sm"
              variant="ghost"
              className="text-red-600 hover:bg-red-50"
              onClick={() => setShowDeleteConfirm(true)}
            >
              Delete
            </Button>
          </div>
        </td>
      </tr>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        title="Delete Webhook?"
      >
        <p className="text-gray-600 mb-4">
          Are you sure you want to delete this webhook? This action cannot be undone and you will
          stop receiving events at this endpoint.
        </p>
        <code className="block bg-gray-100 p-2 rounded text-sm mb-4 break-all">{webhook.url}</code>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            className="flex-1"
            onClick={() => setShowDeleteConfirm(false)}
          >
            Cancel
          </Button>
          <Button
            variant="danger"
            className="flex-1"
            onClick={() => {
              onDelete(webhook.id);
              setShowDeleteConfirm(false);
            }}
          >
            Delete
          </Button>
        </div>
      </Modal>

      {/* New Secret Modal */}
      <Modal
        isOpen={showSecretModal}
        onClose={() => {
          setShowSecretModal(false);
          setNewSecret(null);
        }}
        title="New Webhook Secret"
      >
        <div className="space-y-4">
          <p className="text-gray-600">
            Your webhook signing secret has been regenerated. Copy it now - it won&apos;t be shown
            again.
          </p>
          <div className="bg-gray-100 p-3 rounded-lg">
            <code className="text-sm font-mono break-all">{newSecret}</code>
          </div>
          <p className="text-sm text-amber-600">
            <strong>Important:</strong> Update your server to use this new secret, or webhook
            signature verification will fail.
          </p>
          <Button
            className="w-full"
            onClick={() => {
              if (newSecret) {
                navigator.clipboard.writeText(newSecret);
                toast.success('Copied', 'Secret copied to clipboard');
              }
            }}
          >
            Copy to Clipboard
          </Button>
        </div>
      </Modal>
    </>
  );
}

// =============================================================================
// MAIN PAGE COMPONENT
// =============================================================================

export default function WebhooksPage() {
  const {
    webhooks,
    isLoading,
    availableEvents,
    createWebhook,
    updateWebhook,
    deleteWebhook,
    testWebhook,
    toggleWebhook,
    regenerateSecret,
  } = useWebhooks();

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingWebhook, setEditingWebhook] = useState<WebhookConfig | null>(null);

  const handleSave = async (data: CreateWebhookInput) => {
    if (editingWebhook) {
      await updateWebhook(editingWebhook.id, data);
    } else {
      await createWebhook(data);
    }
  };

  const handleRegenerateSecret = async (webhookId: string): Promise<string | null> => {
    return regenerateSecret(webhookId);
  };

  return (
    <PageWrapper>
      <div className="space-y-6">
        {/* Page header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Webhooks</h1>
            <p className="text-gray-500 mt-1">
              Configure webhook endpoints to receive event notifications
            </p>
          </div>
          <Button onClick={() => setShowCreateModal(true)}>Add Webhook</Button>
        </div>

        {/* Available events info */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <h3 className="font-medium text-blue-900 mb-2">Available Webhook Events</h3>
          <div className="flex flex-wrap gap-2">
            {availableEvents.map((event) => (
              <code
                key={event}
                className="px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded"
              >
                {event}
              </code>
            ))}
          </div>
        </div>

        {/* Webhooks list */}
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          {isLoading ? (
            <div className="p-8 text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto" />
              <p className="text-gray-500 mt-2">Loading webhooks...</p>
            </div>
          ) : webhooks.length === 0 ? (
            <div className="p-8 text-center">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
                className="w-12 h-12 text-gray-300 mx-auto mb-4"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M13.19 8.688a4.5 4.5 0 011.242 7.244l-4.5 4.5a4.5 4.5 0 01-6.364-6.364l1.757-1.757m13.35-.622l1.757-1.757a4.5 4.5 0 00-6.364-6.364l-4.5 4.5a4.5 4.5 0 001.242 7.244"
                />
              </svg>
              <h3 className="font-medium text-gray-900 mb-1">No webhooks configured</h3>
              <p className="text-gray-500 mb-4">
                Add your first webhook to start receiving event notifications
              </p>
              <Button onClick={() => setShowCreateModal(true)}>Add Webhook</Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Endpoint URL
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Events
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Status
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Last Updated
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {webhooks.map((webhook) => (
                    <WebhookRow
                      key={webhook.id}
                      webhook={webhook}
                      onEdit={setEditingWebhook}
                      onDelete={deleteWebhook}
                      onToggle={toggleWebhook}
                      onTest={testWebhook}
                      onRegenerateSecret={handleRegenerateSecret}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Webhook documentation */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Webhook Documentation</h2>
          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <h3 className="font-medium text-gray-900 mb-2">Payload Format</h3>
              <p className="text-sm text-gray-600 mb-2">
                All webhook payloads are sent as JSON with the following structure:
              </p>
              <pre className="bg-gray-100 p-3 rounded text-xs overflow-x-auto">
{`{
  "id": "evt_abc123",
  "type": "appointment.created",
  "timestamp": "2024-01-15T10:30:00Z",
  "data": {
    // Event-specific data
  }
}`}
              </pre>
            </div>
            <div>
              <h3 className="font-medium text-gray-900 mb-2">Signature Verification</h3>
              <p className="text-sm text-gray-600 mb-2">
                If you provided a secret, verify the signature using HMAC-SHA256:
              </p>
              <pre className="bg-gray-100 p-3 rounded text-xs overflow-x-auto">
{`// Node.js example
const crypto = require('crypto');

function verifySignature(payload, signature, secret) {
  const expected = crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('hex');
  return signature === \`sha256=\${expected}\`;
}`}
              </pre>
            </div>
          </div>
        </div>
      </div>

      {/* Create/Edit Modal */}
      <WebhookModal
        isOpen={showCreateModal || !!editingWebhook}
        onClose={() => {
          setShowCreateModal(false);
          setEditingWebhook(null);
        }}
        webhook={editingWebhook}
        onSave={handleSave}
      />
    </PageWrapper>
  );
}
