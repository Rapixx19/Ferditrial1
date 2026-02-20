import React from 'react';
import { renderHook, act, waitFor } from '@testing-library/react';
import { AuthProvider, useAuth, useTenantId } from '../use-auth';

// Mock next/navigation
const mockPush = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: jest.fn(),
    prefetch: jest.fn(),
  }),
}));

// Mock the auth API module
const mockLogin = jest.fn();
const mockRegister = jest.fn();
const mockLogout = jest.fn();
const mockMe = jest.fn();
const mockMfaVerifyChallenge = jest.fn();
const mockMfaUseRecoveryCode = jest.fn();
const mockMfaSetup = jest.fn();
const mockMfaVerifySetup = jest.fn();
const mockMfaDisable = jest.fn();
const mockForgotPassword = jest.fn();
const mockResetPassword = jest.fn();

jest.mock('../../api/auth', () => ({
  authApi: {
    login: (...args: unknown[]) => mockLogin(...args),
    register: (...args: unknown[]) => mockRegister(...args),
    logout: (...args: unknown[]) => mockLogout(...args),
    me: (...args: unknown[]) => mockMe(...args),
    forgotPassword: (...args: unknown[]) => mockForgotPassword(...args),
    resetPassword: (...args: unknown[]) => mockResetPassword(...args),
    mfa: {
      verifyChallenge: (...args: unknown[]) => mockMfaVerifyChallenge(...args),
      useRecoveryCode: (...args: unknown[]) => mockMfaUseRecoveryCode(...args),
      setup: (...args: unknown[]) => mockMfaSetup(...args),
      verifySetup: (...args: unknown[]) => mockMfaVerifySetup(...args),
      disable: (...args: unknown[]) => mockMfaDisable(...args),
    },
  },
}));

// Mock the API client module
const mockSetAccessToken = jest.fn();
const mockRefreshAccessToken = jest.fn();

jest.mock('../../api/client', () => ({
  apiClient: {
    setAccessToken: (...args: unknown[]) => mockSetAccessToken(...args),
    refreshAccessToken: (...args: unknown[]) => mockRefreshAccessToken(...args),
  },
}));

const mockUser = {
  id: 'user-1',
  email: 'test@example.com',
  role: 'business_owner' as const,
  tenantId: 'tenant-1',
  name: 'Test User',
  active: true,
  lastLogin: '2024-01-01T00:00:00Z',
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
};

const mockTenant = {
  id: 'tenant-1',
  name: 'Test Business',
  subdomain: 'test',
  industryId: null,
  phoneNumber: '+1234567890',
  whatsappNumber: null,
  settings: {},
  active: true,
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
};

function createWrapper() {
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return <AuthProvider>{children}</AuthProvider>;
  };
}

describe('useAuth', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // By default, no existing session
    mockRefreshAccessToken.mockResolvedValue(false);
  });

  describe('initial state', () => {
    it('returns default values when used outside AuthProvider', () => {
      const { result } = renderHook(() => useAuth());

      expect(result.current.user).toBeNull();
      expect(result.current.tenant).toBeNull();
      expect(result.current.isAuthenticated).toBe(false);
      expect(result.current.isLoading).toBe(true);
      expect(result.current.mfaPending).toBe(false);
      expect(result.current.mfaChallengeToken).toBeNull();
    });

    it('starts in loading state within AuthProvider', () => {
      const { result } = renderHook(() => useAuth(), {
        wrapper: createWrapper(),
      });

      expect(result.current.isLoading).toBe(true);
      expect(result.current.isAuthenticated).toBe(false);
    });

    it('finishes loading after mount when no session exists', async () => {
      mockRefreshAccessToken.mockResolvedValue(false);

      const { result } = renderHook(() => useAuth(), {
        wrapper: createWrapper(),
      });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.isAuthenticated).toBe(false);
      expect(result.current.user).toBeNull();
    });
  });

  describe('session restoration', () => {
    it('restores session when refresh token is valid', async () => {
      mockRefreshAccessToken.mockResolvedValue(true);
      mockMe.mockResolvedValue({ user: mockUser, tenant: mockTenant });

      const { result } = renderHook(() => useAuth(), {
        wrapper: createWrapper(),
      });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.isAuthenticated).toBe(true);
      expect(result.current.user).toEqual(mockUser);
      expect(result.current.tenant).toEqual(mockTenant);
    });

    it('clears token and stops loading if /me fails', async () => {
      mockRefreshAccessToken.mockResolvedValue(true);
      mockMe.mockRejectedValue(new Error('Unauthorized'));

      const { result } = renderHook(() => useAuth(), {
        wrapper: createWrapper(),
      });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.isAuthenticated).toBe(false);
      expect(mockSetAccessToken).toHaveBeenCalledWith(null);
    });
  });

  describe('login', () => {
    it('authenticates user on successful login', async () => {
      mockLogin.mockResolvedValue({
        accessToken: 'test-token',
        user: mockUser,
        tenant: mockTenant,
      });

      const { result } = renderHook(() => useAuth(), {
        wrapper: createWrapper(),
      });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      let loginResult: { requiresMfa: boolean };
      await act(async () => {
        loginResult = await result.current.login({
          email: 'test@example.com',
          password: 'password123',
        });
      });

      expect(loginResult!.requiresMfa).toBe(false);
      expect(result.current.isAuthenticated).toBe(true);
      expect(result.current.user).toEqual(mockUser);
      expect(result.current.tenant).toEqual(mockTenant);
      expect(mockSetAccessToken).toHaveBeenCalledWith('test-token');
    });

    it('returns MFA challenge when MFA is required', async () => {
      mockLogin.mockResolvedValue({
        mfaRequired: true,
        challengeToken: 'challenge-123',
        expiresIn: 300,
        message: 'MFA required',
      });

      const { result } = renderHook(() => useAuth(), {
        wrapper: createWrapper(),
      });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      let loginResult: { requiresMfa: boolean; challengeToken?: string };
      await act(async () => {
        loginResult = await result.current.login({
          email: 'test@example.com',
          password: 'password123',
        });
      });

      expect(loginResult!.requiresMfa).toBe(true);
      expect(loginResult!.challengeToken).toBe('challenge-123');
      expect(result.current.mfaPending).toBe(true);
      expect(result.current.mfaChallengeToken).toBe('challenge-123');
      expect(result.current.isAuthenticated).toBe(false);
    });
  });

  describe('logout', () => {
    it('clears auth state and redirects to login', async () => {
      // First login
      mockLogin.mockResolvedValue({
        accessToken: 'test-token',
        user: mockUser,
        tenant: mockTenant,
      });
      mockLogout.mockResolvedValue({ message: 'Logged out' });

      const { result } = renderHook(() => useAuth(), {
        wrapper: createWrapper(),
      });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      await act(async () => {
        await result.current.login({
          email: 'test@example.com',
          password: 'password123',
        });
      });

      expect(result.current.isAuthenticated).toBe(true);

      await act(async () => {
        await result.current.logout();
      });

      expect(result.current.isAuthenticated).toBe(false);
      expect(result.current.user).toBeNull();
      expect(result.current.tenant).toBeNull();
      expect(mockSetAccessToken).toHaveBeenCalledWith(null);
      expect(mockPush).toHaveBeenCalledWith('/login');
    });

    it('clears state even if API logout call fails', async () => {
      mockLogin.mockResolvedValue({
        accessToken: 'test-token',
        user: mockUser,
        tenant: mockTenant,
      });
      mockLogout.mockRejectedValue(new Error('Network error'));

      const { result } = renderHook(() => useAuth(), {
        wrapper: createWrapper(),
      });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      await act(async () => {
        await result.current.login({
          email: 'test@example.com',
          password: 'password123',
        });
      });

      await act(async () => {
        await result.current.logout();
      });

      expect(result.current.isAuthenticated).toBe(false);
      expect(result.current.user).toBeNull();
      expect(mockPush).toHaveBeenCalledWith('/login');
    });
  });

  describe('MFA verification', () => {
    it('throws when verifying MFA without pending challenge', async () => {
      const { result } = renderHook(() => useAuth(), {
        wrapper: createWrapper(),
      });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      await expect(
        act(async () => {
          await result.current.verifyMfaChallenge('123456');
        })
      ).rejects.toThrow('No MFA challenge pending');
    });

    it('completes authentication after MFA verification', async () => {
      // Trigger MFA challenge
      mockLogin.mockResolvedValue({
        mfaRequired: true,
        challengeToken: 'challenge-123',
        expiresIn: 300,
        message: 'MFA required',
      });

      mockMfaVerifyChallenge.mockResolvedValue({
        accessToken: 'mfa-token',
        user: mockUser,
        tenant: mockTenant,
      });

      const { result } = renderHook(() => useAuth(), {
        wrapper: createWrapper(),
      });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      await act(async () => {
        await result.current.login({
          email: 'test@example.com',
          password: 'password123',
        });
      });

      expect(result.current.mfaPending).toBe(true);

      await act(async () => {
        await result.current.verifyMfaChallenge('123456');
      });

      expect(result.current.isAuthenticated).toBe(true);
      expect(result.current.mfaPending).toBe(false);
      expect(result.current.user).toEqual(mockUser);
      expect(mockSetAccessToken).toHaveBeenCalledWith('mfa-token');
    });
  });

  describe('password reset', () => {
    it('calls forgotPassword API', async () => {
      mockForgotPassword.mockResolvedValue({ message: 'Email sent' });

      const { result } = renderHook(() => useAuth(), {
        wrapper: createWrapper(),
      });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      await act(async () => {
        await result.current.requestPasswordReset('test@example.com');
      });

      expect(mockForgotPassword).toHaveBeenCalledWith('test@example.com');
    });

    it('calls resetPassword API with token', async () => {
      mockResetPassword.mockResolvedValue({ message: 'Password reset' });

      const { result } = renderHook(() => useAuth(), {
        wrapper: createWrapper(),
      });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      await act(async () => {
        await result.current.resetPassword('reset-token', 'newPassword123');
      });

      expect(mockResetPassword).toHaveBeenCalledWith('reset-token', 'newPassword123');
    });
  });
});

describe('useTenantId', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRefreshAccessToken.mockResolvedValue(false);
    delete (process.env as Record<string, string | undefined>).NEXT_PUBLIC_DEMO_MODE;
  });

  it('returns null when not authenticated', async () => {
    const { result } = renderHook(() => useTenantId(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      // Wait for auth init to complete
      expect(result.current).toBeNull();
    });
  });

  it('returns tenant id when authenticated', async () => {
    mockRefreshAccessToken.mockResolvedValue(true);
    mockMe.mockResolvedValue({ user: mockUser, tenant: mockTenant });

    const { result } = renderHook(() => useTenantId(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current).toBe('tenant-1');
    });
  });
});
