import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { TokenBlacklistService } from './token-blacklist.service.js';
import { CacheService } from '../../cache/cache.service.js';
import { CACHE_TTL } from '../../cache/cache.constants.js';
import * as crypto from 'crypto';

// ============================================================================
// MOCK DATA
// ============================================================================

const mockToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.token';
const mockTokenHash = crypto.createHash('sha256').update(mockToken).digest('hex');

// ============================================================================
// TEST SUITE
// ============================================================================

describe('TokenBlacklistService', () => {
  let service: TokenBlacklistService;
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
        TokenBlacklistService,
        { provide: CacheService, useValue: mockCacheService },
      ],
    }).compile();

    service = module.get<TokenBlacklistService>(TokenBlacklistService);
    cacheService = module.get(CacheService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ==========================================================================
  // ADD TO BLACKLIST
  // ==========================================================================

  describe('addToBlacklist', () => {
    it('should add token hash to cache with default TTL', async () => {
      cacheService.setWithExpiry.mockResolvedValue(true);

      await service.addToBlacklist(mockToken);

      expect(cacheService.setWithExpiry).toHaveBeenCalledWith(
        `auth:blacklist:${mockTokenHash}`,
        '1',
        CACHE_TTL.TOKEN_BLACKLIST,
      );
    });

    it('should add token hash to cache with custom TTL', async () => {
      cacheService.setWithExpiry.mockResolvedValue(true);
      const customTTL = 3600;

      await service.addToBlacklist(mockToken, customTTL);

      expect(cacheService.setWithExpiry).toHaveBeenCalledWith(
        `auth:blacklist:${mockTokenHash}`,
        '1',
        customTTL,
      );
    });

    it('should store hash instead of raw token', async () => {
      cacheService.setWithExpiry.mockResolvedValue(true);

      await service.addToBlacklist(mockToken);

      const calledKey = cacheService.setWithExpiry.mock.calls[0][0];
      expect(calledKey).not.toContain(mockToken);
      expect(calledKey).toContain(mockTokenHash);
    });

    it('should not throw when cache operation fails', async () => {
      cacheService.setWithExpiry.mockResolvedValue(false);

      await expect(service.addToBlacklist(mockToken)).resolves.not.toThrow();
    });
  });

  // ==========================================================================
  // IS BLACKLISTED
  // ==========================================================================

  describe('isBlacklisted', () => {
    it('should return true for blacklisted token', async () => {
      cacheService.exists.mockResolvedValue(true);

      const result = await service.isBlacklisted(mockToken);

      expect(result).toBe(true);
    });

    it('should return false for non-blacklisted token', async () => {
      cacheService.exists.mockResolvedValue(false);

      const result = await service.isBlacklisted(mockToken);

      expect(result).toBe(false);
    });

    it('should check using token hash', async () => {
      cacheService.exists.mockResolvedValue(true);

      await service.isBlacklisted(mockToken);

      expect(cacheService.exists).toHaveBeenCalledWith(`auth:blacklist:${mockTokenHash}`);
    });

    it('should produce same hash for same token', async () => {
      cacheService.exists.mockResolvedValue(true);

      await service.isBlacklisted(mockToken);
      await service.isBlacklisted(mockToken);

      const calls = cacheService.exists.mock.calls;
      expect(calls[0][0]).toBe(calls[1][0]);
    });
  });

  // ==========================================================================
  // REMOVE FROM BLACKLIST
  // ==========================================================================

  describe('removeFromBlacklist', () => {
    it('should delete token from cache', async () => {
      cacheService.del.mockResolvedValue(1);

      await service.removeFromBlacklist(mockToken);

      expect(cacheService.del).toHaveBeenCalledWith(`auth:blacklist:${mockTokenHash}`);
    });

    it('should not throw if token does not exist', async () => {
      cacheService.del.mockResolvedValue(0);

      await expect(service.removeFromBlacklist(mockToken)).resolves.not.toThrow();
    });
  });

  // ==========================================================================
  // CLEAR BLACKLIST
  // ==========================================================================

  describe('clearBlacklist', () => {
    it('should delete all blacklisted tokens', async () => {
      const mockKeys = [
        `auth:blacklist:${mockTokenHash}`,
        'auth:blacklist:hash2',
        'auth:blacklist:hash3',
      ];
      cacheService.keys.mockResolvedValue(mockKeys);
      cacheService.del.mockResolvedValue(1);

      await service.clearBlacklist();

      expect(cacheService.keys).toHaveBeenCalledWith('auth:blacklist:*');
      expect(cacheService.del).toHaveBeenCalledTimes(3);
    });

    it('should not throw if no tokens exist', async () => {
      cacheService.keys.mockResolvedValue([]);

      await expect(service.clearBlacklist()).resolves.not.toThrow();
    });

    it('should handle cache errors gracefully', async () => {
      cacheService.keys.mockRejectedValue(new Error('Cache error'));

      await expect(service.clearBlacklist()).resolves.not.toThrow();
    });
  });

  // ==========================================================================
  // HASH CONSISTENCY
  // ==========================================================================

  describe('hash consistency', () => {
    it('should use SHA256 for hashing', async () => {
      cacheService.setWithExpiry.mockResolvedValue(true);
      cacheService.exists.mockResolvedValue(true);

      await service.addToBlacklist(mockToken);
      await service.isBlacklisted(mockToken);

      const addKey = cacheService.setWithExpiry.mock.calls[0][0];
      const checkKey = cacheService.exists.mock.calls[0][0];
      expect(addKey).toBe(checkKey);
    });

    it('should produce 64-character hex hash', async () => {
      cacheService.setWithExpiry.mockResolvedValue(true);

      await service.addToBlacklist(mockToken);

      const key = cacheService.setWithExpiry.mock.calls[0][0];
      const hash = key.replace('auth:blacklist:', '');
      expect(hash).toHaveLength(64);
      expect(hash).toMatch(/^[a-f0-9]+$/);
    });
  });
});
