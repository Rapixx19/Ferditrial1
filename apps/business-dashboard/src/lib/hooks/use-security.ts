'use client';

import { useState, useCallback, useEffect } from 'react';
import { useAuth } from './use-auth';
import { authApi } from '../api/auth';
import { securityApi, type Session as ApiSession, type ApiKey as ApiKeyData } from '../api/security';
import { toast } from './use-toast';
import type { MfaSetupResponse, MfaVerifyResponse } from '@/types';

// Demo mode check
const isDemoMode = process.env.NEXT_PUBLIC_DEMO_MODE === 'true';

// =============================================================================
// TYPES
// =============================================================================

export interface Session {
  id: string;
  device: string;
  location: string;
  ip: string;
  lastActive: string;
  current: boolean;
}

export interface LoginHistoryEntry {
  id: string;
  date: string;
  ip: string;
  location: string;
  device: string;
  status: 'success' | 'failed';
}

export interface ApiKey {
  id: string;
  name: string;
  key: string;
  createdAt: string;
  lastUsed: string | null;
}

export interface MfaStatus {
  enabled: boolean;
  recoveryCodesRemaining: number;
  enabledAt: string | null;
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
}

// =============================================================================
// MOCK DATA
// =============================================================================

const mockSessions: Session[] = [
  {
    id: '1',
    device: 'Chrome on macOS',
    location: 'San Francisco, CA',
    ip: '192.168.1.xxx',
    lastActive: new Date().toISOString(),
    current: true,
  },
  {
    id: '2',
    device: 'Safari on iPhone',
    location: 'San Francisco, CA',
    ip: '192.168.1.xxx',
    lastActive: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    current: false,
  },
  {
    id: '3',
    device: 'Firefox on Windows',
    location: 'New York, NY',
    ip: '10.0.0.xxx',
    lastActive: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
    current: false,
  },
];

const mockLoginHistory: LoginHistoryEntry[] = [
  {
    id: '1',
    date: new Date().toISOString(),
    ip: '192.168.1.xxx',
    location: 'San Francisco, CA',
    device: 'Chrome on macOS',
    status: 'success',
  },
  {
    id: '2',
    date: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    ip: '192.168.1.xxx',
    location: 'San Francisco, CA',
    device: 'Safari on iPhone',
    status: 'success',
  },
  {
    id: '3',
    date: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
    ip: '10.0.0.xxx',
    location: 'New York, NY',
    device: 'Firefox on Windows',
    status: 'success',
  },
  {
    id: '4',
    date: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString(),
    ip: '172.16.0.xxx',
    location: 'Unknown',
    device: 'Unknown Browser',
    status: 'failed',
  },
];

const mockApiKeys: ApiKey[] = [
  {
    id: '1',
    name: 'Production API Key',
    key: 'vt_live_xxxxxxxxxxxxxxxxxxxx',
    createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
    lastUsed: new Date(Date.now() - 1 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: '2',
    name: 'Development API Key',
    key: 'vt_test_xxxxxxxxxxxxxxxxxxxx',
    createdAt: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(),
    lastUsed: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
  },
];

const mockRecoveryCodes = [
  'XXXX-XXXX-XXXX',
  'YYYY-YYYY-YYYY',
  'ZZZZ-ZZZZ-ZZZZ',
  'AAAA-AAAA-AAAA',
  'BBBB-BBBB-BBBB',
  'CCCC-CCCC-CCCC',
  'DDDD-DDDD-DDDD',
  'EEEE-EEEE-EEEE',
];

// =============================================================================
// HOOK
// =============================================================================

export function useSecurity() {
  const { user, refreshUser, setupMfa, verifyMfaSetup, disableMfa } = useAuth();

  // Loading states
  const [isLoading, setIsLoading] = useState(true);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [isSettingUpMfa, setIsSettingUpMfa] = useState(false);
  const [isDisablingMfa, setIsDisablingMfa] = useState(false);
  const [isLoadingSessions, setIsLoadingSessions] = useState(false);
  const [isCreatingApiKey, setIsCreatingApiKey] = useState(false);

  // Data states
  const [mfaStatus, setMfaStatus] = useState<MfaStatus>({
    enabled: false,
    recoveryCodesRemaining: 0,
    enabledAt: null,
  });
  const [mfaSetupData, setMfaSetupData] = useState<MfaSetupResponse | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loginHistory, setLoginHistory] = useState<LoginHistoryEntry[]>([]);
  const [apiKeys, setApiKeys] = useState<ApiKey[]>([]);
  const [error, setError] = useState<Error | null>(null);

  // Load initial data
  useEffect(() => {
    const loadSecurityData = async () => {
      setIsLoading(true);
      setError(null);

      try {
        if (isDemoMode) {
          // Use mock data in demo mode
          await new Promise((resolve) => setTimeout(resolve, 500));
          setMfaStatus({
            enabled: false,
            recoveryCodesRemaining: 8,
            enabledAt: null,
          });
          setSessions(mockSessions);
          setLoginHistory(mockLoginHistory);
          setApiKeys(mockApiKeys);
        } else {
          // Fetch real MFA status
          try {
            const status = await authApi.mfa.getStatus();
            setMfaStatus({
              enabled: status.mfaEnabled,
              recoveryCodesRemaining: status.recoveryCodesRemaining,
              enabledAt: status.mfaEnabledAt,
            });
          } catch {
            // If MFA status fetch fails, use user object
            setMfaStatus({
              enabled: user?.mfaEnabled || false,
              recoveryCodesRemaining: 0,
              enabledAt: null,
            });
          }

          // Fetch sessions from API
          try {
            const sessionsResponse = await securityApi.sessions.getSessions();
            setSessions(
              sessionsResponse.sessions.map((s: ApiSession) => ({
                id: s.id,
                device: s.deviceInfo,
                location: s.location || 'Unknown',
                ip: s.ipAddress,
                lastActive: s.lastActivityAt,
                current: s.isCurrent,
              }))
            );
          } catch {
            setSessions(mockSessions);
          }

          // Fetch API keys from API
          try {
            const keysResponse = await securityApi.apiKeys.list();
            setApiKeys(
              keysResponse.data.map((k: ApiKeyData) => ({
                id: k.id,
                name: k.name,
                key: `${k.keyPrefix}...`, // Only show prefix
                createdAt: k.createdAt,
                lastUsed: k.lastUsedAt,
              }))
            );
          } catch {
            setApiKeys(mockApiKeys);
          }

          // Login history not yet implemented - use mock
          setLoginHistory(mockLoginHistory);
        }
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Failed to load security data');
        setError(error);
        toast.error('Failed to load security data', error.message);
      } finally {
        setIsLoading(false);
      }
    };

    loadSecurityData();
  }, [user?.mfaEnabled]);

  // Change password
  const changePassword = useCallback(
    async (input: ChangePasswordInput): Promise<boolean> => {
      setIsChangingPassword(true);
      try {
        if (isDemoMode) {
          await new Promise((resolve) => setTimeout(resolve, 1500));
        } else {
          await authApi.changePassword(input.currentPassword, input.newPassword);
        }
        toast.success('Password changed', 'Your password has been updated successfully.');
        return true;
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Failed to change password');
        toast.error('Failed to change password', error.message);
        return false;
      } finally {
        setIsChangingPassword(false);
      }
    },
    []
  );

  // Start MFA setup - returns QR code and secret
  const startMfaSetup = useCallback(async (): Promise<MfaSetupResponse | null> => {
    setIsSettingUpMfa(true);
    try {
      let data: MfaSetupResponse;
      if (isDemoMode) {
        await new Promise((resolve) => setTimeout(resolve, 1000));
        // Generate a random base32 demo secret
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
        const demoSecret = Array.from({ length: 16 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
        data = {
          secret: demoSecret,
          qrCodeDataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
          otpauthUrl: `otpauth://totp/VecterAI:demo@vecterai.com?secret=${demoSecret}&issuer=VecterAI`,
        };
      } else {
        data = await setupMfa();
      }
      setMfaSetupData(data);
      return data;
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Failed to setup MFA');
      toast.error('Failed to setup MFA', error.message);
      return null;
    } finally {
      setIsSettingUpMfa(false);
    }
  }, [setupMfa]);

  // Verify MFA setup and enable
  const verifyAndEnableMfa = useCallback(
    async (code: string): Promise<MfaVerifyResponse | null> => {
      setIsSettingUpMfa(true);
      try {
        let result: MfaVerifyResponse;
        if (isDemoMode) {
          await new Promise((resolve) => setTimeout(resolve, 1500));
          const codes = mockRecoveryCodes;
          result = {
            enabled: true,
            recoveryCodes: codes,
            message: 'MFA enabled successfully',
          };
          setRecoveryCodes(codes);
          setMfaStatus({
            enabled: true,
            recoveryCodesRemaining: codes.length,
            enabledAt: new Date().toISOString(),
          });
        } else {
          result = await verifyMfaSetup(code);
          setRecoveryCodes(result.recoveryCodes);
          setMfaStatus({
            enabled: result.enabled,
            recoveryCodesRemaining: result.recoveryCodes.length,
            enabledAt: new Date().toISOString(),
          });
          await refreshUser();
        }
        setMfaSetupData(null);
        toast.success('MFA enabled', 'Two-factor authentication has been enabled for your account.');
        return result;
      } catch {
        toast.error('Invalid code', 'Please check the code and try again.');
        return null;
      } finally {
        setIsSettingUpMfa(false);
      }
    },
    [verifyMfaSetup, refreshUser]
  );

  // Disable MFA
  const handleDisableMfa = useCallback(
    async (code: string): Promise<boolean> => {
      setIsDisablingMfa(true);
      try {
        if (isDemoMode) {
          await new Promise((resolve) => setTimeout(resolve, 1000));
          setMfaStatus({
            enabled: false,
            recoveryCodesRemaining: 0,
            enabledAt: null,
          });
        } else {
          await disableMfa(code);
          setMfaStatus({
            enabled: false,
            recoveryCodesRemaining: 0,
            enabledAt: null,
          });
        }
        setRecoveryCodes([]);
        toast.success('MFA disabled', 'Two-factor authentication has been disabled.');
        return true;
      } catch {
        toast.error('Invalid code', 'Please check the code and try again.');
        return false;
      } finally {
        setIsDisablingMfa(false);
      }
    },
    [disableMfa]
  );

  // Regenerate recovery codes
  const regenerateRecoveryCodes = useCallback(
    async (code: string): Promise<string[] | null> => {
      try {
        let codes: string[];
        if (isDemoMode) {
          await new Promise((resolve) => setTimeout(resolve, 1000));
          codes = [
            'NEW1-NEW1-NEW1',
            'NEW2-NEW2-NEW2',
            'NEW3-NEW3-NEW3',
            'NEW4-NEW4-NEW4',
            'NEW5-NEW5-NEW5',
            'NEW6-NEW6-NEW6',
            'NEW7-NEW7-NEW7',
            'NEW8-NEW8-NEW8',
          ];
        } else {
          const result = await authApi.mfa.regenerateRecoveryCodes(code);
          codes = result.recoveryCodes;
        }
        setRecoveryCodes(codes);
        setMfaStatus((prev) => ({
          ...prev,
          recoveryCodesRemaining: codes.length,
        }));
        toast.success('Recovery codes regenerated', 'New recovery codes have been generated.');
        return codes;
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Failed to regenerate recovery codes');
        toast.error('Failed to regenerate codes', error.message);
        return null;
      }
    },
    []
  );

  // Revoke a single session
  const revokeSession = useCallback(async (sessionId: string): Promise<boolean> => {
    try {
      if (isDemoMode) {
        await new Promise((resolve) => setTimeout(resolve, 500));
        setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      } else {
        await securityApi.sessions.revokeSession(sessionId);
        setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      }
      toast.success('Session revoked', 'The session has been signed out.');
      return true;
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Failed to revoke session');
      toast.error('Failed to revoke session', error.message);
      return false;
    }
  }, []);

  // Revoke all other sessions
  const revokeAllSessions = useCallback(async (): Promise<boolean> => {
    try {
      if (isDemoMode) {
        await new Promise((resolve) => setTimeout(resolve, 500));
        setSessions((prev) => prev.filter((s) => s.current));
      } else {
        await securityApi.sessions.revokeOtherSessions();
        setSessions((prev) => prev.filter((s) => s.current));
      }
      toast.success('Sessions revoked', 'All other sessions have been signed out.');
      return true;
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Failed to revoke sessions');
      toast.error('Failed to revoke sessions', error.message);
      return false;
    }
  }, []);

  // Create API key
  const createApiKey = useCallback(
    async (name: string): Promise<ApiKey | null> => {
      setIsCreatingApiKey(true);
      try {
        let newKey: ApiKey;
        if (isDemoMode) {
          await new Promise((resolve) => setTimeout(resolve, 1500));
          newKey = {
            id: Math.random().toString(36).substring(2, 9),
            name,
            key: `vt_live_${Math.random().toString(36).substring(2, 24)}`,
            createdAt: new Date().toISOString(),
            lastUsed: null,
          };
        } else {
          const result = await securityApi.apiKeys.create({ name });
          newKey = {
            id: result.id,
            name: result.name,
            key: result.key, // Full key only returned on creation
            createdAt: result.createdAt,
            lastUsed: result.lastUsedAt,
          };
        }
        setApiKeys((prev) => [...prev, newKey]);
        toast.success('API key created', 'Make sure to copy it now as it will not be shown again.');
        return newKey;
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Failed to create API key');
        toast.error('Failed to create API key', error.message);
        return null;
      } finally {
        setIsCreatingApiKey(false);
      }
    },
    []
  );

  // Revoke API key
  const revokeApiKey = useCallback(async (keyId: string): Promise<boolean> => {
    try {
      if (isDemoMode) {
        await new Promise((resolve) => setTimeout(resolve, 500));
        setApiKeys((prev) => prev.filter((k) => k.id !== keyId));
      } else {
        await securityApi.apiKeys.revoke(keyId);
        setApiKeys((prev) => prev.filter((k) => k.id !== keyId));
      }
      toast.success('API key revoked', 'The API key has been revoked.');
      return true;
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Failed to revoke API key');
      toast.error('Failed to revoke API key', error.message);
      return false;
    }
  }, []);

  // Refresh security data
  const refresh = useCallback(async () => {
    setIsLoadingSessions(true);
    try {
      if (!isDemoMode) {
        const status = await authApi.mfa.getStatus();
        setMfaStatus({
          enabled: status.mfaEnabled,
          recoveryCodesRemaining: status.recoveryCodesRemaining,
          enabledAt: status.mfaEnabledAt,
        });
      }
      // TODO: Refresh sessions and login history when API is available
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Failed to refresh security data');
      toast.error('Failed to refresh', error.message);
    } finally {
      setIsLoadingSessions(false);
    }
  }, []);

  return {
    // Loading states
    isLoading,
    isChangingPassword,
    isSettingUpMfa,
    isDisablingMfa,
    isLoadingSessions,
    isCreatingApiKey,
    error,

    // MFA
    mfaStatus,
    mfaSetupData,
    recoveryCodes,
    startMfaSetup,
    verifyAndEnableMfa,
    disableMfa: handleDisableMfa,
    regenerateRecoveryCodes,

    // Password
    changePassword,

    // Sessions
    sessions,
    loginHistory,
    revokeSession,
    revokeAllSessions,

    // API Keys
    apiKeys,
    createApiKey,
    revokeApiKey,

    // Refresh
    refresh,
  };
}
