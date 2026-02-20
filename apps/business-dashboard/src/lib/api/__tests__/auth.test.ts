/**
 * Tests for the Auth API module
 */

import { authApi } from '../auth';

// Mock the API client
const mockGet = jest.fn();
const mockPost = jest.fn();

jest.mock('../client', () => ({
  __esModule: true,
  default: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
  apiClient: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

describe('authApi', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('login', () => {
    it('calls POST /api/auth/login with credentials', async () => {
      const mockResponse = { accessToken: 'token', user: { id: '1' }, tenant: null };
      mockPost.mockResolvedValue(mockResponse);

      const result = await authApi.login({ email: 'test@example.com', password: 'pass123' });

      expect(mockPost).toHaveBeenCalledWith('/api/v1/auth/login', {
        email: 'test@example.com',
        password: 'pass123',
      });
      expect(result).toEqual(mockResponse);
    });
  });

  describe('register', () => {
    it('calls POST /api/auth/register with registration data', async () => {
      const registerData = {
        email: 'new@example.com',
        password: 'password123',
        name: 'New User',
        businessName: 'My Business',
      };
      const mockResponse = { accessToken: 'token', user: { id: '2' }, tenant: { id: 't1' } };
      mockPost.mockResolvedValue(mockResponse);

      const result = await authApi.register(registerData);

      expect(mockPost).toHaveBeenCalledWith('/api/v1/auth/register', registerData);
      expect(result).toEqual(mockResponse);
    });
  });

  describe('me', () => {
    it('calls GET /api/auth/me', async () => {
      const mockResponse = { user: { id: '1' }, tenant: { id: 't1' } };
      mockGet.mockResolvedValue(mockResponse);

      const result = await authApi.me();

      expect(mockGet).toHaveBeenCalledWith('/api/v1/auth/me');
      expect(result).toEqual(mockResponse);
    });
  });

  describe('logout', () => {
    it('calls POST /api/auth/logout', async () => {
      mockPost.mockResolvedValue({ message: 'Logged out' });

      const result = await authApi.logout();

      expect(mockPost).toHaveBeenCalledWith('/api/v1/auth/logout');
      expect(result).toEqual({ message: 'Logged out' });
    });
  });

  describe('forgotPassword', () => {
    it('calls POST /api/auth/forgot-password with email', async () => {
      mockPost.mockResolvedValue({ message: 'Email sent' });

      const result = await authApi.forgotPassword('test@example.com');

      expect(mockPost).toHaveBeenCalledWith('/api/v1/auth/forgot-password', { email: 'test@example.com' });
      expect(result).toEqual({ message: 'Email sent' });
    });
  });

  describe('resetPassword', () => {
    it('calls POST /api/auth/reset-password with token and password', async () => {
      mockPost.mockResolvedValue({ message: 'Password reset' });

      const result = await authApi.resetPassword('reset-token', 'newPassword');

      expect(mockPost).toHaveBeenCalledWith('/api/v1/auth/reset-password', {
        token: 'reset-token',
        password: 'newPassword',
      });
      expect(result).toEqual({ message: 'Password reset' });
    });
  });

  describe('changePassword', () => {
    it('calls POST /api/auth/change-password with current and new password', async () => {
      mockPost.mockResolvedValue({ message: 'Password changed' });

      const result = await authApi.changePassword('oldPass', 'newPass');

      expect(mockPost).toHaveBeenCalledWith('/api/v1/auth/change-password', {
        currentPassword: 'oldPass',
        newPassword: 'newPass',
      });
      expect(result).toEqual({ message: 'Password changed' });
    });
  });

  describe('mfa', () => {
    it('getStatus calls GET /api/mfa/status', async () => {
      const mockResponse = { enabled: true, method: 'totp' };
      mockGet.mockResolvedValue(mockResponse);

      const result = await authApi.mfa.getStatus();

      expect(mockGet).toHaveBeenCalledWith('/api/v1/mfa/status');
      expect(result).toEqual(mockResponse);
    });

    it('setup calls POST /api/mfa/setup', async () => {
      const mockResponse = { secret: 'abc', qrCodeDataUrl: 'data:image/png', otpauthUrl: 'otpauth://' };
      mockPost.mockResolvedValue(mockResponse);

      const result = await authApi.mfa.setup();

      expect(mockPost).toHaveBeenCalledWith('/api/v1/mfa/setup');
      expect(result).toEqual(mockResponse);
    });

    it('verifySetup calls POST /api/mfa/setup/verify with totpCode', async () => {
      const mockResponse = { enabled: true, recoveryCodes: ['code1'], message: 'MFA enabled' };
      mockPost.mockResolvedValue(mockResponse);

      const result = await authApi.mfa.verifySetup('123456');

      expect(mockPost).toHaveBeenCalledWith('/api/v1/mfa/setup/verify', { totpCode: '123456' });
      expect(result).toEqual(mockResponse);
    });

    it('disable calls POST /api/mfa/disable', async () => {
      mockPost.mockResolvedValue({ message: 'MFA disabled' });

      const result = await authApi.mfa.disable({
        totpCode: '123456',
        useRecoveryCode: false,
      });

      expect(mockPost).toHaveBeenCalledWith('/api/v1/mfa/disable', {
        totpCode: '123456',
        useRecoveryCode: false,
      });
      expect(result).toEqual({ message: 'MFA disabled' });
    });

    it('regenerateRecoveryCodes calls POST /api/mfa/recovery-codes', async () => {
      const mockResponse = { recoveryCodes: ['code1', 'code2'], message: 'Regenerated' };
      mockPost.mockResolvedValue(mockResponse);

      const result = await authApi.mfa.regenerateRecoveryCodes('123456');

      expect(mockPost).toHaveBeenCalledWith('/api/v1/mfa/recovery-codes', { totpCode: '123456' });
      expect(result).toEqual(mockResponse);
    });

    it('verifyChallenge calls POST /api/mfa/challenge/verify', async () => {
      const mockResponse = { accessToken: 'token', user: { id: '1' }, tenant: null };
      mockPost.mockResolvedValue(mockResponse);

      const result = await authApi.mfa.verifyChallenge('challenge-token', '123456');

      expect(mockPost).toHaveBeenCalledWith('/api/v1/mfa/challenge/verify', {
        challengeToken: 'challenge-token',
        totpCode: '123456',
      });
      expect(result).toEqual(mockResponse);
    });

    it('useRecoveryCode calls POST /api/mfa/challenge/recovery', async () => {
      const mockResponse = { accessToken: 'token', user: { id: '1' }, tenant: null };
      mockPost.mockResolvedValue(mockResponse);

      const result = await authApi.mfa.useRecoveryCode('challenge-token', 'recovery-code');

      expect(mockPost).toHaveBeenCalledWith('/api/v1/mfa/challenge/recovery', {
        challengeToken: 'challenge-token',
        recoveryCode: 'recovery-code',
      });
      expect(result).toEqual(mockResponse);
    });
  });
});
