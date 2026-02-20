'use client';

import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { apiClient, isDemoMode } from '../api/client';
import type { User } from '@/types';

interface AdminAuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

interface AdminAuthContextValue extends AdminAuthState {
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

// Demo admin user
const demoAdminUser: User = {
  id: 'admin-demo-user',
  email: 'admin@vecterai.com',
  name: 'Platform Admin',
  role: 'platform_admin',
  tenantId: null,
  active: true,
  mfaEnabled: false,
  lastLogin: new Date().toISOString(),
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: new Date().toISOString(),
};

export function AdminAuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [state, setState] = useState<AdminAuthState>({
    user: null,
    isAuthenticated: false,
    isLoading: true,
  });

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;

    const initAuth = async () => {
      // Demo mode: auto-authenticate
      if (isDemoMode) {
        setState({
          user: demoAdminUser,
          isAuthenticated: true,
          isLoading: false,
        });
        return;
      }

      try {
        const refreshed = await apiClient.refreshAccessToken();
        if (!refreshed) {
          setState((prev) => ({ ...prev, isLoading: false }));
          return;
        }

        const { user } = await apiClient.get<{ user: User }>('/api/v1/auth/me');

        // Verify user has admin privileges (platform_admin or platform_owner)
        if (user.role !== 'platform_admin' && user.role !== 'platform_owner') {
          apiClient.setAccessToken(null);
          setState((prev) => ({ ...prev, isLoading: false }));
          return;
        }

        setState({
          user,
          isAuthenticated: true,
          isLoading: false,
        });
      } catch {
        apiClient.setAccessToken(null);
        setState((prev) => ({ ...prev, isLoading: false }));
      }
    };

    initAuth();
  }, [mounted]);

  const login = useCallback(async (email: string, password: string) => {
    if (isDemoMode) {
      setState({
        user: demoAdminUser,
        isAuthenticated: true,
        isLoading: false,
      });
      return;
    }

    const response = await apiClient.post<{ accessToken: string; user: User }>(
      '/api/v1/auth/login',
      {
        email,
        password,
      },
    );

    if (response.user.role !== 'platform_admin' && response.user.role !== 'platform_owner') {
      throw new Error('Access denied. Platform admin privileges required.');
    }

    apiClient.setAccessToken(response.accessToken);
    setState({
      user: response.user,
      isAuthenticated: true,
      isLoading: false,
    });
  }, []);

  const logout = useCallback(async () => {
    if (!isDemoMode) {
      try {
        await apiClient.post('/api/v1/auth/logout');
      } catch {
        // Ignore logout errors
      }
    }

    apiClient.setAccessToken(null);
    setState({
      user: null,
      isAuthenticated: false,
      isLoading: false,
    });
    router.push('/login');
  }, [router]);

  const value = useMemo<AdminAuthContextValue>(
    () => ({
      ...state,
      login,
      logout,
    }),
    [state, login, logout],
  );

  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
}

const defaultAuthContext: AdminAuthContextValue = {
  user: null,
  isAuthenticated: false,
  isLoading: true,
  login: async () => {
    throw new Error('AdminAuthProvider not initialized');
  },
  logout: async () => {
    throw new Error('AdminAuthProvider not initialized');
  },
};

export function useAdminAuth(): AdminAuthContextValue {
  const context = useContext(AdminAuthContext);
  if (!context) {
    return defaultAuthContext;
  }
  return context;
}

export function useRequireAdminAuth() {
  const auth = useAdminAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isDemoMode && !auth.isLoading && !auth.isAuthenticated) {
      router.push('/login');
    }
  }, [auth.isLoading, auth.isAuthenticated, router]);

  if (isDemoMode) {
    return {
      ...auth,
      user: demoAdminUser,
      isAuthenticated: true,
      isLoading: false,
    };
  }

  return auth;
}
