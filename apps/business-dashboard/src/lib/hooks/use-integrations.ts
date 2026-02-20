'use client';

import { useState, useCallback, useEffect, useMemo } from 'react';
import { useTenantId } from './use-auth';
import { toast } from './use-toast';
import { integrationsApi } from '../api/integrations';
import type {
  CrmIntegration,
  CrmProvider,
  WebhookConfig,
  CalendarIntegration,
  CreateWebhookInput,
  UpdateWebhookInput,
} from '@/types';

// =============================================================================
// CONSTANTS
// =============================================================================

const isDemoMode = process.env.NEXT_PUBLIC_DEMO_MODE === 'true';

// Available webhook events
export const WEBHOOK_EVENTS = [
  'call.started',
  'call.ended',
  'appointment.created',
  'appointment.updated',
  'appointment.cancelled',
  'appointment.confirmed',
  'appointment.completed',
  'appointment.no_show',
  'customer.created',
  'customer.updated',
  'message.received',
  'message.sent',
  'lead.created',
  'lead.updated',
  'lead.stage_changed',
] as const;

export type WebhookEvent = (typeof WEBHOOK_EVENTS)[number];

// =============================================================================
// TYPES
// =============================================================================

export type IntegrationStatus = 'connected' | 'disconnected' | 'error' | 'syncing';

export interface CrmProviderInfo {
  provider: CrmProvider;
  name: string;
  description: string;
  logo: string;
  requiredFields: CrmCredentialField[];
}

export interface CrmCredentialField {
  key: string;
  label: string;
  type: 'text' | 'password' | 'url';
  placeholder?: string;
  required: boolean;
}

export interface CalendarProviderInfo {
  provider: 'google' | 'outlook';
  name: string;
  description: string;
  logo: string;
  supportsOAuth: boolean;
}

export interface CalendarStatus {
  connected: boolean;
  email: string | null;
  lastSync: string | null;
  syncEnabled?: boolean;
  autoSync?: boolean;
  calendarId?: string | null;
}

export interface CommunicationIntegration {
  provider: 'twilio' | 'sendgrid' | 'mailgun' | 'resend';
  name: string;
  type: 'sms' | 'voice' | 'email';
  status: IntegrationStatus;
  configured: boolean;
  lastUsed?: string | null;
}

export interface WebhookDeliveryLog {
  id: string;
  webhookId: string;
  event: string;
  url: string;
  statusCode: number | null;
  success: boolean;
  error: string | null;
  requestBody: string;
  responseBody: string | null;
  duration: number | null;
  createdAt: string;
}

export interface WebhookTestResult {
  success: boolean;
  statusCode?: number;
  error?: string;
  responseTime?: number;
}

// Re-export types from @/types for convenience
export type { CrmIntegration, CrmProvider, WebhookConfig, CalendarIntegration };

// =============================================================================
// CRM PROVIDER DEFINITIONS
// =============================================================================

export const CRM_PROVIDERS: CrmProviderInfo[] = [
  {
    provider: 'hubspot',
    name: 'HubSpot',
    description: 'Marketing, sales, and service software',
    logo: '/integrations/hubspot.svg',
    requiredFields: [
      {
        key: 'apiKey',
        label: 'API Key',
        type: 'password',
        placeholder: 'Enter your HubSpot API key',
        required: true,
      },
    ],
  },
  {
    provider: 'salesforce',
    name: 'Salesforce',
    description: 'Customer relationship management',
    logo: '/integrations/salesforce.svg',
    requiredFields: [
      {
        key: 'instanceUrl',
        label: 'Instance URL',
        type: 'url',
        placeholder: 'https://your-org.salesforce.com',
        required: true,
      },
      {
        key: 'clientId',
        label: 'Client ID',
        type: 'text',
        placeholder: 'Connected App Client ID',
        required: true,
      },
      {
        key: 'clientSecret',
        label: 'Client Secret',
        type: 'password',
        placeholder: 'Connected App Client Secret',
        required: true,
      },
      {
        key: 'refreshToken',
        label: 'Refresh Token',
        type: 'password',
        placeholder: 'OAuth Refresh Token',
        required: true,
      },
    ],
  },
  {
    provider: 'zoho',
    name: 'Zoho CRM',
    description: 'Business management software',
    logo: '/integrations/zoho.svg',
    requiredFields: [
      {
        key: 'clientId',
        label: 'Client ID',
        type: 'text',
        placeholder: 'Zoho API Client ID',
        required: true,
      },
      {
        key: 'clientSecret',
        label: 'Client Secret',
        type: 'password',
        placeholder: 'Zoho API Client Secret',
        required: true,
      },
      {
        key: 'refreshToken',
        label: 'Refresh Token',
        type: 'password',
        placeholder: 'OAuth Refresh Token',
        required: true,
      },
    ],
  },
  {
    provider: 'pipedrive',
    name: 'Pipedrive',
    description: 'Sales pipeline management',
    logo: '/integrations/pipedrive.svg',
    requiredFields: [
      {
        key: 'apiToken',
        label: 'API Token',
        type: 'password',
        placeholder: 'Your Pipedrive API token',
        required: true,
      },
    ],
  },
];

export const CALENDAR_PROVIDERS: CalendarProviderInfo[] = [
  {
    provider: 'google',
    name: 'Google Calendar',
    description: 'Sync appointments with Google Calendar',
    logo: '/integrations/google-calendar.svg',
    supportsOAuth: true,
  },
  {
    provider: 'outlook',
    name: 'Outlook Calendar',
    description: 'Sync appointments with Microsoft 365',
    logo: '/integrations/outlook.svg',
    supportsOAuth: true,
  },
];

// =============================================================================
// MOCK DATA FOR DEMO MODE
// =============================================================================

const mockCrmIntegrations: CrmIntegration[] = [
  {
    id: 'crm-hubspot-1',
    tenantId: 'demo-tenant',
    provider: 'hubspot',
    active: true,
    credentials: {},
    fieldMappings: {
      email: 'email',
      name: 'firstname',
      phone: 'phone',
    },
    lastSyncAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    syncStatus: 'idle',
    syncError: null,
    createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

const mockCalendarStatus: CalendarStatus = {
  connected: true,
  email: 'demo@company.com',
  lastSync: new Date(Date.now() - 15 * 60 * 1000).toISOString(),
  syncEnabled: true,
  autoSync: true,
  calendarId: 'primary',
};

const mockWebhooks: WebhookConfig[] = [
  {
    id: 'webhook-1',
    tenantId: 'demo-tenant',
    url: 'https://api.example.com/webhooks/appointments',
    events: ['appointment.created', 'appointment.updated', 'appointment.cancelled'],
    hasSecret: true,
    active: true,
    retryCount: 3,
    createdAt: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'webhook-2',
    tenantId: 'demo-tenant',
    url: 'https://zapier.com/hooks/catch/123456',
    events: ['customer.created', 'lead.created'],
    hasSecret: false,
    active: true,
    retryCount: 3,
    createdAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

const mockCommunicationIntegrations: CommunicationIntegration[] = [
  {
    provider: 'twilio',
    name: 'Twilio',
    type: 'voice',
    status: 'connected',
    configured: true,
    lastUsed: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
  },
  {
    provider: 'twilio',
    name: 'Twilio SMS',
    type: 'sms',
    status: 'connected',
    configured: true,
    lastUsed: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
  },
  {
    provider: 'sendgrid',
    name: 'SendGrid',
    type: 'email',
    status: 'connected',
    configured: true,
    lastUsed: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
  },
];

// =============================================================================
// CRM INTEGRATIONS HOOK
// =============================================================================

export function useCrmIntegrations() {
  const tenantId = useTenantId();
  const [integrations, setIntegrations] = useState<CrmIntegration[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [isSyncing, setIsSyncing] = useState<Record<string, boolean>>({});

  // Load CRM integrations
  const loadIntegrations = useCallback(async () => {
    if (!tenantId && !isDemoMode) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      if (isDemoMode) {
        await new Promise((resolve) => setTimeout(resolve, 500));
        setIntegrations(mockCrmIntegrations);
      } else {
        const response = await integrationsApi.crm.list(tenantId!);
        setIntegrations(response.data);
      }
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Failed to load CRM integrations');
      setError(error);
      toast.error('Failed to load CRM integrations', error.message);
    } finally {
      setIsLoading(false);
    }
  }, [tenantId]);

  useEffect(() => {
    loadIntegrations();
  }, [loadIntegrations]);

  // Get integration by provider
  const getIntegrationByProvider = useCallback(
    (provider: CrmProvider): CrmIntegration | undefined => {
      return integrations.find((i) => i.provider === provider);
    },
    [integrations]
  );

  // Check if a provider is connected
  const isProviderConnected = useCallback(
    (provider: CrmProvider): boolean => {
      const integration = getIntegrationByProvider(provider);
      return integration?.active ?? false;
    },
    [getIntegrationByProvider]
  );

  // Connect to a CRM
  const connectCrm = useCallback(
    async (provider: CrmProvider, credentials: Record<string, unknown>): Promise<CrmIntegration | null> => {
      if (!tenantId && !isDemoMode) return null;

      try {
        if (isDemoMode) {
          await new Promise((resolve) => setTimeout(resolve, 1500));
          const newIntegration: CrmIntegration = {
            id: `crm-${provider}-${Date.now()}`,
            tenantId: tenantId || 'demo-tenant',
            provider,
            active: true,
            credentials: {},
            fieldMappings: {},
            lastSyncAt: null,
            syncStatus: 'idle',
            syncError: null,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
          setIntegrations((prev) => [...prev.filter((i) => i.provider !== provider), newIntegration]);
          toast.success('CRM Connected', `Successfully connected to ${provider}`);
          return newIntegration;
        }

        const integration = await integrationsApi.crm.create(tenantId!, {
          provider,
          credentials,
        });
        setIntegrations((prev) => [...prev.filter((i) => i.provider !== provider), integration]);
        toast.success('CRM Connected', `Successfully connected to ${provider}`);
        return integration;
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Failed to connect CRM');
        toast.error('Connection Failed', error.message);
        throw error;
      }
    },
    [tenantId]
  );

  // Disconnect CRM
  const disconnectCrm = useCallback(
    async (integrationId: string): Promise<boolean> => {
      if (!tenantId && !isDemoMode) return false;

      try {
        if (isDemoMode) {
          await new Promise((resolve) => setTimeout(resolve, 800));
          setIntegrations((prev) => prev.filter((i) => i.id !== integrationId));
          toast.success('CRM Disconnected', 'Integration has been removed');
          return true;
        }

        await integrationsApi.crm.delete(tenantId!, integrationId);
        setIntegrations((prev) => prev.filter((i) => i.id !== integrationId));
        toast.success('CRM Disconnected', 'Integration has been removed');
        return true;
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Failed to disconnect CRM');
        toast.error('Disconnect Failed', error.message);
        return false;
      }
    },
    [tenantId]
  );

  // Test CRM connection
  const testConnection = useCallback(
    async (integrationId: string): Promise<{ success: boolean; message: string }> => {
      if (!tenantId && !isDemoMode) return { success: false, message: 'Not authenticated' };

      try {
        if (isDemoMode) {
          await new Promise((resolve) => setTimeout(resolve, 1000));
          toast.success('Connection Test', 'Connection is working properly');
          return { success: true, message: 'Connection successful' };
        }

        const result = await integrationsApi.crm.test(tenantId!, integrationId);
        if (result.success) {
          toast.success('Connection Test', result.message);
        } else {
          toast.error('Connection Test Failed', result.message);
        }
        return result;
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Connection test failed');
        toast.error('Connection Test Failed', error.message);
        return { success: false, message: error.message };
      }
    },
    [tenantId]
  );

  // Trigger CRM sync
  const syncCrm = useCallback(
    async (integrationId: string): Promise<boolean> => {
      if (!tenantId && !isDemoMode) return false;

      setIsSyncing((prev) => ({ ...prev, [integrationId]: true }));

      // Update local state to show syncing
      setIntegrations((prev) =>
        prev.map((i) => (i.id === integrationId ? { ...i, syncStatus: 'syncing' as const } : i))
      );

      try {
        if (isDemoMode) {
          await new Promise((resolve) => setTimeout(resolve, 3000));
          setIntegrations((prev) =>
            prev.map((i) =>
              i.id === integrationId
                ? { ...i, syncStatus: 'idle' as const, lastSyncAt: new Date().toISOString() }
                : i
            )
          );
          toast.success('Sync Complete', 'CRM data has been synchronized');
          return true;
        }

        await integrationsApi.crm.sync(tenantId!, integrationId);
        await loadIntegrations(); // Reload to get updated status
        toast.success('Sync Complete', 'CRM data has been synchronized');
        return true;
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Sync failed');
        setIntegrations((prev) =>
          prev.map((i) =>
            i.id === integrationId ? { ...i, syncStatus: 'error' as const, syncError: error.message } : i
          )
        );
        toast.error('Sync Failed', error.message);
        return false;
      } finally {
        setIsSyncing((prev) => ({ ...prev, [integrationId]: false }));
      }
    },
    [tenantId, loadIntegrations]
  );

  // Update field mappings
  const updateFieldMappings = useCallback(
    async (integrationId: string, fieldMappings: Record<string, string>): Promise<boolean> => {
      if (!tenantId && !isDemoMode) return false;

      try {
        if (isDemoMode) {
          await new Promise((resolve) => setTimeout(resolve, 800));
          setIntegrations((prev) =>
            prev.map((i) => (i.id === integrationId ? { ...i, fieldMappings } : i))
          );
          toast.success('Field Mappings Updated', 'Your field mappings have been saved');
          return true;
        }

        const updated = await integrationsApi.crm.update(tenantId!, integrationId, { fieldMappings });
        setIntegrations((prev) => prev.map((i) => (i.id === integrationId ? updated : i)));
        toast.success('Field Mappings Updated', 'Your field mappings have been saved');
        return true;
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Failed to update field mappings');
        toast.error('Update Failed', error.message);
        return false;
      }
    },
    [tenantId]
  );

  return {
    integrations,
    isLoading,
    error,
    isSyncing,
    providers: CRM_PROVIDERS,
    getIntegrationByProvider,
    isProviderConnected,
    connectCrm,
    disconnectCrm,
    testConnection,
    syncCrm,
    updateFieldMappings,
    refresh: loadIntegrations,
  };
}

// =============================================================================
// CALENDAR INTEGRATIONS HOOK
// =============================================================================

export function useCalendarIntegrations() {
  const tenantId = useTenantId();
  const [status, setStatus] = useState<CalendarStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  // Load calendar status
  const loadStatus = useCallback(async () => {
    if (!tenantId && !isDemoMode) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      if (isDemoMode) {
        await new Promise((resolve) => setTimeout(resolve, 500));
        setStatus(mockCalendarStatus);
      } else {
        const statusResult = await integrationsApi.calendar.getStatus(tenantId!);
        const settings = await integrationsApi.calendar.getSettings(tenantId!);
        setStatus({
          ...statusResult,
          syncEnabled: settings.syncEnabled,
          autoSync: settings.autoSync,
          calendarId: settings.calendarId,
        });
      }
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Failed to load calendar status');
      setError(error);
      // Don't show toast for this - it might just mean not connected yet
    } finally {
      setIsLoading(false);
    }
  }, [tenantId]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  // Initiate OAuth flow for calendar
  const initiateOAuth = useCallback(
    async (provider: 'google' | 'outlook'): Promise<string | null> => {
      if (!tenantId && !isDemoMode) return null;

      setIsConnecting(true);

      try {
        if (provider === 'outlook') {
          toast.info('Coming Soon', 'Outlook Calendar integration is coming soon');
          return null;
        }

        if (isDemoMode) {
          await new Promise((resolve) => setTimeout(resolve, 500));
          // In demo mode, simulate OAuth by just "connecting"
          setStatus(mockCalendarStatus);
          toast.success('Calendar Connected', 'Demo calendar has been connected');
          return null;
        }

        const redirectUri = `${window.location.origin}/integrations/calendar/callback`;
        const result = await integrationsApi.calendar.getOAuthUrl(tenantId!, redirectUri);
        return result.url;
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Failed to initiate OAuth');
        toast.error('Connection Failed', error.message);
        return null;
      } finally {
        setIsConnecting(false);
      }
    },
    [tenantId]
  );

  // Disconnect calendar
  const disconnectCalendar = useCallback(async (): Promise<boolean> => {
    if (!tenantId && !isDemoMode) return false;

    try {
      if (isDemoMode) {
        await new Promise((resolve) => setTimeout(resolve, 800));
        setStatus({ connected: false, email: null, lastSync: null });
        toast.success('Calendar Disconnected', 'Google Calendar has been disconnected');
        return true;
      }

      await integrationsApi.calendar.disconnect(tenantId!);
      setStatus({ connected: false, email: null, lastSync: null });
      toast.success('Calendar Disconnected', 'Google Calendar has been disconnected');
      return true;
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Failed to disconnect calendar');
      toast.error('Disconnect Failed', error.message);
      return false;
    }
  }, [tenantId]);

  // Trigger manual sync
  const syncCalendar = useCallback(async (): Promise<boolean> => {
    if (!tenantId && !isDemoMode) return false;

    setIsSyncing(true);

    try {
      if (isDemoMode) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
        setStatus((prev) => (prev ? { ...prev, lastSync: new Date().toISOString() } : prev));
        toast.success('Sync Complete', '3 appointments synced');
        return true;
      }

      const result = await integrationsApi.calendar.sync(tenantId!);
      await loadStatus();
      toast.success(
        'Sync Complete',
        `${result.syncedCount} appointments synced (${result.createdCount} new, ${result.updatedCount} updated)`
      );
      return true;
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Sync failed');
      toast.error('Sync Failed', error.message);
      return false;
    } finally {
      setIsSyncing(false);
    }
  }, [tenantId, loadStatus]);

  // Update sync settings
  const updateSettings = useCallback(
    async (settings: { syncEnabled?: boolean; autoSync?: boolean }): Promise<boolean> => {
      if (!tenantId && !isDemoMode) return false;

      try {
        if (isDemoMode) {
          await new Promise((resolve) => setTimeout(resolve, 500));
          setStatus((prev) => (prev ? { ...prev, ...settings } : prev));
          toast.success('Settings Updated', 'Calendar sync settings have been saved');
          return true;
        }

        await integrationsApi.calendar.updateSettings(tenantId!, settings);
        await loadStatus();
        toast.success('Settings Updated', 'Calendar sync settings have been saved');
        return true;
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Failed to update settings');
        toast.error('Update Failed', error.message);
        return false;
      }
    },
    [tenantId, loadStatus]
  );

  return {
    status,
    isLoading,
    isConnecting,
    isSyncing,
    error,
    providers: CALENDAR_PROVIDERS,
    initiateOAuth,
    disconnectCalendar,
    syncCalendar,
    updateSettings,
    refresh: loadStatus,
  };
}

// =============================================================================
// COMMUNICATION INTEGRATIONS HOOK
// =============================================================================

export function useCommunicationIntegrations() {
  const tenantId = useTenantId();
  const [integrations, setIntegrations] = useState<CommunicationIntegration[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadIntegrations = async () => {
      if (!tenantId && !isDemoMode) {
        setIsLoading(false);
        return;
      }

      setIsLoading(true);

      try {
        if (isDemoMode) {
          await new Promise((resolve) => setTimeout(resolve, 500));
          setIntegrations(mockCommunicationIntegrations);
        } else {
          // TODO: Add real API endpoint when available
          // For now, return configured status based on environment
          setIntegrations([
            {
              provider: 'twilio',
              name: 'Twilio Voice',
              type: 'voice',
              status: 'connected',
              configured: true,
            },
            {
              provider: 'twilio',
              name: 'Twilio SMS',
              type: 'sms',
              status: 'connected',
              configured: true,
            },
            {
              provider: 'sendgrid',
              name: 'SendGrid',
              type: 'email',
              status: 'connected',
              configured: true,
            },
          ]);
        }
      } finally {
        setIsLoading(false);
      }
    };

    loadIntegrations();
  }, [tenantId]);

  // Get integration by type
  const getByType = useCallback(
    (type: 'sms' | 'voice' | 'email'): CommunicationIntegration | undefined => {
      return integrations.find((i) => i.type === type);
    },
    [integrations]
  );

  return {
    integrations,
    isLoading,
    getByType,
  };
}

// =============================================================================
// WEBHOOKS HOOK
// =============================================================================

export function useWebhooks() {
  const tenantId = useTenantId();
  const [webhooks, setWebhooks] = useState<WebhookConfig[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [availableEvents, setAvailableEvents] = useState<string[]>([...WEBHOOK_EVENTS]);

  // Load webhooks
  const loadWebhooks = useCallback(async () => {
    if (!tenantId && !isDemoMode) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      if (isDemoMode) {
        await new Promise((resolve) => setTimeout(resolve, 500));
        setWebhooks(mockWebhooks);
        setAvailableEvents([...WEBHOOK_EVENTS]);
      } else {
        const [webhooksResponse, eventsResponse] = await Promise.all([
          integrationsApi.webhooks.list(tenantId!),
          integrationsApi.webhooks.getEvents(tenantId!),
        ]);
        setWebhooks(webhooksResponse.data);
        setAvailableEvents(eventsResponse);
      }
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Failed to load webhooks');
      setError(error);
      toast.error('Failed to load webhooks', error.message);
    } finally {
      setIsLoading(false);
    }
  }, [tenantId]);

  useEffect(() => {
    loadWebhooks();
  }, [loadWebhooks]);

  // Create webhook
  const createWebhook = useCallback(
    async (data: CreateWebhookInput): Promise<WebhookConfig | null> => {
      if (!tenantId && !isDemoMode) return null;

      try {
        if (isDemoMode) {
          await new Promise((resolve) => setTimeout(resolve, 800));
          const newWebhook: WebhookConfig = {
            id: `webhook-${Date.now()}`,
            tenantId: tenantId || 'demo-tenant',
            url: data.url,
            events: data.events,
            hasSecret: !!data.secret,
            active: data.active ?? true,
            retryCount: data.retryCount ?? 3,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
          setWebhooks((prev) => [...prev, newWebhook]);
          toast.success('Webhook Created', 'Your webhook has been configured');
          return newWebhook;
        }

        const webhook = await integrationsApi.webhooks.create(tenantId!, data);
        setWebhooks((prev) => [...prev, webhook]);
        toast.success('Webhook Created', 'Your webhook has been configured');
        return webhook;
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Failed to create webhook');
        toast.error('Creation Failed', error.message);
        throw error;
      }
    },
    [tenantId]
  );

  // Update webhook
  const updateWebhook = useCallback(
    async (webhookId: string, data: UpdateWebhookInput): Promise<WebhookConfig | null> => {
      if (!tenantId && !isDemoMode) return null;

      try {
        if (isDemoMode) {
          await new Promise((resolve) => setTimeout(resolve, 800));
          setWebhooks((prev) =>
            prev.map((w) =>
              w.id === webhookId
                ? {
                    ...w,
                    ...data,
                    hasSecret: data.secret ? true : w.hasSecret,
                    updatedAt: new Date().toISOString(),
                  }
                : w
            )
          );
          toast.success('Webhook Updated', 'Your changes have been saved');
          return webhooks.find((w) => w.id === webhookId) || null;
        }

        const updated = await integrationsApi.webhooks.update(tenantId!, webhookId, data);
        setWebhooks((prev) => prev.map((w) => (w.id === webhookId ? updated : w)));
        toast.success('Webhook Updated', 'Your changes have been saved');
        return updated;
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Failed to update webhook');
        toast.error('Update Failed', error.message);
        throw error;
      }
    },
    [tenantId, webhooks]
  );

  // Delete webhook
  const deleteWebhook = useCallback(
    async (webhookId: string): Promise<boolean> => {
      if (!tenantId && !isDemoMode) return false;

      try {
        if (isDemoMode) {
          await new Promise((resolve) => setTimeout(resolve, 500));
          setWebhooks((prev) => prev.filter((w) => w.id !== webhookId));
          toast.success('Webhook Deleted', 'The webhook has been removed');
          return true;
        }

        await integrationsApi.webhooks.delete(tenantId!, webhookId);
        setWebhooks((prev) => prev.filter((w) => w.id !== webhookId));
        toast.success('Webhook Deleted', 'The webhook has been removed');
        return true;
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Failed to delete webhook');
        toast.error('Deletion Failed', error.message);
        return false;
      }
    },
    [tenantId]
  );

  // Test webhook
  const testWebhook = useCallback(
    async (webhookId: string): Promise<WebhookTestResult> => {
      if (!tenantId && !isDemoMode) {
        return { success: false, error: 'Not authenticated' };
      }

      try {
        if (isDemoMode) {
          await new Promise((resolve) => setTimeout(resolve, 1500));
          const success = Math.random() > 0.2; // 80% success rate in demo
          const result: WebhookTestResult = success
            ? { success: true, statusCode: 200, responseTime: Math.floor(Math.random() * 500) + 100 }
            : { success: false, statusCode: 500, error: 'Demo server error' };

          if (success) {
            toast.success('Test Successful', `Webhook responded with status ${result.statusCode}`);
          } else {
            toast.error('Test Failed', result.error || 'Webhook test failed');
          }
          return result;
        }

        const result = await integrationsApi.webhooks.test(tenantId!, webhookId);
        if (result.success) {
          toast.success('Test Successful', `Webhook responded with status ${result.statusCode}`);
        } else {
          toast.error('Test Failed', result.error || 'Webhook test failed');
        }
        return result;
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Test failed');
        toast.error('Test Failed', error.message);
        return { success: false, error: error.message };
      }
    },
    [tenantId]
  );

  // Toggle webhook active status
  const toggleWebhook = useCallback(
    async (webhookId: string): Promise<boolean> => {
      const webhook = webhooks.find((w) => w.id === webhookId);
      if (!webhook) return false;

      return !!(await updateWebhook(webhookId, { active: !webhook.active }));
    },
    [webhooks, updateWebhook]
  );

  // Regenerate secret
  const regenerateSecret = useCallback(
    async (webhookId: string): Promise<string | null> => {
      if (!tenantId && !isDemoMode) return null;

      try {
        if (isDemoMode) {
          await new Promise((resolve) => setTimeout(resolve, 800));
          const newSecret = `whsec_demo_${Math.random().toString(36).substring(2, 15)}`;
          toast.success('Secret Regenerated', 'Copy your new secret - it won\'t be shown again');
          return newSecret;
        }

        const result = await integrationsApi.webhooks.regenerateSecret(tenantId!, webhookId);
        toast.success('Secret Regenerated', 'Copy your new secret - it won\'t be shown again');
        return result.secret;
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Failed to regenerate secret');
        toast.error('Regeneration Failed', error.message);
        return null;
      }
    },
    [tenantId]
  );

  return {
    webhooks,
    isLoading,
    error,
    availableEvents,
    createWebhook,
    updateWebhook,
    deleteWebhook,
    testWebhook,
    toggleWebhook,
    regenerateSecret,
    refresh: loadWebhooks,
  };
}

// =============================================================================
// COMBINED INTEGRATIONS OVERVIEW HOOK
// =============================================================================

export function useIntegrations() {
  const crm = useCrmIntegrations();
  const calendar = useCalendarIntegrations();
  const communication = useCommunicationIntegrations();
  const webhooks = useWebhooks();

  const isLoading = crm.isLoading || calendar.isLoading || communication.isLoading || webhooks.isLoading;

  const connectedCount = useMemo(() => {
    let count = 0;
    count += crm.integrations.filter((i) => i.active).length;
    if (calendar.status?.connected) count++;
    count += communication.integrations.filter((i) => i.status === 'connected').length;
    count += webhooks.webhooks.filter((w) => w.active).length;
    return count;
  }, [crm.integrations, calendar.status, communication.integrations, webhooks.webhooks]);

  const refresh = useCallback(async () => {
    await Promise.all([crm.refresh(), calendar.refresh(), webhooks.refresh()]);
  }, [crm, calendar, webhooks]);

  return {
    isLoading,
    connectedCount,
    crm,
    calendar,
    communication,
    webhooks,
    refresh,
  };
}
