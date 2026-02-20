'use client';

import { useState, useEffect, useCallback } from 'react';
import { apiClient, isDemoMode } from '../api/client';
import { toast } from './use-toast';
import { getTenantErrorMessage } from '../error-utils';
import type { Tenant, PaginatedResponse } from '@/types';

export type DeploymentStatusFilter = '' | 'draft' | 'qa_ready' | 'preview' | 'live';

// Demo tenants
const demoTenants: Tenant[] = [
  {
    id: '1',
    name: 'Wellness Spa Center',
    subdomain: 'wellness-spa',
    industryId: 'spa',
    subscriptionTier: 'professional',
    subscriptionStatus: 'active',
    phoneNumber: '+1234567890',
    whatsappNumber: '+1234567890',
    settings: {},
    active: true,
    stripeCustomerId: 'cus_demo1',
    stripeSubscriptionId: 'sub_demo1',
    createdAt: '2024-06-15T10:00:00Z',
    updatedAt: new Date().toISOString(),
    _count: { users: 4, customers: 156, appointments: 892 },
  },
  {
    id: '2',
    name: 'Downtown Dental',
    subdomain: 'downtown-dental',
    industryId: 'dental',
    subscriptionTier: 'starter',
    subscriptionStatus: 'active',
    phoneNumber: '+1234567891',
    whatsappNumber: null,
    settings: {},
    active: true,
    stripeCustomerId: 'cus_demo2',
    stripeSubscriptionId: 'sub_demo2',
    createdAt: '2024-08-20T14:30:00Z',
    updatedAt: new Date().toISOString(),
    _count: { users: 2, customers: 78, appointments: 234 },
  },
  {
    id: '3',
    name: 'Elite Fitness Studio',
    subdomain: 'elite-fitness',
    industryId: 'fitness',
    subscriptionTier: 'professional',
    subscriptionStatus: 'trialing',
    phoneNumber: '+1234567892',
    whatsappNumber: null,
    settings: {},
    active: true,
    stripeCustomerId: 'cus_demo3',
    stripeSubscriptionId: 'sub_demo3',
    createdAt: '2024-12-01T09:15:00Z',
    updatedAt: new Date().toISOString(),
    _count: { users: 3, customers: 245, appointments: 512 },
  },
  {
    id: '4',
    name: 'City Hair Salon',
    subdomain: 'city-hair',
    industryId: 'salon',
    subscriptionTier: 'starter',
    subscriptionStatus: 'past_due',
    phoneNumber: '+1234567893',
    whatsappNumber: null,
    settings: {},
    active: true,
    stripeCustomerId: 'cus_demo4',
    stripeSubscriptionId: 'sub_demo4',
    createdAt: '2024-09-10T11:45:00Z',
    updatedAt: new Date().toISOString(),
    _count: { users: 2, customers: 189, appointments: 678 },
  },
  {
    id: '5',
    name: 'Suspended Business',
    subdomain: 'suspended-biz',
    industryId: 'other',
    subscriptionTier: 'starter',
    subscriptionStatus: 'canceled',
    phoneNumber: '+1234567894',
    whatsappNumber: null,
    settings: {},
    active: false,
    stripeCustomerId: 'cus_demo5',
    stripeSubscriptionId: null,
    createdAt: '2024-03-05T08:20:00Z',
    updatedAt: new Date().toISOString(),
    _count: { users: 1, customers: 45, appointments: 123 },
  },
];

interface UseTenantParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  deploymentStatus?: DeploymentStatusFilter;
}

export function useTenants(params: UseTenantParams = {}) {
  const { page = 1, limit = 10, search = '', status = '', deploymentStatus = '' } = params;
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, limit: 10, totalPages: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchTenants = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    if (isDemoMode) {
      await new Promise((resolve) => setTimeout(resolve, 300));

      let filtered = [...demoTenants];
      if (search) {
        const s = search.toLowerCase();
        filtered = filtered.filter(
          (t) => t.name.toLowerCase().includes(s) || t.subdomain?.toLowerCase().includes(s),
        );
      }
      if (status === 'active') {
        filtered = filtered.filter((t) => t.active);
      } else if (status === 'inactive') {
        filtered = filtered.filter((t) => !t.active);
      }
      if (deploymentStatus) {
        filtered = filtered.filter(
          (t) => (t.settings as Record<string, unknown>)?.deploymentStatus === deploymentStatus,
        );
      }

      const start = (page - 1) * limit;
      const paginated = filtered.slice(start, start + limit);

      setTenants(paginated);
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
      const data = await apiClient.get<PaginatedResponse<Tenant>>('/api/v1/admin/tenants', {
        page,
        limit,
        search: search || undefined,
        status: status || undefined,
        deploymentStatus: deploymentStatus || undefined,
      });
      setTenants(data.data);
      setMeta(data.meta);
    } catch (err) {
      const message = getTenantErrorMessage(err, 'load');
      setError(message);
      toast.error('Error', message);
    } finally {
      setIsLoading(false);
    }
  }, [page, limit, search, status, deploymentStatus]);

  useEffect(() => {
    fetchTenants();
  }, [fetchTenants]);

  const suspendTenant = useCallback(
    async (id: string) => {
      try {
        if (isDemoMode) {
          setTenants((prev) => prev.map((t) => (t.id === id ? { ...t, active: false } : t)));
          toast.success('Tenant suspended successfully');
          return;
        }
        await apiClient.patch(`/api/v1/admin/tenants/${id}/suspend`);
        await fetchTenants();
        toast.success('Tenant suspended successfully');
      } catch (err) {
        const message = getTenantErrorMessage(err, 'suspend');
        toast.error('Error', message);
        throw err;
      }
    },
    [fetchTenants],
  );

  const activateTenant = useCallback(
    async (id: string) => {
      try {
        if (isDemoMode) {
          setTenants((prev) => prev.map((t) => (t.id === id ? { ...t, active: true } : t)));
          toast.success('Tenant activated successfully');
          return;
        }
        await apiClient.patch(`/api/v1/admin/tenants/${id}/activate`);
        await fetchTenants();
        toast.success('Tenant activated successfully');
      } catch (err) {
        const message = getTenantErrorMessage(err, 'activate');
        toast.error('Error', message);
        throw err;
      }
    },
    [fetchTenants],
  );

  return {
    tenants,
    meta,
    isLoading,
    error,
    refetch: fetchTenants,
    suspendTenant,
    activateTenant,
  };
}

export function useTenant(id: string) {
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchTenant = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    if (isDemoMode) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      const found = demoTenants.find((t) => t.id === id);
      setTenant(found || null);
      if (!found) {
        toast.error('Error', 'Tenant not found');
      }
      setIsLoading(false);
      return;
    }

    try {
      const data = await apiClient.get<Tenant>(`/api/v1/admin/tenants/${id}`);
      setTenant(data);
    } catch (err) {
      const message = getTenantErrorMessage(err, 'load');
      setError(message);
      toast.error('Error', message);
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchTenant();
  }, [fetchTenant]);

  return { tenant, isLoading, error, refetch: fetchTenant };
}
