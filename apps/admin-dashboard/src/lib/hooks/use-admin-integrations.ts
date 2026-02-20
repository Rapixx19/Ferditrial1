'use client';

import { useState, useEffect, useCallback } from 'react';
import { apiClient, isDemoMode } from '../api/client';

export type IntegrationStatus = 'connected' | 'degraded' | 'disconnected' | 'unknown';

export interface IntegrationHealth {
  name: string;
  status: IntegrationStatus;
  lastCheck: string;
  latency?: number;
  error?: string;
  details?: Record<string, unknown>;
}

export interface DatabaseStatus {
  status: IntegrationStatus;
  connectionPoolSize: number;
  activeConnections: number;
  latency: number;
  version: string;
}

export interface VapiStatus {
  status: IntegrationStatus;
  accountBalance?: number;
  activeAssistants: number;
  phoneNumbersInUse: number;
  lastApiCall: string;
}

export interface ExternalService {
  name: string;
  status: IntegrationStatus;
  latency: number;
  lastCheck: string;
  details?: Record<string, unknown>;
}

export interface CrmIntegration {
  provider: 'hubspot' | 'salesforce' | 'pipedrive';
  status: IntegrationStatus;
  connectedTenants: number;
  lastSync: string;
  syncErrors: number;
}

export interface CalendarIntegration {
  provider: 'google' | 'microsoft' | 'apple';
  status: IntegrationStatus;
  connectedTenants: number;
  lastSync: string;
  syncErrors: number;
}

export interface IntegrationsData {
  database: DatabaseStatus;
  vapi: VapiStatus;
  externalServices: ExternalService[];
  crmIntegrations: CrmIntegration[];
  calendarIntegrations: CalendarIntegration[];
  lastUpdated: string;
}

// Demo data
const demoIntegrationsData: IntegrationsData = {
  database: {
    status: 'connected',
    connectionPoolSize: 100,
    activeConnections: 25,
    latency: 12,
    version: 'PostgreSQL 15.4',
  },
  vapi: {
    status: 'connected',
    accountBalance: 2450.75,
    activeAssistants: 42,
    phoneNumbersInUse: 38,
    lastApiCall: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
  },
  externalServices: [
    {
      name: 'Redis',
      status: 'connected',
      latency: 3,
      lastCheck: new Date().toISOString(),
      details: { version: '7.2.0', memory: '256MB/512MB' },
    },
    {
      name: 'OpenAI',
      status: 'connected',
      latency: 450,
      lastCheck: new Date().toISOString(),
      details: { model: 'gpt-4', rateLimit: '500/min' },
    },
    {
      name: 'ElevenLabs',
      status: 'degraded',
      latency: 890,
      lastCheck: new Date().toISOString(),
      details: { message: 'Higher than normal latency' },
    },
    {
      name: 'Twilio',
      status: 'connected',
      latency: 150,
      lastCheck: new Date().toISOString(),
    },
    {
      name: 'SendGrid',
      status: 'connected',
      latency: 200,
      lastCheck: new Date().toISOString(),
    },
    {
      name: 'Stripe',
      status: 'connected',
      latency: 180,
      lastCheck: new Date().toISOString(),
    },
  ],
  crmIntegrations: [
    {
      provider: 'hubspot',
      status: 'connected',
      connectedTenants: 12,
      lastSync: new Date(Date.now() - 15 * 60 * 1000).toISOString(),
      syncErrors: 0,
    },
    {
      provider: 'salesforce',
      status: 'connected',
      connectedTenants: 5,
      lastSync: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
      syncErrors: 2,
    },
    {
      provider: 'pipedrive',
      status: 'disconnected',
      connectedTenants: 0,
      lastSync: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
      syncErrors: 0,
    },
  ],
  calendarIntegrations: [
    {
      provider: 'google',
      status: 'connected',
      connectedTenants: 28,
      lastSync: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
      syncErrors: 1,
    },
    {
      provider: 'microsoft',
      status: 'connected',
      connectedTenants: 8,
      lastSync: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
      syncErrors: 0,
    },
    {
      provider: 'apple',
      status: 'unknown',
      connectedTenants: 0,
      lastSync: '',
      syncErrors: 0,
    },
  ],
  lastUpdated: new Date().toISOString(),
};

export function useAdminIntegrations() {
  const [integrations, setIntegrations] = useState<IntegrationsData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchIntegrations = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    if (isDemoMode) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      setIntegrations({
        ...demoIntegrationsData,
        lastUpdated: new Date().toISOString(),
      });
      setIsLoading(false);
      return;
    }

    try {
      const data = await apiClient.get<IntegrationsData>('/api/v1/admin/integrations/status');
      setIntegrations(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load integrations status');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchIntegrations();
  }, [fetchIntegrations]);

  const testConnection = async (serviceName: string): Promise<{ success: boolean; latency?: number; error?: string }> => {
    if (isDemoMode) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      return { success: true, latency: Math.floor(Math.random() * 200) + 50 };
    }

    try {
      const result = await apiClient.post<{ success: boolean; latency?: number; error?: string }>(
        `/api/v1/admin/integrations/test/${serviceName}`
      );
      await fetchIntegrations();
      return result;
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Connection test failed' };
    }
  };

  const getOverallHealth = (): IntegrationStatus => {
    if (!integrations) return 'unknown';

    const statuses: IntegrationStatus[] = [
      integrations.database.status,
      integrations.vapi.status,
      ...integrations.externalServices.map((s) => s.status),
    ];

    if (statuses.some((s) => s === 'disconnected')) return 'disconnected';
    if (statuses.some((s) => s === 'degraded')) return 'degraded';
    if (statuses.every((s) => s === 'connected')) return 'connected';
    return 'unknown';
  };

  const getHealthySummary = () => {
    if (!integrations) return { healthy: 0, total: 0 };

    const allServices = [
      integrations.database.status,
      integrations.vapi.status,
      ...integrations.externalServices.map((s) => s.status),
    ];

    return {
      healthy: allServices.filter((s) => s === 'connected').length,
      total: allServices.length,
    };
  };

  return {
    integrations,
    isLoading,
    error,
    refetch: fetchIntegrations,
    testConnection,
    overallHealth: getOverallHealth(),
    healthySummary: getHealthySummary(),
  };
}
