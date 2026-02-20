/**
 * Authentication API endpoints
 */

import apiClient from './client';
import type {
  LoginInput,
  RegisterInput,
  LoginResponse,
  AuthResponse,
  MeResponse,
  MfaSetupResponse,
  MfaVerifyResponse,
  MfaStatusResponse,
} from '@/types';

export interface RegisterWithOnboardingInput {
  // Account
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  // Business
  businessName: string;
  industryId?: string;
  phone?: string;
  address?: string;
  // AI
  language?: 'en' | 'es' | 'de' | 'it';
  tone?: 'professional' | 'friendly' | 'casual';
  greeting?: string;
}

export interface RegisterResponse {
  message: string;
  userId: string;
}

export const authApi = {
  /**
   * Login with email and password
   * Returns tokens or MFA challenge
   */
  login: (data: LoginInput): Promise<LoginResponse> => apiClient.post('/api/v1/auth/login', data),

  /**
   * Register a new user
   */
  register: (data: RegisterInput): Promise<AuthResponse> =>
    apiClient.post('/api/v1/auth/register', data),

  /**
   * Combined registration + business onboarding
   * Creates user account and provisions business in one step
   * Returns message to check email for verification
   */
  registerWithOnboarding: (data: RegisterWithOnboardingInput): Promise<RegisterResponse> =>
    apiClient.post('/api/v1/auth/register-with-onboarding', data),

  /**
   * Send email verification link
   */
  sendVerification: (email: string): Promise<{ message: string }> =>
    apiClient.post('/api/v1/auth/send-verification', { email }),

  /**
   * Verify email with token
   */
  verifyEmail: (token: string): Promise<{ message: string }> =>
    apiClient.post('/api/v1/auth/verify-email', { token }),

  /**
   * Get current user profile and tenant
   */
  me: (): Promise<MeResponse> => apiClient.get('/api/v1/auth/me'),

  /**
   * Logout and blacklist token
   */
  logout: (): Promise<{ message: string }> => apiClient.post('/api/v1/auth/logout'),

  /**
   * Request password reset email
   */
  forgotPassword: (email: string): Promise<{ message: string }> =>
    apiClient.post('/api/v1/auth/forgot-password', { email }),

  /**
   * Reset password with token
   */
  resetPassword: (token: string, password: string): Promise<{ message: string }> =>
    apiClient.post('/api/v1/auth/reset-password', { token, password }),

  /**
   * Change password (requires current password)
   */
  changePassword: (currentPassword: string, newPassword: string): Promise<{ message: string }> =>
    apiClient.post('/api/v1/auth/change-password', { currentPassword, newPassword }),

  // MFA endpoints
  mfa: {
    /**
     * Get MFA status for current user
     */
    getStatus: (): Promise<MfaStatusResponse> => apiClient.get('/api/v1/mfa/status'),

    /**
     * Initiate MFA setup - returns QR code
     */
    setup: (): Promise<MfaSetupResponse> => apiClient.post('/api/v1/mfa/setup'),

    /**
     * Verify TOTP and enable MFA
     */
    verifySetup: (totpCode: string): Promise<MfaVerifyResponse> =>
      apiClient.post('/api/v1/mfa/setup/verify', { totpCode }),

    /**
     * Disable MFA with TOTP or recovery code
     */
    disable: (data: {
      totpCode?: string;
      recoveryCode?: string;
      useRecoveryCode: boolean;
    }): Promise<{ message: string }> => apiClient.post('/api/v1/mfa/disable', data),

    /**
     * Regenerate recovery codes
     */
    regenerateRecoveryCodes: (
      totpCode: string,
    ): Promise<{ recoveryCodes: string[]; message: string }> =>
      apiClient.post('/api/v1/mfa/recovery-codes', { totpCode }),

    /**
     * Verify MFA challenge during login
     */
    verifyChallenge: (challengeToken: string, totpCode: string): Promise<AuthResponse> =>
      apiClient.post('/api/v1/mfa/challenge/verify', { challengeToken, totpCode }),

    /**
     * Use recovery code for MFA challenge
     */
    useRecoveryCode: (challengeToken: string, recoveryCode: string): Promise<AuthResponse> =>
      apiClient.post('/api/v1/mfa/challenge/recovery', { challengeToken, recoveryCode }),
  },
};

export default authApi;
