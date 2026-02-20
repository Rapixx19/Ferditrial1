import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { PasswordResetService } from './password-reset.service.js';
import { CacheService } from '../../cache/cache.service.js';
import { CACHE_KEYS, CACHE_TTL } from '../../cache/cache.constants.js';

// ============================================================================
// MOCK DATA
// ============================================================================

const mockEmail = 'test@example.com';
const mockToken = 'a'.repeat(64); // 64-char hex token
const mockTokenData = {
  email: mockEmail.toLowerCase(),
  expiresAt: new Date(Date.now() + CACHE_TTL.RESET_TOKEN * 1000).toISOString(),
};
const mockExpiredTokenData = {
  email: mockEmail.toLowerCase(),
  expiresAt: new Date(Date.now() - 1000).toISOString(), // Expired
};

// ============================================================================
// TEST SUITE
// ============================================================================

describe('PasswordResetService', () => {
  let service: PasswordResetService;
  let cacheService: jest.Mocked<CacheService>;

  beforeEach(async () => {
    const mockCacheService = {
      get: jest.fn(),
      set: jest.fn(),
      setWithExpiry: jest.fn(),
      del: jest.fn(),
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

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PasswordResetService,
        { provide: CacheService, useValue: mockCacheService },
      ],
    }).compile();

    service = module.get<PasswordResetService>(PasswordResetService);
    cacheService = module.get(CacheService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ==========================================================================
  // GENERATE RESET TOKEN
  // ==========================================================================

  describe('generateResetToken', () => {
    it('should generate a 64-character hex token', async () => {
      cacheService.setWithExpiry.mockResolvedValue(true);

      const token = await service.generateResetToken(mockEmail);

      expect(token).toHaveLength(64);
      expect(token).toMatch(/^[a-f0-9]+$/);
    });

    it('should store token in cache with correct TTL', async () => {
      cacheService.setWithExpiry.mockResolvedValue(true);

      await service.generateResetToken(mockEmail);

      expect(cacheService.setWithExpiry).toHaveBeenCalledWith(
        expect.stringContaining('auth:reset:'),
        expect.any(String),
        CACHE_TTL.RESET_TOKEN,
      );
    });

    it('should store token data with lowercase email', async () => {
      cacheService.setWithExpiry.mockResolvedValue(true);

      await service.generateResetToken('TEST@EXAMPLE.COM');

      const callArgs = cacheService.setWithExpiry.mock.calls[0];
      const storedData = JSON.parse(callArgs[1]);
      expect(storedData.email).toBe('test@example.com');
    });

    it('should include expiry time in stored data', async () => {
      cacheService.setWithExpiry.mockResolvedValue(true);

      await service.generateResetToken(mockEmail);

      const callArgs = cacheService.setWithExpiry.mock.calls[0];
      const storedData = JSON.parse(callArgs[1]);
      expect(storedData.expiresAt).toBeDefined();
      expect(new Date(storedData.expiresAt).getTime()).toBeGreaterThan(Date.now());
    });

    it('should throw BadRequestException when cache storage fails', async () => {
      cacheService.setWithExpiry.mockResolvedValue(false);

      await expect(service.generateResetToken(mockEmail)).rejects.toThrow(BadRequestException);
    });

    it('should generate unique tokens for each call', async () => {
      cacheService.setWithExpiry.mockResolvedValue(true);

      const token1 = await service.generateResetToken(mockEmail);
      const token2 = await service.generateResetToken(mockEmail);

      expect(token1).not.toBe(token2);
    });
  });

  // ==========================================================================
  // VALIDATE RESET TOKEN
  // ==========================================================================

  describe('validateResetToken', () => {
    it('should return token data for valid token', async () => {
      cacheService.get.mockResolvedValue(JSON.stringify(mockTokenData));

      const result = await service.validateResetToken(mockToken);

      expect(result.email).toBe(mockEmail.toLowerCase());
      expect(result.expiresAt).toBeDefined();
    });

    it('should throw BadRequestException for non-existent token', async () => {
      cacheService.get.mockResolvedValue(null);

      await expect(service.validateResetToken('invalid-token')).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for expired token', async () => {
      cacheService.get.mockResolvedValue(JSON.stringify(mockExpiredTokenData));
      cacheService.del.mockResolvedValue(1);

      await expect(service.validateResetToken(mockToken)).rejects.toThrow(BadRequestException);
    });

    it('should clean up expired token from cache', async () => {
      cacheService.get.mockResolvedValue(JSON.stringify(mockExpiredTokenData));
      cacheService.del.mockResolvedValue(1);

      await expect(service.validateResetToken(mockToken)).rejects.toThrow();

      expect(cacheService.del).toHaveBeenCalled();
    });

    it('should use correct cache key format', async () => {
      cacheService.get.mockResolvedValue(JSON.stringify(mockTokenData));

      await service.validateResetToken(mockToken);

      expect(cacheService.get).toHaveBeenCalledWith(CACHE_KEYS.RESET_TOKEN(mockToken));
    });
  });

  // ==========================================================================
  // GET EMAIL FROM TOKEN
  // ==========================================================================

  describe('getEmailFromToken', () => {
    it('should return email for valid token', async () => {
      cacheService.get.mockResolvedValue(JSON.stringify(mockTokenData));

      const email = await service.getEmailFromToken(mockToken);

      expect(email).toBe(mockEmail.toLowerCase());
    });

    it('should throw BadRequestException for invalid token', async () => {
      cacheService.get.mockResolvedValue(null);

      await expect(service.getEmailFromToken('invalid-token')).rejects.toThrow(BadRequestException);
    });
  });

  // ==========================================================================
  // INVALIDATE TOKEN
  // ==========================================================================

  describe('invalidateToken', () => {
    it('should delete token from cache', async () => {
      cacheService.del.mockResolvedValue(1);

      await service.invalidateToken(mockToken);

      expect(cacheService.del).toHaveBeenCalledWith(CACHE_KEYS.RESET_TOKEN(mockToken));
    });

    it('should not throw if token does not exist', async () => {
      cacheService.del.mockResolvedValue(0);

      await expect(service.invalidateToken('non-existent-token')).resolves.not.toThrow();
    });
  });

  // ==========================================================================
  // CLEAR ALL TOKENS
  // ==========================================================================

  describe('clearAllTokens', () => {
    it('should delete all reset tokens matching pattern', async () => {
      const mockKeys = ['auth:reset:token1', 'auth:reset:token2', 'auth:reset:token3'];
      cacheService.keys.mockResolvedValue(mockKeys);
      cacheService.del.mockResolvedValue(1);

      await service.clearAllTokens();

      expect(cacheService.keys).toHaveBeenCalledWith('auth:reset:*');
      expect(cacheService.del).toHaveBeenCalledTimes(3);
    });

    it('should not throw if no tokens exist', async () => {
      cacheService.keys.mockResolvedValue([]);

      await expect(service.clearAllTokens()).resolves.not.toThrow();
    });

    it('should handle cache errors gracefully', async () => {
      cacheService.keys.mockRejectedValue(new Error('Cache error'));

      await expect(service.clearAllTokens()).resolves.not.toThrow();
    });
  });
});
