'use client';

import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { authApi } from '../api/auth';
import { apiClient } from '../api/client';
import type {
  User,
  Tenant,
  LoginInput,
  RegisterInput,
  MfaSetupResponse,
  MfaVerifyResponse,
} from '@/types';

interface AuthState {
  user: User | null;
  tenant: Tenant | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  authError: string | null;
  mfaPending: boolean;
  mfaChallengeToken: string | null;
}

interface AuthContextValue extends AuthState {
  login: (credentials: LoginInput) => Promise<{ requiresMfa: boolean; challengeToken?: string }>;
  register: (data: RegisterInput) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;

  // MFA methods
  verifyMfaChallenge: (code: string) => Promise<void>;
  useMfaRecoveryCode: (code: string) => Promise<void>;
  setupMfa: () => Promise<MfaSetupResponse>;
  verifyMfaSetup: (code: string) => Promise<MfaVerifyResponse>;
  disableMfa: (code: string) => Promise<void>;

  // Password methods
  requestPasswordReset: (email: string) => Promise<void>;
  resetPassword: (token: string, password: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [state, setState] = useState<AuthState>({
    user: null,
    tenant: null,
    isAuthenticated: false,
    isLoading: true,
    authError: null,
    mfaPending: false,
    mfaChallengeToken: null,
  });

  // Track client-side mounting to avoid SSR/hydration issues
  useEffect(() => {
    setMounted(true);
  }, []);

  // Check for existing session on mount via silent refresh (only after client-side mounting)
  useEffect(() => {
    if (!mounted) return;

    const initAuth = async () => {
      try {
        // Attempt silent refresh - the httpOnly cookie is sent automatically
        const refreshed = await apiClient.refreshAccessToken();
        if (!refreshed) {
          setState((prev) => ({ ...prev, isLoading: false }));
          return;
        }

        const { user, tenant } = await authApi.me();
        setState({
          user,
          tenant,
          isAuthenticated: true,
          isLoading: false,
          authError: null,
          mfaPending: false,
          mfaChallengeToken: null,
        });
      } catch {
        apiClient.setAccessToken(null);
        setState((prev) => ({ ...prev, isLoading: false, authError: 'Session expired' }));
      }
    };

    initAuth();
  }, [mounted]);

  const login = useCallback(
    async (credentials: LoginInput): Promise<{ requiresMfa: boolean; challengeToken?: string }> => {
      const response = await authApi.login(credentials);

      // Check if MFA is required (using type guard)
      if ('mfaRequired' in response && response.mfaRequired) {
        setState((prev) => ({
          ...prev,
          mfaPending: true,
          mfaChallengeToken: response.challengeToken,
        }));
        return { requiresMfa: true, challengeToken: response.challengeToken };
      }

      // At this point, response is AuthResponse
      const authResponse = response as {
        accessToken: string;
        user: User;
        tenant: Tenant | null;
      };

      // Store access token in memory (refresh token is in httpOnly cookie)
      apiClient.setAccessToken(authResponse.accessToken);

      setState({
        user: authResponse.user,
        tenant: authResponse.tenant,
        isAuthenticated: true,
        isLoading: false,
        authError: null,
        mfaPending: false,
        mfaChallengeToken: null,
      });

      return { requiresMfa: false };
    },
    [],
  );

  const verifyMfaChallenge = useCallback(
    async (code: string) => {
      if (!state.mfaChallengeToken) {
        throw new Error('No MFA challenge pending');
      }

      const response = await authApi.mfa.verifyChallenge(state.mfaChallengeToken, code);

      apiClient.setAccessToken(response.accessToken);

      setState({
        user: response.user,
        tenant: response.tenant,
        isAuthenticated: true,
        isLoading: false,
        authError: null,
        mfaPending: false,
        mfaChallengeToken: null,
      });
    },
    [state.mfaChallengeToken],
  );

  const useMfaRecoveryCode = useCallback(
    async (code: string) => {
      if (!state.mfaChallengeToken) {
        throw new Error('No MFA challenge pending');
      }

      const response = await authApi.mfa.useRecoveryCode(state.mfaChallengeToken, code);

      apiClient.setAccessToken(response.accessToken);

      setState({
        user: response.user,
        tenant: response.tenant,
        isAuthenticated: true,
        isLoading: false,
        authError: null,
        mfaPending: false,
        mfaChallengeToken: null,
      });
    },
    [state.mfaChallengeToken],
  );

  const register = useCallback(async (data: RegisterInput) => {
    const response = await authApi.register(data);

    apiClient.setAccessToken(response.accessToken);

    setState({
      user: response.user,
      tenant: response.tenant,
      isAuthenticated: true,
      isLoading: false,
      authError: null,
      mfaPending: false,
      mfaChallengeToken: null,
    });
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Ignore logout errors
    }

    apiClient.setAccessToken(null);

    setState({
      user: null,
      tenant: null,
      isAuthenticated: false,
      isLoading: false,
      authError: null,
      mfaPending: false,
      mfaChallengeToken: null,
    });

    router.push('/login');
  }, [router]);

  const refreshUser = useCallback(async () => {
    try {
      const { user, tenant } = await authApi.me();
      setState((prev) => ({ ...prev, user, tenant }));
    } catch {
      apiClient.setAccessToken(null);
      setState({
        user: null,
        tenant: null,
        isAuthenticated: false,
        isLoading: false,
        authError: null,
        mfaPending: false,
        mfaChallengeToken: null,
      });
    }
  }, []);

  const setupMfa = useCallback(async (): Promise<MfaSetupResponse> => {
    return authApi.mfa.setup();
  }, []);

  const verifyMfaSetup = useCallback(async (code: string): Promise<MfaVerifyResponse> => {
    return authApi.mfa.verifySetup(code);
  }, []);

  const disableMfa = useCallback(
    async (code: string) => {
      await authApi.mfa.disable({ totpCode: code, useRecoveryCode: false });
      await refreshUser();
    },
    [refreshUser],
  );

  const requestPasswordReset = useCallback(async (email: string) => {
    await authApi.forgotPassword(email);
  }, []);

  const resetPassword = useCallback(async (token: string, password: string) => {
    await authApi.resetPassword(token, password);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      ...state,
      login,
      register,
      logout,
      refreshUser,
      verifyMfaChallenge,
      useMfaRecoveryCode,
      setupMfa,
      verifyMfaSetup,
      disableMfa,
      requestPasswordReset,
      resetPassword,
    }),
    [
      state,
      login,
      register,
      logout,
      refreshUser,
      verifyMfaChallenge,
      useMfaRecoveryCode,
      setupMfa,
      verifyMfaSetup,
      disableMfa,
      requestPasswordReset,
      resetPassword,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// Default context value for SSR/when outside AuthProvider
const defaultAuthContextValue: AuthContextValue = {
  user: null,
  tenant: null,
  isAuthenticated: false,
  isLoading: true,
  authError: null,
  mfaPending: false,
  mfaChallengeToken: null,
  login: async () => ({ requiresMfa: false }),
  register: async () => {
    throw new Error('AuthProvider not initialized');
  },
  logout: async () => {
    throw new Error('AuthProvider not initialized');
  },
  refreshUser: async () => {
    throw new Error('AuthProvider not initialized');
  },
  verifyMfaChallenge: async () => {
    throw new Error('AuthProvider not initialized');
  },
  useMfaRecoveryCode: async () => {
    throw new Error('AuthProvider not initialized');
  },
  setupMfa: async () => ({ secret: '', qrCodeDataUrl: '', otpauthUrl: '' }),
  verifyMfaSetup: async () => ({ enabled: false, recoveryCodes: [], message: '' }),
  disableMfa: async () => {
    throw new Error('AuthProvider not initialized');
  },
  requestPasswordReset: async () => {
    throw new Error('AuthProvider not initialized');
  },
  resetPassword: async () => {
    throw new Error('AuthProvider not initialized');
  },
};

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  // Return default context during SSR or when outside AuthProvider
  if (!context) {
    return defaultAuthContextValue;
  }
  return context;
}

// HOC for protected routes
export function withAuth<P extends object>(Component: React.ComponentType<P>) {
  return function ProtectedComponent(props: P) {
    const { isAuthenticated, isLoading } = useAuth();
    const router = useRouter();

    useEffect(() => {
      if (!isLoading && !isAuthenticated) {
        router.push('/login');
      }
    }, [isAuthenticated, isLoading, router]);

    if (isLoading) {
      return (
        <div className="flex h-screen items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      );
    }

    if (!isAuthenticated) {
      return null;
    }

    return <Component {...props} />;
  };
}

// Mock auth data for demo mode
const demoAuthData: AuthContextValue = {
  user: {
    id: 'demo-user',
    email: 'demo@vecterai.com',
    role: 'business_owner',
    tenantId: 'demo-tenant',
    name: 'Demo User',
    active: true,
    lastLogin: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  tenant: {
    id: 'demo-tenant',
    name: 'Demo Business',
    subdomain: 'demo',
    industryId: null,
    phoneNumber: '+1234567890',
    whatsappNumber: null,
    settings: {},
    active: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  isAuthenticated: true,
  isLoading: false,
  authError: null,
  mfaPending: false,
  mfaChallengeToken: null,
  login: async () => ({ requiresMfa: false }),
  register: async () => { /* context default */ },
  logout: async () => { /* context default */ },
  refreshUser: async () => { /* context default */ },
  verifyMfaChallenge: async () => { /* context default */ },
  useMfaRecoveryCode: async () => { /* context default */ },
  setupMfa: async () => ({ secret: '', qrCodeDataUrl: '', otpauthUrl: '' }),
  verifyMfaSetup: async () => ({ enabled: false, recoveryCodes: [], message: '' }),
  disableMfa: async () => { /* context default */ },
  requestPasswordReset: async () => { /* context default */ },
  resetPassword: async () => { /* context default */ },
};

// Hook for requiring auth (redirects if not authenticated)
export function useRequireAuth() {
  const auth = useAuth();
  const router = useRouter();
  const isDemoMode = process.env.NEXT_PUBLIC_DEMO_MODE === 'true' && process.env.NODE_ENV !== 'production';

  useEffect(() => {
    if (isDemoMode) return;
    if (!auth.isLoading && (!auth.isAuthenticated || auth.authError)) {
      router.push('/login');
    }
  }, [isDemoMode, auth.isLoading, auth.isAuthenticated, auth.authError, router]);

  // Development bypass: return mock auth data in demo mode (never in production)
  if (isDemoMode) {
    return demoAuthData;
  }

  return auth;
}

// Hook for getting current tenant ID
export function useTenantId(): string | null {
  const { tenant } = useAuth();

  // Development bypass: return demo tenant ID in demo mode (never in production)
  if (process.env.NEXT_PUBLIC_DEMO_MODE === 'true' && process.env.NODE_ENV !== 'production') {
    return 'demo-tenant';
  }

  return tenant?.id ?? null;
}
