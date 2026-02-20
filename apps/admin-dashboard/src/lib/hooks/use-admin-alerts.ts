'use client';

import { useState, useEffect, useCallback } from 'react';
import { apiClient, isDemoMode } from '../api/client';

export interface AlertItem {
  id: string;
  type: 'usage_limit' | 'suspended_ai' | 'api_error' | 'past_due';
  severity: 'warning' | 'error' | 'info';
  title: string;
  description: string;
  tenantId?: string;
  tenantName?: string;
  createdAt: string;
}

export interface AdminAlerts {
  alerts: AlertItem[];
  summary: {
    total: number;
    warnings: number;
    errors: number;
  };
}

// Demo data
const demoAlerts: AdminAlerts = {
  alerts: [
    {
      id: 'suspended-1',
      type: 'suspended_ai',
      severity: 'error',
      title: 'AI Suspended',
      description: 'AI services paused due to payment failure',
      tenantId: 'tenant-1',
      tenantName: 'ABC Dental Clinic',
      createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: 'usage-2',
      type: 'usage_limit',
      severity: 'error',
      title: 'Usage Limit Exceeded',
      description: '105% of monthly token limit used',
      tenantId: 'tenant-2',
      tenantName: 'Elite Fitness Studio',
      createdAt: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: 'usage-3',
      type: 'usage_limit',
      severity: 'warning',
      title: 'Near Usage Limit',
      description: '87% of monthly token limit used',
      tenantId: 'tenant-3',
      tenantName: 'Wellness Spa Center',
      createdAt: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: 'past-due-4',
      type: 'past_due',
      severity: 'warning',
      title: 'Past Due Subscription',
      description: 'Subscription payment is past due',
      tenantId: 'tenant-4',
      tenantName: 'Metro Hair Salon',
      createdAt: new Date(Date.now() - 8 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: 'usage-5',
      type: 'usage_limit',
      severity: 'warning',
      title: 'Near Usage Limit',
      description: '82% of monthly token limit used',
      tenantId: 'tenant-5',
      tenantName: 'Downtown Dental',
      createdAt: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(),
    },
  ],
  summary: {
    total: 5,
    warnings: 3,
    errors: 2,
  },
};

export function useAdminAlerts(refreshInterval = 60000) {
  const [data, setData] = useState<AdminAlerts | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAlerts = useCallback(async () => {
    if (isDemoMode) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      setData(demoAlerts);
      setIsLoading(false);
      return;
    }

    try {
      const response = await apiClient.get<AdminAlerts>('/api/v1/admin/alerts');
      setData(response);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load alerts');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAlerts();
    const interval = setInterval(fetchAlerts, refreshInterval);
    return () => clearInterval(interval);
  }, [fetchAlerts, refreshInterval]);

  return { data, isLoading, error, refresh: fetchAlerts };
}
