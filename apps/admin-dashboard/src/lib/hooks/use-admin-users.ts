'use client';

import { useState, useEffect, useCallback } from 'react';
import { apiClient, isDemoMode } from '../api/client';
import { toast } from './use-toast';
import { getUserErrorMessage } from '../error-utils';
import type { User, PaginatedResponse, UserRole } from '@/types';

// Demo users
const demoUsers: (User & { tenantName?: string })[] = [
  {
    id: '1',
    email: 'owner@wellness-spa.com',
    name: 'Sarah Johnson',
    role: 'business_owner',
    tenantId: '1',
    tenantName: 'Wellness Spa Center',
    active: true,
    mfaEnabled: true,
    lastLogin: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    createdAt: '2024-06-15T10:00:00Z',
    updatedAt: new Date().toISOString(),
  },
  {
    id: '2',
    email: 'staff@wellness-spa.com',
    name: 'Mike Chen',
    role: 'business_staff',
    tenantId: '1',
    tenantName: 'Wellness Spa Center',
    active: true,
    mfaEnabled: false,
    lastLogin: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
    createdAt: '2024-07-01T09:00:00Z',
    updatedAt: new Date().toISOString(),
  },
  {
    id: '3',
    email: 'dr.smith@downtown-dental.com',
    name: 'Dr. Emily Smith',
    role: 'business_owner',
    tenantId: '2',
    tenantName: 'Downtown Dental',
    active: true,
    mfaEnabled: true,
    lastLogin: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
    createdAt: '2024-08-20T14:30:00Z',
    updatedAt: new Date().toISOString(),
  },
  {
    id: '4',
    email: 'owner@elite-fitness.com',
    name: 'James Wilson',
    role: 'business_owner',
    tenantId: '3',
    tenantName: 'Elite Fitness Studio',
    active: true,
    mfaEnabled: false,
    lastLogin: new Date(Date.now() - 1 * 60 * 60 * 1000).toISOString(),
    createdAt: '2024-12-01T09:15:00Z',
    updatedAt: new Date().toISOString(),
  },
  {
    id: '5',
    email: 'inactive@example.com',
    name: 'Deactivated User',
    role: 'business_staff',
    tenantId: '5',
    tenantName: 'Suspended Business',
    active: false,
    mfaEnabled: false,
    lastLogin: '2024-10-15T08:00:00Z',
    createdAt: '2024-03-05T08:20:00Z',
    updatedAt: new Date().toISOString(),
  },
];

interface UseAdminUsersParams {
  page?: number;
  limit?: number;
  search?: string;
  role?: string;
  tenantId?: string;
}

export function useAdminUsers(params: UseAdminUsersParams = {}) {
  const { page = 1, limit = 10, search = '', role = '', tenantId = '' } = params;
  const [users, setUsers] = useState<(User & { tenantName?: string })[]>([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, limit: 10, totalPages: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchUsers = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    if (isDemoMode) {
      await new Promise((resolve) => setTimeout(resolve, 300));

      let filtered = [...demoUsers];
      if (search) {
        const s = search.toLowerCase();
        filtered = filtered.filter(
          (u) =>
            u.name.toLowerCase().includes(s) ||
            u.email.toLowerCase().includes(s) ||
            u.tenantName?.toLowerCase().includes(s),
        );
      }
      if (role) {
        filtered = filtered.filter((u) => u.role === role);
      }
      if (tenantId) {
        filtered = filtered.filter((u) => u.tenantId === tenantId);
      }

      const start = (page - 1) * limit;
      const paginated = filtered.slice(start, start + limit);

      setUsers(paginated);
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
      const data = await apiClient.get<PaginatedResponse<User & { tenantName?: string }>>(
        '/api/v1/admin/users',
        {
          page,
          limit,
          search: search || undefined,
          role: role || undefined,
          tenantId: tenantId || undefined,
        },
      );
      setUsers(data.data);
      setMeta(data.meta);
    } catch (err) {
      const message = getUserErrorMessage(err, 'load');
      setError(message);
      toast.error('Error', message);
    } finally {
      setIsLoading(false);
    }
  }, [page, limit, search, role, tenantId]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const deactivateUser = useCallback(
    async (id: string) => {
      try {
        if (isDemoMode) {
          setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, active: false } : u)));
          toast.success('User deactivated successfully');
          return;
        }
        await apiClient.patch(`/api/v1/admin/users/${id}/deactivate`);
        await fetchUsers();
        toast.success('User deactivated successfully');
      } catch (err) {
        const message = getUserErrorMessage(err, 'deactivate');
        toast.error('Error', message);
        throw err;
      }
    },
    [fetchUsers],
  );

  const activateUser = useCallback(
    async (id: string) => {
      try {
        if (isDemoMode) {
          setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, active: true } : u)));
          toast.success('User activated successfully');
          return;
        }
        await apiClient.patch(`/api/v1/admin/users/${id}/activate`);
        await fetchUsers();
        toast.success('User activated successfully');
      } catch (err) {
        const message = getUserErrorMessage(err, 'activate');
        toast.error('Error', message);
        throw err;
      }
    },
    [fetchUsers],
  );

  const createUser = useCallback(
    async (userData: CreateUserInput) => {
      try {
        if (isDemoMode) {
          const newUser: User & { tenantName?: string } = {
            id: `demo-${Date.now()}`,
            email: userData.email,
            name: userData.name || userData.email.split('@')[0],
            role: userData.role as UserRole,
            tenantId: userData.tenantId || null,
            tenantName: userData.tenantId ? 'Demo Tenant' : undefined,
            active: true,
            mfaEnabled: false,
            lastLogin: null,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
          setUsers((prev) => [newUser, ...prev]);
          toast.success('User created successfully');
          return newUser;
        }

        // Determine endpoint based on whether it's a platform or tenant user
        const endpoint = userData.tenantId
          ? `/api/v1/admin/users/tenant/${userData.tenantId}`
          : '/api/v1/admin/users';

        const response = await apiClient.post<User>(endpoint, {
          email: userData.email,
          password: userData.password,
          role: userData.role,
          name: userData.name,
        });

        await fetchUsers();
        toast.success('User created successfully');
        return response;
      } catch (err) {
        const message = getUserErrorMessage(err, 'create');
        toast.error('Error', message);
        throw err;
      }
    },
    [fetchUsers],
  );

  const updateUser = useCallback(
    async (id: string, userData: UpdateUserInput) => {
      try {
        if (isDemoMode) {
          setUsers((prev) =>
            prev.map((u) => {
              if (u.id !== id) return u;
              return {
                ...u,
                ...userData,
                role: (userData.role as UserRole) || u.role,
                updatedAt: new Date().toISOString(),
              };
            }),
          );
          toast.success('User updated successfully');
          return;
        }

        await apiClient.put(`/api/v1/admin/users/${id}`, userData);
        await fetchUsers();
        toast.success('User updated successfully');
      } catch (err) {
        const message = getUserErrorMessage(err, 'update');
        toast.error('Error', message);
        throw err;
      }
    },
    [fetchUsers],
  );

  return {
    users,
    meta,
    isLoading,
    error,
    refetch: fetchUsers,
    createUser,
    updateUser,
    deactivateUser,
    activateUser,
  };
}

// Types for user creation/update
export interface CreateUserInput {
  email: string;
  password: string;
  role: string;
  name?: string;
  tenantId?: string;
}

export interface UpdateUserInput {
  email?: string;
  password?: string;
  role?: string;
  name?: string;
  active?: boolean;
}

// Role definitions for the UI
export const PLATFORM_ROLES = [
  {
    value: 'platform_owner',
    label: 'Platform Owner',
    description: 'Full platform access',
    level: 100,
  },
  { value: 'admin_support', label: 'Admin Support', description: 'Customer support', level: 80 },
  {
    value: 'admin_operations',
    label: 'Admin Operations',
    description: 'Tenant management',
    level: 80,
  },
  {
    value: 'admin_finance',
    label: 'Admin Finance',
    description: 'Billing & subscriptions',
    level: 80,
  },
  {
    value: 'admin_technical',
    label: 'Admin Technical',
    description: 'Technical access',
    level: 80,
  },
] as const;

export const TENANT_ROLES = [
  {
    value: 'business_owner',
    label: 'Business Owner',
    description: 'Full tenant access',
    level: 60,
  },
  {
    value: 'staff_manager',
    label: 'Staff Manager',
    description: 'Manage staff & AI config',
    level: 40,
  },
  {
    value: 'staff_receptionist',
    label: 'Staff Receptionist',
    description: 'Calls & bookings',
    level: 20,
  },
  { value: 'staff_sales', label: 'Staff Sales', description: 'Leads & orders', level: 20 },
  { value: 'staff_viewer', label: 'Staff Viewer', description: 'Read-only access', level: 10 },
] as const;

export const ALL_ROLES = [...PLATFORM_ROLES, ...TENANT_ROLES];
