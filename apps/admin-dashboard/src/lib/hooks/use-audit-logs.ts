'use client';

import { useState, useEffect, useCallback } from 'react';
import { apiClient, isDemoMode } from '../api/client';
import type { AuditLog, PaginatedResponse } from '@/types';

// Demo audit logs
const demoAuditLogs: AuditLog[] = [
  {
    id: '1',
    userId: '1',
    userName: 'Sarah Johnson',
    userEmail: 'owner@wellness-spa.com',
    tenantId: '1',
    tenantName: 'Wellness Spa Center',
    action: 'LOGIN',
    resource: 'auth',
    resourceId: null,
    details: { ip: '192.168.1.1' },
    ipAddress: '192.168.1.1',
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
    createdAt: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
  },
  {
    id: '2',
    userId: '3',
    userName: 'Dr. Emily Smith',
    userEmail: 'dr.smith@downtown-dental.com',
    tenantId: '2',
    tenantName: 'Downtown Dental',
    action: 'CREATE',
    resource: 'appointment',
    resourceId: 'appt-123',
    details: { customerName: 'John Doe', service: 'Dental Cleaning' },
    ipAddress: '10.0.0.15',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    createdAt: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
  },
  {
    id: '3',
    userId: 'admin-1',
    userName: 'Platform Admin',
    userEmail: 'admin@vecterai.com',
    tenantId: null,
    tenantName: undefined,
    action: 'SUSPEND',
    resource: 'tenant',
    resourceId: '5',
    details: { reason: 'Payment failure' },
    ipAddress: '203.0.113.50',
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
    createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: '4',
    userId: '4',
    userName: 'James Wilson',
    userEmail: 'owner@elite-fitness.com',
    tenantId: '3',
    tenantName: 'Elite Fitness Studio',
    action: 'UPDATE',
    resource: 'settings',
    resourceId: null,
    details: { changed: ['businessHours', 'notifications'] },
    ipAddress: '172.16.0.100',
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)',
    createdAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: '5',
    userId: '2',
    userName: 'Mike Chen',
    userEmail: 'staff@wellness-spa.com',
    tenantId: '1',
    tenantName: 'Wellness Spa Center',
    action: 'DELETE',
    resource: 'customer',
    resourceId: 'cust-456',
    details: { customerName: 'Jane Smith', reason: 'Customer request' },
    ipAddress: '192.168.1.50',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    createdAt: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(),
  },
];

interface UseAuditLogsParams {
  page?: number;
  limit?: number;
  action?: string;
  resource?: string;
  userId?: string;
  tenantId?: string;
  startDate?: string;
  endDate?: string;
}

export function useAuditLogs(params: UseAuditLogsParams = {}) {
  const { page = 1, limit = 20, action, resource, userId, tenantId, startDate, endDate } = params;
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, limit: 20, totalPages: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchLogs = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    if (isDemoMode) {
      await new Promise((resolve) => setTimeout(resolve, 300));

      let filtered = [...demoAuditLogs];
      if (action) {
        filtered = filtered.filter((l) => l.action === action);
      }
      if (resource) {
        filtered = filtered.filter((l) => l.resource === resource);
      }
      if (tenantId) {
        filtered = filtered.filter((l) => l.tenantId === tenantId);
      }

      const start = (page - 1) * limit;
      const paginated = filtered.slice(start, start + limit);

      setLogs(paginated);
      setMeta({
        total: filtered.length,
        page,
        limit,
        totalPages: Math.ceil(filtered.length / limit),
      });
      setIsLoading(false);
      return;
    }

    try {
      const data = await apiClient.get<PaginatedResponse<AuditLog>>('/api/v1/admin/audit-logs', {
        page,
        limit,
        action: action || undefined,
        resource: resource || undefined,
        userId: userId || undefined,
        tenantId: tenantId || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      setLogs(data.data);
      setMeta(data.meta);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load audit logs');
    } finally {
      setIsLoading(false);
    }
  }, [page, limit, action, resource, userId, tenantId, startDate, endDate]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const exportLogs = useCallback(
    async (format: 'csv' | 'json') => {
      if (isDemoMode) {
        // Create a simple export in demo mode
        const data =
          format === 'json'
            ? JSON.stringify(logs, null, 2)
            : logs
                .map(
                  (l) =>
                    `${l.createdAt},${l.action},${l.resource},${l.userName},${l.tenantName || 'N/A'}`,
                )
                .join('\n');

        const blob = new Blob([data], {
          type: format === 'json' ? 'application/json' : 'text/csv',
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `audit-logs.${format}`;
        a.click();
        URL.revokeObjectURL(url);
        return;
      }

      const blob = await apiClient.get<Blob>(`/api/v1/admin/audit-logs/export?format=${format}`);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `audit-logs.${format}`;
      a.click();
      URL.revokeObjectURL(url);
    },
    [logs],
  );

  return {
    logs,
    meta,
    isLoading,
    error,
    refetch: fetchLogs,
    exportLogs,
  };
}
