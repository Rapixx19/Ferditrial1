'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
// DashboardLayout is provided by the route layout, do not import here
// import { DashboardLayout } from '@/components/layout';
import { PageWrapper } from '@/components/layout';
import { Button, Input, Modal, Badge, Switch } from '@/components/ui';
import {
  useIntegrations,
  useCrmIntegrations,
  useCalendarIntegrations,
  CRM_PROVIDERS,
  CALENDAR_PROVIDERS,
} from '@/lib/hooks';
import type { CrmProviderInfo } from '@/lib/hooks';
import { toast } from '@/lib/hooks/use-toast';

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

function formatLastSync(dateString: string | null | undefined): string {
  if (!dateString) return 'Never';
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins} minute${diffMins !== 1 ? 's' : ''} ago`;
  if (diffHours < 24) return `${diffHours} hour${diffHours !== 1 ? 's' : ''} ago`;
  if (diffDays < 7) return `${diffDays} day${diffDays !== 1 ? 's' : ''} ago`;
  return date.toLocaleDateString();
}

function getSyncStatusBadge(status: string | null): { variant: 'success' | 'warning' | 'danger' | 'default'; text: string } {
  switch (status) {
    case 'idle':
      return { variant: 'success', text: 'Connected' };
    case 'syncing':
      return { variant: 'warning', text: 'Syncing...' };
    case 'error':
      return { variant: 'danger', text: 'Error' };
    default:
      return { variant: 'default', text: 'Not connected' };
  }
}

// =============================================================================
// CRM CONNECTION MODAL
// =============================================================================

interface CrmConnectionModalProps {
  provider: CrmProviderInfo;
  isOpen: boolean;
  onClose: () => void;
  onConnect: (credentials: Record<string, unknown>) => Promise<void>;
}

function CrmConnectionModal({ provider, isOpen, onClose, onConnect }: CrmConnectionModalProps) {
  const [credentials, setCredentials] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Reset form when modal opens/closes
  useEffect(() => {
    if (isOpen) {
      setCredentials({});
    }
  }, [isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validate required fields
    const missingFields = provider.requiredFields
      .filter((field) => field.required && !credentials[field.key]?.trim())
      .map((field) => field.label);

    if (missingFields.length > 0) {
      toast.error('Missing Fields', `Please fill in: ${missingFields.join(', ')}`);
      return;
    }

    setIsSubmitting(true);
    try {
      await onConnect(credentials);
      onClose();
    } catch {
      // Error handled by hook
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Connect to ${provider.name}`}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-sm text-gray-600">
          Enter your {provider.name} credentials to connect your account.
        </p>

        {provider.requiredFields.map((field) => (
          <div key={field.key}>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {field.label}
              {field.required && <span className="text-red-500 ml-1">*</span>}
            </label>
            <Input
              type={field.type === 'password' ? 'password' : field.type === 'url' ? 'url' : 'text'}
              placeholder={field.placeholder}
              value={credentials[field.key] || ''}
              onChange={(e) =>
                setCredentials((prev) => ({ ...prev, [field.key]: e.target.value }))
              }
              required={field.required}
            />
          </div>
        ))}

        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
          <p className="text-sm text-blue-800">
            <strong>Security Note:</strong> Your credentials are encrypted and stored securely.
            We only use read access to sync your data.
          </p>
        </div>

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
            {isSubmitting ? 'Connecting...' : 'Connect'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

// =============================================================================
// CRM INTEGRATION CARD
// =============================================================================

interface CrmCardProps {
  provider: CrmProviderInfo;
}

function CrmCard({ provider }: CrmCardProps) {
  const { getIntegrationByProvider, connectCrm, disconnectCrm, testConnection, syncCrm, isSyncing } =
    useCrmIntegrations();

  const [showConnectionModal, setShowConnectionModal] = useState(false);
  const [showDisconnectConfirm, setShowDisconnectConfirm] = useState(false);
  const [isTestingConnection, setIsTestingConnection] = useState(false);

  const integration = getIntegrationByProvider(provider.provider);
  const isConnected = integration?.active ?? false;
  const isSyncingThis = isSyncing[integration?.id || ''] ?? false;

  const handleConnect = async (credentials: Record<string, unknown>) => {
    await connectCrm(provider.provider, credentials);
  };

  const handleDisconnect = async () => {
    if (!integration) return;
    await disconnectCrm(integration.id);
    setShowDisconnectConfirm(false);
  };

  const handleTestConnection = async () => {
    if (!integration) return;
    setIsTestingConnection(true);
    try {
      await testConnection(integration.id);
    } finally {
      setIsTestingConnection(false);
    }
  };

  const handleSync = async () => {
    if (!integration) return;
    await syncCrm(integration.id);
  };

  const statusBadge = integration
    ? getSyncStatusBadge(integration.syncStatus)
    : { variant: 'default' as const, text: 'Not connected' };

  return (
    <>
      <div className="bg-white rounded-lg border border-gray-200 p-4 hover:shadow-md transition-shadow">
        <div className="flex items-start gap-4">
          {/* Logo */}
          <div className="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center flex-shrink-0">
            <div className="w-8 h-8 bg-gray-200 rounded" />
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="font-medium text-gray-900">{provider.name}</h3>
              <Badge variant={statusBadge.variant}>{statusBadge.text}</Badge>
            </div>
            <p className="text-sm text-gray-500 mt-1">{provider.description}</p>

            {isConnected && integration && (
              <div className="mt-2 text-xs text-gray-500">
                Last synced: {formatLastSync(integration.lastSyncAt)}
                {integration.syncError && (
                  <span className="text-red-500 ml-2">Error: {integration.syncError}</span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="mt-4 flex items-center gap-2">
          {isConnected ? (
            <>
              <Button
                size="sm"
                variant="outline"
                className="flex-1"
                onClick={handleSync}
                disabled={isSyncingThis}
              >
                {isSyncingThis ? 'Syncing...' : 'Sync Now'}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={handleTestConnection}
                disabled={isTestingConnection}
              >
                {isTestingConnection ? 'Testing...' : 'Test'}
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="text-red-600 hover:bg-red-50"
                onClick={() => setShowDisconnectConfirm(true)}
              >
                Disconnect
              </Button>
            </>
          ) : (
            <>
              <Button
                size="sm"
                className="flex-1"
                onClick={() => setShowConnectionModal(true)}
              >
                Connect
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  window.open(`https://www.${provider.provider}.com`, '_blank')
                }
              >
                Learn more
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Connection Modal */}
      <CrmConnectionModal
        provider={provider}
        isOpen={showConnectionModal}
        onClose={() => setShowConnectionModal(false)}
        onConnect={handleConnect}
      />

      {/* Disconnect Confirmation Modal */}
      <Modal
        isOpen={showDisconnectConfirm}
        onClose={() => setShowDisconnectConfirm(false)}
        title={`Disconnect ${provider.name}?`}
      >
        <p className="text-gray-600 mb-4">
          Are you sure you want to disconnect {provider.name}? Your synced data will remain, but
          automatic syncing will stop.
        </p>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            className="flex-1"
            onClick={() => setShowDisconnectConfirm(false)}
          >
            Cancel
          </Button>
          <Button variant="danger" className="flex-1" onClick={handleDisconnect}>
            Disconnect
          </Button>
        </div>
      </Modal>
    </>
  );
}

// =============================================================================
// CALENDAR INTEGRATION CARD
// =============================================================================

interface CalendarCardProps {
  provider: typeof CALENDAR_PROVIDERS[number];
}

function CalendarCard({ provider }: CalendarCardProps) {
  const { status, initiateOAuth, disconnectCalendar, syncCalendar, updateSettings, isSyncing, isConnecting } =
    useCalendarIntegrations();

  const [showDisconnectConfirm, setShowDisconnectConfirm] = useState(false);

  const isConnected = provider.provider === 'google' && status?.connected;

  const handleConnect = async () => {
    const url = await initiateOAuth(provider.provider);
    if (url) {
      // Redirect to OAuth provider with URL validation
      try {
        const redirectUrl = new URL(url);
        const allowed = ['accounts.google.com', 'login.salesforce.com', 'app.hubspot.com', 'oauth.pipedrive.com'];
        if (!allowed.some(d => redirectUrl.hostname.endsWith(d)) && !redirectUrl.hostname.endsWith(window.location.hostname)) {
          throw new Error('Invalid redirect URL');
        }
        window.location.href = url;
      } catch {
        // Invalid URL, don't redirect
      }
    }
  };

  const handleDisconnect = async () => {
    await disconnectCalendar();
    setShowDisconnectConfirm(false);
  };

  const handleSync = async () => {
    await syncCalendar();
  };

  const handleToggleAutoSync = async () => {
    if (!status) return;
    await updateSettings({ autoSync: !status.autoSync });
  };

  return (
    <>
      <div className="bg-white rounded-lg border border-gray-200 p-4 hover:shadow-md transition-shadow">
        <div className="flex items-start gap-4">
          {/* Logo */}
          <div className="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center flex-shrink-0">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={1.5}
              stroke="currentColor"
              className="w-6 h-6 text-gray-600"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5"
              />
            </svg>
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="font-medium text-gray-900">{provider.name}</h3>
              <Badge variant={isConnected ? 'success' : 'default'}>
                {isConnected ? 'Connected' : 'Not connected'}
              </Badge>
            </div>
            <p className="text-sm text-gray-500 mt-1">{provider.description}</p>

            {isConnected && status && (
              <div className="mt-2 space-y-1">
                <div className="text-xs text-gray-500">
                  Connected as: <span className="font-medium">{status.email}</span>
                </div>
                <div className="text-xs text-gray-500">
                  Last synced: {formatLastSync(status.lastSync)}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Auto-sync toggle for connected calendars */}
        {isConnected && status && (
          <div className="mt-4 flex items-center justify-between py-2 border-t border-gray-100">
            <span className="text-sm text-gray-600">Auto-sync appointments</span>
            <Switch checked={status.autoSync ?? false} onChange={handleToggleAutoSync} />
          </div>
        )}

        {/* Actions */}
        <div className="mt-4 flex items-center gap-2">
          {isConnected ? (
            <>
              <Button
                size="sm"
                variant="outline"
                className="flex-1"
                onClick={handleSync}
                disabled={isSyncing}
              >
                {isSyncing ? 'Syncing...' : 'Sync Now'}
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="text-red-600 hover:bg-red-50"
                onClick={() => setShowDisconnectConfirm(true)}
              >
                Disconnect
              </Button>
            </>
          ) : (
            <>
              <Button
                size="sm"
                className="flex-1"
                onClick={handleConnect}
                disabled={isConnecting}
              >
                {isConnecting ? 'Connecting...' : 'Connect'}
              </Button>
              <Button size="sm" variant="outline">
                Learn more
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Disconnect Confirmation Modal */}
      <Modal
        isOpen={showDisconnectConfirm}
        onClose={() => setShowDisconnectConfirm(false)}
        title={`Disconnect ${provider.name}?`}
      >
        <p className="text-gray-600 mb-4">
          Are you sure you want to disconnect {provider.name}? Calendar syncing will stop and new
          appointments won&apos;t be added to your calendar automatically.
        </p>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            className="flex-1"
            onClick={() => setShowDisconnectConfirm(false)}
          >
            Cancel
          </Button>
          <Button variant="danger" className="flex-1" onClick={handleDisconnect}>
            Disconnect
          </Button>
        </div>
      </Modal>
    </>
  );
}

// =============================================================================
// COMMUNICATION INTEGRATION CARD
// =============================================================================

interface CommunicationCardProps {
  name: string;
  description: string;
  type: 'sms' | 'voice' | 'email';
  status: 'connected' | 'disconnected' | 'error' | 'syncing';
  lastUsed?: string | null;
}

function CommunicationCard({ name, description, type, status, lastUsed }: CommunicationCardProps) {
  const isConnected = status === 'connected';

  const typeIcon = {
    voice: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        viewBox="0 0 24 24"
        strokeWidth={1.5}
        stroke="currentColor"
        className="w-6 h-6"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 002.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 01-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 00-1.091-.852H4.5A2.25 2.25 0 002.25 4.5v2.25z"
        />
      </svg>
    ),
    sms: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        viewBox="0 0 24 24"
        strokeWidth={1.5}
        stroke="currentColor"
        className="w-6 h-6"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M8.625 12a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H8.25m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H12m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 01-2.555-.337A5.972 5.972 0 015.41 20.97a5.969 5.969 0 01-.474-.065 4.48 4.48 0 00.978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.189 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25z"
        />
      </svg>
    ),
    email: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        viewBox="0 0 24 24"
        strokeWidth={1.5}
        stroke="currentColor"
        className="w-6 h-6"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75"
        />
      </svg>
    ),
  };

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-4 hover:shadow-md transition-shadow">
      <div className="flex items-start gap-4">
        {/* Logo */}
        <div className="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center flex-shrink-0 text-gray-600">
          {typeIcon[type]}
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="font-medium text-gray-900">{name}</h3>
            <Badge variant={isConnected ? 'success' : 'default'}>
              {isConnected ? 'Active' : 'Not configured'}
            </Badge>
          </div>
          <p className="text-sm text-gray-500 mt-1">{description}</p>

          {isConnected && lastUsed && (
            <div className="mt-2 text-xs text-gray-500">
              Last used: {formatLastSync(lastUsed)}
            </div>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="mt-4 flex items-center gap-2">
        <Button size="sm" variant="outline" className="flex-1" disabled>
          {isConnected ? 'Configured via Environment' : 'Contact Support'}
        </Button>
      </div>
    </div>
  );
}

// =============================================================================
// WEBHOOKS SUMMARY CARD
// =============================================================================

function WebhooksSummaryCard() {
  const { webhooks, isLoading } = useIntegrations().webhooks;

  const activeWebhooks = webhooks.filter((w) => w.active).length;
  const totalWebhooks = webhooks.length;

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-4 hover:shadow-md transition-shadow">
      <div className="flex items-start gap-4">
        {/* Logo */}
        <div className="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center flex-shrink-0">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={1.5}
            stroke="currentColor"
            className="w-6 h-6 text-gray-600"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M13.19 8.688a4.5 4.5 0 011.242 7.244l-4.5 4.5a4.5 4.5 0 01-6.364-6.364l1.757-1.757m13.35-.622l1.757-1.757a4.5 4.5 0 00-6.364-6.364l-4.5 4.5a4.5 4.5 0 001.242 7.244"
            />
          </svg>
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="font-medium text-gray-900">Webhooks</h3>
            {!isLoading && (
              <Badge variant={activeWebhooks > 0 ? 'success' : 'default'}>
                {activeWebhooks} active
              </Badge>
            )}
          </div>
          <p className="text-sm text-gray-500 mt-1">Send event notifications to external services</p>

          {!isLoading && totalWebhooks > 0 && (
            <div className="mt-2 text-xs text-gray-500">
              {totalWebhooks} webhook{totalWebhooks !== 1 ? 's' : ''} configured
            </div>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="mt-4 flex items-center gap-2">
        <Link href="/integrations/webhooks" className="flex-1">
          <Button size="sm" variant="outline" className="w-full">
            Manage Webhooks
          </Button>
        </Link>
      </div>
    </div>
  );
}

// =============================================================================
// INTEGRATION STATS CARD
// =============================================================================

function IntegrationStats() {
  const { isLoading, connectedCount, crm, calendar, communication, webhooks } = useIntegrations();

  if (isLoading) {
    return (
      <div className="bg-gradient-to-br from-primary/10 to-primary/5 rounded-lg p-6 animate-pulse">
        <div className="h-6 w-32 bg-gray-200 rounded mb-2" />
        <div className="h-4 w-48 bg-gray-200 rounded" />
      </div>
    );
  }

  const stats = [
    {
      label: 'CRM Integrations',
      value: crm.integrations.filter((i) => i.active).length,
      total: CRM_PROVIDERS.length,
    },
    {
      label: 'Calendar',
      value: calendar.status?.connected ? 1 : 0,
      total: CALENDAR_PROVIDERS.length,
    },
    {
      label: 'Communication',
      value: communication.integrations.filter((i) => i.status === 'connected').length,
      total: communication.integrations.length,
    },
    {
      label: 'Webhooks',
      value: webhooks.webhooks.filter((w) => w.active).length,
      total: webhooks.webhooks.length || 0,
    },
  ];

  return (
    <div className="bg-gradient-to-br from-primary/10 to-primary/5 rounded-lg p-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-xl font-semibold text-gray-900">Integration Overview</h2>
          <p className="text-gray-600 text-sm">
            {connectedCount} integration{connectedCount !== 1 ? 's' : ''} connected
          </p>
        </div>
        <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center shadow-sm">
          <span className="text-2xl font-bold text-primary">{connectedCount}</span>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <div key={stat.label} className="bg-white/60 rounded-lg p-3">
            <div className="text-2xl font-semibold text-gray-900">
              {stat.value}
              <span className="text-gray-400 text-sm font-normal">/{stat.total}</span>
            </div>
            <div className="text-xs text-gray-600">{stat.label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// =============================================================================
// MAIN PAGE COMPONENT
// =============================================================================

export default function IntegrationsPage() {
  const { isLoading, communication } = useIntegrations();

  return (
    <PageWrapper>
      <div className="space-y-6">
        {/* Page header */}
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Integrations</h1>
          <p className="text-gray-500 mt-1">Connect your favorite tools and services</p>
        </div>

        {/* Integration Stats */}
        <IntegrationStats />

        {/* CRM Integrations */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900">CRM Integrations</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {CRM_PROVIDERS.map((provider) => (
              <CrmCard key={provider.provider} provider={provider} />
            ))}
          </div>
        </div>

        {/* Calendar Integrations */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900">Calendar Integrations</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {CALENDAR_PROVIDERS.map((provider) => (
              <CalendarCard key={provider.provider} provider={provider} />
            ))}
          </div>
        </div>

        {/* Communication Integrations */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900">Communication</h2>
          </div>
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="bg-white rounded-lg border border-gray-200 p-4 animate-pulse"
                >
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 bg-gray-200 rounded-lg" />
                    <div className="flex-1">
                      <div className="h-5 w-24 bg-gray-200 rounded mb-2" />
                      <div className="h-4 w-32 bg-gray-200 rounded" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {communication.integrations.map((integration, index) => (
                <CommunicationCard
                  key={`${integration.provider}-${integration.type}-${index}`}
                  name={integration.name}
                  description={
                    integration.type === 'voice'
                      ? 'AI-powered voice calls'
                      : integration.type === 'sms'
                        ? 'SMS messaging service'
                        : 'Email delivery service'
                  }
                  type={integration.type}
                  status={integration.status}
                  lastUsed={integration.lastUsed}
                />
              ))}
            </div>
          )}
        </div>

        {/* Webhooks */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900">Webhooks</h2>
            <Link href="/integrations/webhooks" className="text-sm text-primary hover:underline">
              Manage Webhooks
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            <WebhooksSummaryCard />
          </div>
        </div>

        {/* Help Section */}
        <div className="bg-gray-50 rounded-lg p-6 border border-gray-200">
          <h3 className="font-semibold text-gray-900 mb-2">Need help with integrations?</h3>
          <p className="text-gray-600 text-sm mb-4">
            Our documentation covers setup guides, API references, and troubleshooting tips for all
            supported integrations.
          </p>
          <div className="flex gap-3">
            <Button variant="outline" size="sm">
              View Documentation
            </Button>
            <Button variant="outline" size="sm">
              Contact Support
            </Button>
          </div>
        </div>
      </div>
    </PageWrapper>
  );
}
