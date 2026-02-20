// Mock qrcode - TotpService is mocked directly in tests so we don't need to mock otpauth
jest.mock('qrcode', () => ({
  toDataURL: jest.fn(() => Promise.resolve('data:image/png;base64,mockQrCode')),
}));

// Reset modules before tests to ensure clean mock state
beforeAll(() => {
  jest.resetModules();
});

import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { MfaService } from './mfa.service.js';
import { TotpService } from './totp.service.js';
import {
  RecoveryCodesService,
  StoredRecoveryCode,
  RecoveryCodePair,
} from './recovery-codes.service.js';
import { RefreshTokenService } from '../services/refresh-token.service.js';
import { PrismaService } from '../../database/prisma.service.js';
import { CacheService } from '../../cache/cache.service.js';
import { CACHE_TTL } from '../../cache/cache.constants.js';
import {
  MockedPrismaService,
  createMockPrismaService,
} from '../../common/testing/mock-prisma.types.js';

describe('MfaService', () => {
  let module: TestingModule;
  let service: MfaService;
  let prismaService: MockedPrismaService;
  let cacheService: jest.Mocked<CacheService>;
  let jwtService: jest.Mocked<JwtService>;
  let totpService: jest.Mocked<TotpService>;
  let recoveryCodesService: jest.Mocked<RecoveryCodesService>;
  let refreshTokenService: jest.Mocked<RefreshTokenService>;

  const mockUserId = 'user-123';
  const mockEmail = 'test@example.com';
  const mockTotpCode = '123456';
  const mockSecret = 'JBSWY3DPEHPK3PXP';
  const mockEncryptedSecret = 'iv:authTag:encryptedData';
  const mockOtpauthUrl =
    'otpauth://totp/VECTERAI:test@example.com?secret=JBSWY3DPEHPK3PXP&issuer=VECTERAI';
  const mockQrCodeDataUrl = 'data:image/png;base64,mockQrCode';
  const mockChallengeToken = 'challenge-token-abc123';

  const mockRecoveryCodePairs: RecoveryCodePair[] = [
    { plaintext: 'ABCD-1234', hash: 'hash1' },
    { plaintext: 'EFGH-5678', hash: 'hash2' },
    { plaintext: 'IJKL-9012', hash: 'hash3' },
  ];

  const mockStoredRecoveryCodes: StoredRecoveryCode[] = [
    { hash: 'hash1', used: false },
    { hash: 'hash2', used: false },
    { hash: 'hash3', used: true, usedAt: '2024-01-01T00:00:00Z' },
  ];

  // Factory functions to create fresh mock objects for each test
  // (prevents mutation leakage between tests via getMfaSettings references)
  const createMockUserWithoutMfa = () => ({
    id: mockUserId,
    email: mockEmail,
    name: 'Test User',
    role: 'business_owner',
    tenantId: 'tenant-123',
    settings: { mfa: { enabled: false } },
  });

  const createMockUserWithMfa = () => ({
    id: mockUserId,
    email: mockEmail,
    name: 'Test User',
    role: 'business_owner',
    tenantId: 'tenant-123',
    settings: {
      mfa: {
        enabled: true,
        totpSecret: mockEncryptedSecret,
        recoveryCodes: JSON.parse(JSON.stringify(mockStoredRecoveryCodes)),
        enabledAt: '2024-01-01T00:00:00Z',
      },
    },
  });

  const createMockUserWithPendingSetup = () => ({
    id: mockUserId,
    email: mockEmail,
    name: 'Test User',
    role: 'business_owner',
    tenantId: 'tenant-123',
    settings: {
      mfa: {
        enabled: false,
        pendingSecret: mockEncryptedSecret,
      },
    },
  });

  beforeEach(async () => {
    // Clear all mocks to ensure isolated mock state between tests
    jest.clearAllMocks();
    jest.resetModules();

    prismaService = createMockPrismaService();

    const mockCacheService = {
      get: jest.fn(),
      set: jest.fn(),
      del: jest.fn(),
      setWithExpiry: jest.fn(),
      exists: jest.fn(),
      expire: jest.fn(),
      ttl: jest.fn(),
      keys: jest.fn(),
      sadd: jest.fn(),
      smembers: jest.fn(),
      srem: jest.fn(),
      expireSet: jest.fn(),
      delSet: jest.fn(),
      incr: jest.fn(),
      setNX: jest.fn().mockResolvedValue(true),
      isConnected: jest.fn().mockReturnValue(true),
      ping: jest.fn().mockResolvedValue(true),
    };

    const mockJwtService = {
      sign: jest.fn(),
      verify: jest.fn(),
    };

    const mockConfigService = {
      get: jest.fn((key: string, defaultValue?: string) => {
        const config: Record<string, string> = {
          JWT_SECRET: 'test-secret-key-for-jwt-testing-32chars',
          JWT_EXPIRES_IN: '15m',
          JWT_REFRESH_EXPIRES_IN: '7d',
          MFA_TOTP_ISSUER: 'VECTERAI',
        };
        return config[key] || defaultValue;
      }),
    };

    const mockTotpService = {
      generateTotpSecret: jest.fn(),
      generateQRCode: jest.fn(),
      verifyToken: jest.fn(),
      encryptSecret: jest.fn(),
      decryptSecret: jest.fn(),
      generateToken: jest.fn(),
    };

    const mockRecoveryCodesService = {
      generateRecoveryCodes: jest.fn(),
      validateRecoveryCode: jest.fn(),
      markCodeAsUsed: jest.fn(),
      countRemainingCodes: jest.fn(),
      prepareForStorage: jest.fn(),
      extractPlaintextCodes: jest.fn(),
    };

    const mockRefreshTokenService = {
      createTokenFamily: jest.fn(),
      storeRefreshToken: jest.fn(),
    };

    module = await Test.createTestingModule({
      providers: [
        MfaService,
        { provide: PrismaService, useValue: prismaService },
        { provide: CacheService, useValue: mockCacheService },
        { provide: JwtService, useValue: mockJwtService },
        { provide: ConfigService, useValue: mockConfigService },
        { provide: TotpService, useValue: mockTotpService },
        { provide: RecoveryCodesService, useValue: mockRecoveryCodesService },
        { provide: RefreshTokenService, useValue: mockRefreshTokenService },
      ],
    }).compile();

    service = module.get<MfaService>(MfaService);
    cacheService = module.get(CacheService);
    jwtService = module.get(JwtService);
    totpService = module.get(TotpService);
    recoveryCodesService = module.get(RecoveryCodesService);
    refreshTokenService = module.get(RefreshTokenService);
  });

  afterEach(async () => {
    // Complete cleanup to prevent mock pollution between tests
    jest.resetAllMocks();
    jest.restoreAllMocks();
    jest.clearAllMocks();
    if (module) {
      await module.close();
    }
  });

  describe('isMfaEnabled', () => {
    it('should return true when MFA is enabled for user', async () => {
      prismaService.user.findUnique.mockResolvedValue(createMockUserWithMfa() as any);

      const result = await service.isMfaEnabled(mockUserId);

      expect(result).toBe(true);
      expect(prismaService.user.findUnique).toHaveBeenCalledWith({
        where: { id: mockUserId },
        select: { settings: true },
      });
    });

    it('should return false when MFA is not enabled for user', async () => {
      prismaService.user.findUnique.mockResolvedValue(createMockUserWithoutMfa() as any);

      const result = await service.isMfaEnabled(mockUserId);

      expect(result).toBe(false);
    });

    it('should return false when user is not found', async () => {
      prismaService.user.findUnique.mockResolvedValue(null);

      const result = await service.isMfaEnabled(mockUserId);

      expect(result).toBe(false);
    });

    it('should return false when user settings are null', async () => {
      prismaService.user.findUnique.mockResolvedValue({ id: mockUserId, settings: null } as any);

      const result = await service.isMfaEnabled(mockUserId);

      expect(result).toBe(false);
    });
  });

  describe('getMfaStatus', () => {
    it('should return MFA status for user with MFA enabled', async () => {
      prismaService.user.findUnique.mockResolvedValue(createMockUserWithMfa() as any);
      recoveryCodesService.countRemainingCodes.mockReturnValue(2);

      const result = await service.getMfaStatus(mockUserId);

      expect(result).toEqual({
        mfaEnabled: true,
        recoveryCodesRemaining: 2,
        mfaEnabledAt: '2024-01-01T00:00:00Z',
      });
    });

    it('should return MFA status for user without MFA', async () => {
      prismaService.user.findUnique.mockResolvedValue(createMockUserWithoutMfa() as any);

      const result = await service.getMfaStatus(mockUserId);

      expect(result).toEqual({
        mfaEnabled: false,
        recoveryCodesRemaining: 0,
        mfaEnabledAt: null,
      });
    });

    it('should throw BadRequestException when user not found', async () => {
      prismaService.user.findUnique.mockResolvedValue(null);

      await expect(service.getMfaStatus(mockUserId)).rejects.toThrow('User not found');
    });
  });

  describe('initiateSetup', () => {
    it('should initiate MFA setup successfully', async () => {
      prismaService.user.findUnique.mockResolvedValue(createMockUserWithoutMfa() as any);
      totpService.generateTotpSecret.mockResolvedValue({
        secret: mockSecret,
        otpauthUrl: mockOtpauthUrl,
      });
      totpService.generateQRCode.mockResolvedValue(mockQrCodeDataUrl);
      totpService.encryptSecret.mockReturnValue(mockEncryptedSecret);
      prismaService.user.update.mockResolvedValue(createMockUserWithPendingSetup() as any);

      const result = await service.initiateSetup(mockUserId, mockEmail);

      expect(result).toEqual({
        secret: mockSecret,
        qrCodeDataUrl: mockQrCodeDataUrl,
        otpauthUrl: mockOtpauthUrl,
      });
      expect(totpService.generateTotpSecret).toHaveBeenCalledWith(mockEmail);
      expect(totpService.generateQRCode).toHaveBeenCalledWith(mockOtpauthUrl);
      expect(totpService.encryptSecret).toHaveBeenCalledWith(mockSecret);
      expect(prismaService.user.update).toHaveBeenCalled();
    });

    it('should throw BadRequestException when user not found', async () => {
      prismaService.user.findUnique.mockResolvedValue(null);

      await expect(service.initiateSetup(mockUserId, mockEmail)).rejects.toThrow('User not found');
    });

    it('should throw BadRequestException when MFA is already enabled', async () => {
      prismaService.user.findUnique.mockResolvedValue(createMockUserWithMfa() as any);

      await expect(service.initiateSetup(mockUserId, mockEmail)).rejects.toThrow(
        'MFA is already enabled for this account',
      );
    });
  });

  describe('verifySetup', () => {
    it('should verify setup and enable MFA successfully', async () => {
      prismaService.user.findUnique.mockResolvedValue(createMockUserWithPendingSetup() as any);
      totpService.decryptSecret.mockReturnValue(mockSecret);
      totpService.verifyToken.mockResolvedValue(true);
      recoveryCodesService.generateRecoveryCodes.mockResolvedValue(mockRecoveryCodePairs);
      recoveryCodesService.prepareForStorage.mockReturnValue(mockStoredRecoveryCodes);
      recoveryCodesService.extractPlaintextCodes.mockReturnValue([
        'ABCD-1234',
        'EFGH-5678',
        'IJKL-9012',
      ]);
      prismaService.user.update.mockResolvedValue(createMockUserWithMfa() as any);

      const result = await service.verifySetup(mockUserId, mockTotpCode);

      expect(result.enabled).toBe(true);
      expect(result.recoveryCodes).toEqual(['ABCD-1234', 'EFGH-5678', 'IJKL-9012']);
      expect(result.message).toContain('MFA has been enabled');
      expect(totpService.verifyToken).toHaveBeenCalledWith(mockTotpCode, mockSecret);
    });

    it('should throw BadRequestException when user not found', async () => {
      prismaService.user.findUnique.mockResolvedValue(null);

      await expect(service.verifySetup(mockUserId, mockTotpCode)).rejects.toThrow('User not found');
    });

    it('should throw BadRequestException when MFA is already enabled', async () => {
      prismaService.user.findUnique.mockResolvedValue(createMockUserWithMfa() as any);

      await expect(service.verifySetup(mockUserId, mockTotpCode)).rejects.toThrow(
        'MFA is already enabled',
      );
    });

    it('should throw BadRequestException when setup not initiated', async () => {
      prismaService.user.findUnique.mockResolvedValue(createMockUserWithoutMfa() as any);

      await expect(service.verifySetup(mockUserId, mockTotpCode)).rejects.toThrow(
        'MFA setup not initiated. Please start the setup process first.',
      );
    });

    it('should throw BadRequestException when TOTP code is invalid', async () => {
      prismaService.user.findUnique.mockResolvedValue(createMockUserWithPendingSetup() as any);
      totpService.decryptSecret.mockReturnValue(mockSecret);
      totpService.verifyToken.mockResolvedValue(false);

      await expect(service.verifySetup(mockUserId, 'invalid-code')).rejects.toThrow(
        'Invalid TOTP code. Please try again.',
      );
    });
  });

  describe('disableMfa', () => {
    it('should disable MFA with valid TOTP code', async () => {
      prismaService.user.findUnique.mockResolvedValue(createMockUserWithMfa() as any);
      totpService.decryptSecret.mockReturnValue(mockSecret);
      totpService.verifyToken.mockResolvedValue(true);
      prismaService.user.update.mockResolvedValue(createMockUserWithoutMfa() as any);

      const result = await service.disableMfa(mockUserId, mockTotpCode);

      expect(result.message).toBe('MFA has been disabled for your account.');
      expect(prismaService.user.update).toHaveBeenCalled();
    });

    it('should disable MFA with valid recovery code', async () => {
      prismaService.user.findUnique.mockResolvedValue(createMockUserWithMfa() as any);
      recoveryCodesService.validateRecoveryCode.mockResolvedValue(0);
      prismaService.user.update.mockResolvedValue(createMockUserWithoutMfa() as any);

      const result = await service.disableMfa(mockUserId, undefined, 'ABCD-1234');

      expect(result.message).toBe('MFA has been disabled for your account.');
      expect(recoveryCodesService.validateRecoveryCode).toHaveBeenCalledWith(
        'ABCD-1234',
        mockStoredRecoveryCodes,
      );
    });

    it('should throw BadRequestException when user not found', async () => {
      prismaService.user.findUnique.mockResolvedValue(null);

      await expect(service.disableMfa(mockUserId, mockTotpCode)).rejects.toThrow('User not found');
    });

    it('should throw BadRequestException when MFA is not enabled', async () => {
      prismaService.user.findUnique.mockResolvedValue(createMockUserWithoutMfa() as any);

      await expect(service.disableMfa(mockUserId, mockTotpCode)).rejects.toThrow(
        'MFA is not enabled for this account',
      );
    });

    it('should throw BadRequestException when verification code is invalid', async () => {
      prismaService.user.findUnique.mockResolvedValue(createMockUserWithMfa() as any);
      totpService.decryptSecret.mockReturnValue(mockSecret);
      totpService.verifyToken.mockResolvedValue(false);

      await expect(service.disableMfa(mockUserId, 'invalid-code')).rejects.toThrow(
        'Invalid verification code. Please try again.',
      );
    });

    it('should throw BadRequestException when recovery code is invalid', async () => {
      prismaService.user.findUnique.mockResolvedValue(createMockUserWithMfa() as any);
      recoveryCodesService.validateRecoveryCode.mockResolvedValue(-1);

      await expect(service.disableMfa(mockUserId, undefined, 'INVALID-CODE')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('regenerateRecoveryCodes', () => {
    it('should regenerate recovery codes successfully', async () => {
      prismaService.user.findUnique.mockResolvedValue(createMockUserWithMfa() as any);
      totpService.decryptSecret.mockReturnValue(mockSecret);
      totpService.verifyToken.mockResolvedValue(true);
      recoveryCodesService.generateRecoveryCodes.mockResolvedValue(mockRecoveryCodePairs);
      recoveryCodesService.prepareForStorage.mockReturnValue(mockStoredRecoveryCodes);
      recoveryCodesService.extractPlaintextCodes.mockReturnValue([
        'ABCD-1234',
        'EFGH-5678',
        'IJKL-9012',
      ]);
      prismaService.user.update.mockResolvedValue(createMockUserWithMfa() as any);

      const result = await service.regenerateRecoveryCodes(mockUserId, mockTotpCode);

      expect(result.recoveryCodes).toEqual(['ABCD-1234', 'EFGH-5678', 'IJKL-9012']);
      expect(result.message).toContain('New recovery codes have been generated');
    });

    it('should throw BadRequestException when user not found', async () => {
      prismaService.user.findUnique.mockResolvedValue(null);

      await expect(service.regenerateRecoveryCodes(mockUserId, mockTotpCode)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException when MFA is not enabled', async () => {
      prismaService.user.findUnique.mockResolvedValue(createMockUserWithoutMfa() as any);

      await expect(service.regenerateRecoveryCodes(mockUserId, mockTotpCode)).rejects.toThrow(
        'MFA is not enabled for this account',
      );
    });

    it('should throw BadRequestException when TOTP code is invalid', async () => {
      prismaService.user.findUnique.mockResolvedValue(createMockUserWithMfa() as any);
      totpService.decryptSecret.mockReturnValue(mockSecret);
      totpService.verifyToken.mockResolvedValue(false);

      await expect(service.regenerateRecoveryCodes(mockUserId, 'invalid-code')).rejects.toThrow(
        'Invalid TOTP code. Please try again.',
      );
    });
  });

  describe('createMfaChallenge', () => {
    it('should create MFA challenge successfully', async () => {
      cacheService.setWithExpiry.mockResolvedValue(true);

      const result = await service.createMfaChallenge(mockUserId, mockEmail);

      expect(result.mfaRequired).toBe(true);
      expect(result.challengeToken).toBeDefined();
      expect(typeof result.challengeToken).toBe('string');
      expect(result.expiresIn).toBe(CACHE_TTL.MFA_CHALLENGE);
      expect(result.message).toContain('MFA verification required');
      expect(cacheService.setWithExpiry).toHaveBeenCalled();
    });

    it('should throw BadRequestException when cache fails', async () => {
      cacheService.setWithExpiry.mockResolvedValue(false);

      await expect(service.createMfaChallenge(mockUserId, mockEmail)).rejects.toThrow(
        'Failed to create MFA challenge. Please try again.',
      );
    });
  });

  describe('verifyMfaChallenge', () => {
    const mockChallengeData = {
      userId: mockUserId,
      email: mockEmail,
      challengeToken: mockChallengeToken,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
    };

    it('should verify MFA challenge with valid TOTP code', async () => {
      cacheService.get.mockResolvedValue(JSON.stringify(mockChallengeData));
      prismaService.user.findUnique.mockResolvedValue(createMockUserWithMfa() as any);
      totpService.decryptSecret.mockReturnValue(mockSecret);
      totpService.verifyToken.mockResolvedValue(true);
      cacheService.del.mockResolvedValue(1);
      prismaService.user.update.mockResolvedValue(createMockUserWithMfa() as any);
      jwtService.sign.mockReturnValue('mock-jwt-token');
      refreshTokenService.createTokenFamily.mockReturnValue('mock-family-id');
      refreshTokenService.storeRefreshToken.mockResolvedValue(undefined);

      const result = await service.verifyMfaChallenge(mockChallengeToken, mockTotpCode);

      expect(result.accessToken).toBeDefined();
      expect(result.refreshToken).toBeDefined();
      expect(result.user.id).toBe(mockUserId);
      expect(result.user.email).toBe(mockEmail);
      expect(cacheService.del).toHaveBeenCalled();
    });

    it('should throw UnauthorizedException when challenge not found', async () => {
      cacheService.get.mockResolvedValue(null);

      await expect(service.verifyMfaChallenge(mockChallengeToken, mockTotpCode)).rejects.toThrow(
        'Invalid or expired MFA challenge',
      );
    });

    it('should throw UnauthorizedException when user not found', async () => {
      cacheService.get.mockResolvedValue(JSON.stringify(mockChallengeData));
      prismaService.user.findUnique.mockResolvedValue(null);
      cacheService.del.mockResolvedValue(1);

      await expect(service.verifyMfaChallenge(mockChallengeToken, mockTotpCode)).rejects.toThrow(
        'User not found',
      );
    });

    it('should throw UnauthorizedException when MFA is not enabled', async () => {
      cacheService.get.mockResolvedValue(JSON.stringify(mockChallengeData));
      prismaService.user.findUnique.mockResolvedValue(createMockUserWithoutMfa() as any);
      cacheService.del.mockResolvedValue(1);

      await expect(service.verifyMfaChallenge(mockChallengeToken, mockTotpCode)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should throw UnauthorizedException when TOTP code is invalid', async () => {
      cacheService.get.mockResolvedValue(JSON.stringify(mockChallengeData));
      prismaService.user.findUnique.mockResolvedValue(createMockUserWithMfa() as any);
      totpService.decryptSecret.mockReturnValue(mockSecret);
      totpService.verifyToken.mockResolvedValue(false);

      await expect(service.verifyMfaChallenge(mockChallengeToken, 'invalid')).rejects.toThrow(
        'Invalid TOTP code',
      );
    });
  });

  describe('verifyMfaChallengeWithRecoveryCode', () => {
    const mockChallengeData = {
      userId: mockUserId,
      email: mockEmail,
      challengeToken: mockChallengeToken,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
    };

    it('should verify MFA challenge with valid recovery code', async () => {
      cacheService.get.mockResolvedValue(JSON.stringify(mockChallengeData));
      prismaService.user.findUnique.mockResolvedValue(createMockUserWithMfa() as any);
      recoveryCodesService.validateRecoveryCode.mockResolvedValue(0);
      recoveryCodesService.markCodeAsUsed.mockReturnValue([
        { hash: 'hash1', used: true, usedAt: new Date().toISOString() },
        ...mockStoredRecoveryCodes.slice(1),
      ]);
      cacheService.del.mockResolvedValue(1);
      prismaService.user.update.mockResolvedValue(createMockUserWithMfa() as any);
      jwtService.sign.mockReturnValue('mock-jwt-token');
      refreshTokenService.createTokenFamily.mockReturnValue('mock-family-id');
      refreshTokenService.storeRefreshToken.mockResolvedValue(undefined);

      const result = await service.verifyMfaChallengeWithRecoveryCode(
        mockChallengeToken,
        'ABCD-1234',
      );

      expect(result.accessToken).toBeDefined();
      expect(result.refreshToken).toBeDefined();
      expect(result.user.id).toBe(mockUserId);
      expect(recoveryCodesService.markCodeAsUsed).toHaveBeenCalledWith(mockStoredRecoveryCodes, 0);
    });

    it('should throw UnauthorizedException when challenge not found', async () => {
      cacheService.get.mockResolvedValue(null);

      await expect(
        service.verifyMfaChallengeWithRecoveryCode(mockChallengeToken, 'ABCD-1234'),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException when user not found', async () => {
      cacheService.get.mockResolvedValue(JSON.stringify(mockChallengeData));
      prismaService.user.findUnique.mockResolvedValue(null);
      cacheService.del.mockResolvedValue(1);

      await expect(
        service.verifyMfaChallengeWithRecoveryCode(mockChallengeToken, 'ABCD-1234'),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException when MFA is not enabled', async () => {
      cacheService.get.mockResolvedValue(JSON.stringify(mockChallengeData));
      prismaService.user.findUnique.mockResolvedValue(createMockUserWithoutMfa() as any);
      cacheService.del.mockResolvedValue(1);

      await expect(
        service.verifyMfaChallengeWithRecoveryCode(mockChallengeToken, 'ABCD-1234'),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException when recovery code is invalid', async () => {
      cacheService.get.mockResolvedValue(JSON.stringify(mockChallengeData));
      prismaService.user.findUnique.mockResolvedValue(createMockUserWithMfa() as any);
      recoveryCodesService.validateRecoveryCode.mockResolvedValue(-1);

      await expect(
        service.verifyMfaChallengeWithRecoveryCode(mockChallengeToken, 'INVALID'),
      ).rejects.toThrow('Invalid recovery code');
    });
  });

  describe('edge cases', () => {
    it('should handle user with empty settings object', async () => {
      prismaService.user.findUnique.mockResolvedValue({
        id: mockUserId,
        settings: {},
      } as any);

      const result = await service.isMfaEnabled(mockUserId);

      expect(result).toBe(false);
    });

    it('should handle user with settings but no mfa key', async () => {
      prismaService.user.findUnique.mockResolvedValue({
        id: mockUserId,
        settings: { theme: 'dark' },
      } as any);

      const result = await service.isMfaEnabled(mockUserId);

      expect(result).toBe(false);
    });

    it('should parse time string correctly for token expiration', async () => {
      const mockChallengeData = {
        userId: mockUserId,
        email: mockEmail,
        challengeToken: mockChallengeToken,
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
      };

      cacheService.get.mockResolvedValue(JSON.stringify(mockChallengeData));
      prismaService.user.findUnique.mockResolvedValue(createMockUserWithMfa() as any);
      totpService.decryptSecret.mockReturnValue(mockSecret);
      totpService.verifyToken.mockResolvedValue(true);
      cacheService.del.mockResolvedValue(1);
      prismaService.user.update.mockResolvedValue(createMockUserWithMfa() as any);
      jwtService.sign.mockReturnValue('mock-jwt-token');
      refreshTokenService.createTokenFamily.mockReturnValue('mock-family-id');
      refreshTokenService.storeRefreshToken.mockResolvedValue(undefined);

      const result = await service.verifyMfaChallenge(mockChallengeToken, mockTotpCode);

      expect(result.expiresIn).toBeGreaterThan(0);
      expect(typeof result.expiresIn).toBe('number');
    });

    it('should handle MFA settings with missing optional fields', async () => {
      const userWithMinimalMfa = {
        id: mockUserId,
        settings: {
          mfa: {
            enabled: true,
            totpSecret: mockEncryptedSecret,
          },
        },
      };

      prismaService.user.findUnique.mockResolvedValue(userWithMinimalMfa as any);
      recoveryCodesService.countRemainingCodes.mockReturnValue(0);

      const result = await service.getMfaStatus(mockUserId);

      expect(result.mfaEnabled).toBe(true);
      expect(result.recoveryCodesRemaining).toBe(0);
      expect(result.mfaEnabledAt).toBeNull();
    });
  });
});
