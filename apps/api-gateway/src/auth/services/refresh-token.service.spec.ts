import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import {
  RefreshTokenService,
  RefreshTokenData,
} from './refresh-token.service.js';
import { CacheService } from '../../cache/cache.service.js';
import { CACHE_KEYS, CACHE_TTL } from '../../cache/cache.constants.js';
import * as crypto from 'crypto';

// ============================================================================
// MOCK DATA
// ============================================================================

const mockToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.mockRefreshToken';
const mockTokenHash = crypto.createHash('sha256').update(mockToken).digest('hex');
const mockFamilyId = '550e8400-e29b-41d4-a716-446655440000';
const mockUserId = 'user-123';
const mockEmail = 'test@example.com';

const mockTokenData: RefreshTokenData = {
  familyId: mockFamilyId,
  userId: mockUserId,
  email: mockEmail,
  createdAt: Date.now(),
  used: false,
};

const mockUsedTokenData: RefreshTokenData = {
  ...mockTokenData,
  used: true,
};

// ============================================================================
// TEST SUITE
// ============================================================================

describe('RefreshTokenService', () => {
  let service: RefreshTokenService;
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
        RefreshTokenService,
        { provide: CacheService, useValue: mockCacheService },
      ],
    }).compile();

    service = module.get<RefreshTokenService>(RefreshTokenService);
    cacheService = module.get(CacheService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ==========================================================================
  // CREATE TOKEN FAMILY
  // ==========================================================================

  describe('createTokenFamily', () => {
    it('should return a valid UUID', () => {
      const familyId = service.createTokenFamily();

      expect(familyId).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
      );
    });

    it('should generate unique IDs', () => {
      const id1 = service.createTokenFamily();
      const id2 = service.createTokenFamily();

      expect(id1).not.toBe(id2);
    });
  });

  // ==========================================================================
  // STORE REFRESH TOKEN
  // ==========================================================================

  describe('storeRefreshToken', () => {
    it('should store token data in cache', async () => {
      cacheService.setWithExpiry.mockResolvedValue(true);
      cacheService.sadd.mockResolvedValue(1);
      cacheService.expireSet.mockResolvedValue(true);

      await service.storeRefreshToken(mockToken, {
        familyId: mockFamilyId,
        userId: mockUserId,
        email: mockEmail,
      });

      expect(cacheService.setWithExpiry).toHaveBeenCalledWith(
        CACHE_KEYS.REFRESH_TOKEN(mockTokenHash),
        expect.any(String),
        CACHE_TTL.REFRESH_TOKEN,
      );
    });

    it('should store token data with correct structure', async () => {
      cacheService.setWithExpiry.mockResolvedValue(true);
      cacheService.sadd.mockResolvedValue(1);
      cacheService.expireSet.mockResolvedValue(true);

      await service.storeRefreshToken(mockToken, {
        familyId: mockFamilyId,
        userId: mockUserId,
        email: mockEmail,
      });

      const storedData = JSON.parse(cacheService.setWithExpiry.mock.calls[0][1]);
      expect(storedData).toMatchObject({
        familyId: mockFamilyId,
        userId: mockUserId,
        email: mockEmail,
        used: false,
      });
      expect(storedData.createdAt).toBeDefined();
    });

    it('should add token hash to family set', async () => {
      cacheService.setWithExpiry.mockResolvedValue(true);
      cacheService.sadd.mockResolvedValue(1);
      cacheService.expireSet.mockResolvedValue(true);

      await service.storeRefreshToken(mockToken, {
        familyId: mockFamilyId,
        userId: mockUserId,
        email: mockEmail,
      });

      expect(cacheService.sadd).toHaveBeenCalledWith(
        CACHE_KEYS.REFRESH_TOKEN_FAMILY(mockFamilyId),
        mockTokenHash,
      );
    });

    it('should set TTL on family set', async () => {
      cacheService.setWithExpiry.mockResolvedValue(true);
      cacheService.sadd.mockResolvedValue(1);
      cacheService.expireSet.mockResolvedValue(true);

      await service.storeRefreshToken(mockToken, {
        familyId: mockFamilyId,
        userId: mockUserId,
        email: mockEmail,
      });

      expect(cacheService.expireSet).toHaveBeenCalledWith(
        CACHE_KEYS.REFRESH_TOKEN_FAMILY(mockFamilyId),
        CACHE_TTL.REFRESH_TOKEN,
      );
    });

    it('should accept custom TTL', async () => {
      cacheService.setWithExpiry.mockResolvedValue(true);
      cacheService.sadd.mockResolvedValue(1);
      cacheService.expireSet.mockResolvedValue(true);
      const customTTL = 3600;

      await service.storeRefreshToken(
        mockToken,
        {
          familyId: mockFamilyId,
          userId: mockUserId,
          email: mockEmail,
        },
        customTTL,
      );

      expect(cacheService.setWithExpiry).toHaveBeenCalledWith(
        expect.any(String),
        expect.any(String),
        customTTL,
      );
    });
  });

  // ==========================================================================
  // VALIDATE AND ROTATE
  // ==========================================================================

  describe('validateAndRotate', () => {
    it('should return valid result for unused token', async () => {
      // setNX returns true = first use (atomically claimed)
      cacheService.setNX.mockResolvedValue(true);
      cacheService.get.mockResolvedValue(JSON.stringify(mockTokenData));
      cacheService.set.mockResolvedValue(true);

      const result = await service.validateAndRotate(mockToken);

      expect(result.valid).toBe(true);
      expect(result.userId).toBe(mockUserId);
      expect(result.email).toBe(mockEmail);
      expect(result.familyId).toBe(mockFamilyId);
    });

    it('should mark token as used after validation', async () => {
      cacheService.setNX.mockResolvedValue(true);
      cacheService.get.mockResolvedValue(JSON.stringify(mockTokenData));
      cacheService.set.mockResolvedValue(true);

      await service.validateAndRotate(mockToken);

      // Check that token data was updated with used: true
      const updatedData = JSON.parse(cacheService.set.mock.calls[0][1]);
      expect(updatedData.used).toBe(true);
    });

    it('should atomically claim token with setNX', async () => {
      cacheService.setNX.mockResolvedValue(true);
      cacheService.get.mockResolvedValue(JSON.stringify(mockTokenData));
      cacheService.set.mockResolvedValue(true);

      await service.validateAndRotate(mockToken);

      // Service uses setNX for atomic token claiming (race-condition safe)
      expect(cacheService.setNX).toHaveBeenCalledWith(
        CACHE_KEYS.REFRESH_TOKEN_USED(mockTokenHash),
        '1',
        CACHE_TTL.REFRESH_TOKEN_USED,
      );
    });

    it('should detect token reuse and invalidate family', async () => {
      // setNX returns false = token already claimed (reuse detected!)
      cacheService.setNX.mockResolvedValue(false);
      cacheService.get.mockResolvedValue(JSON.stringify(mockTokenData));
      cacheService.smembers.mockResolvedValue([mockTokenHash]);
      cacheService.del.mockResolvedValue(1);
      cacheService.setWithExpiry.mockResolvedValue(true);
      cacheService.delSet.mockResolvedValue(1);

      const result = await service.validateAndRotate(mockToken);

      expect(result.valid).toBe(false);
      expect(result.theftDetected).toBe(true);
      expect(result.error).toContain('already been used');
    });

    it('should return invalid for non-existent token', async () => {
      cacheService.setNX.mockResolvedValue(true);
      cacheService.get.mockResolvedValue(null);

      const result = await service.validateAndRotate(mockToken);

      expect(result.valid).toBe(false);
      expect(result.error).toContain('Invalid or expired');
    });

    it('should invalidate family when reuse detected via setNX', async () => {
      // setNX returns false = concurrent reuse detected
      cacheService.setNX.mockResolvedValue(false);
      cacheService.get.mockResolvedValue(JSON.stringify(mockTokenData));
      cacheService.smembers.mockResolvedValue([mockTokenHash]);
      cacheService.del.mockResolvedValue(1);
      cacheService.setWithExpiry.mockResolvedValue(true);
      cacheService.delSet.mockResolvedValue(1);

      const result = await service.validateAndRotate(mockToken);

      expect(result.valid).toBe(false);
      expect(result.theftDetected).toBe(true);
      // Verify family invalidation was triggered
      expect(cacheService.smembers).toHaveBeenCalled();
      expect(cacheService.delSet).toHaveBeenCalled();
    });
  });

  // ==========================================================================
  // INVALIDATE TOKEN FAMILY
  // ==========================================================================

  describe('invalidateTokenFamily', () => {
    it('should delete all tokens in family', async () => {
      const tokenHashes = ['hash1', 'hash2', 'hash3'];
      cacheService.smembers.mockResolvedValue(tokenHashes);
      cacheService.del.mockResolvedValue(1);
      cacheService.setWithExpiry.mockResolvedValue(true);
      cacheService.delSet.mockResolvedValue(1);

      await service.invalidateTokenFamily(mockFamilyId, 'Test invalidation');

      expect(cacheService.smembers).toHaveBeenCalledWith(
        CACHE_KEYS.REFRESH_TOKEN_FAMILY(mockFamilyId),
      );
      expect(cacheService.del).toHaveBeenCalledTimes(3);
    });

    it('should mark all tokens as used', async () => {
      const tokenHashes = ['hash1', 'hash2'];
      cacheService.smembers.mockResolvedValue(tokenHashes);
      cacheService.del.mockResolvedValue(1);
      cacheService.setWithExpiry.mockResolvedValue(true);
      cacheService.delSet.mockResolvedValue(1);

      await service.invalidateTokenFamily(mockFamilyId, 'Test invalidation');

      // Should call setWithExpiry for each token's used key
      expect(cacheService.setWithExpiry).toHaveBeenCalledTimes(2);
    });

    it('should delete the family set', async () => {
      cacheService.smembers.mockResolvedValue([]);
      cacheService.delSet.mockResolvedValue(1);

      await service.invalidateTokenFamily(mockFamilyId, 'Test invalidation');

      expect(cacheService.delSet).toHaveBeenCalledWith(
        CACHE_KEYS.REFRESH_TOKEN_FAMILY(mockFamilyId),
      );
    });

    it('should handle empty family gracefully', async () => {
      cacheService.smembers.mockResolvedValue([]);
      cacheService.delSet.mockResolvedValue(0);

      await expect(
        service.invalidateTokenFamily(mockFamilyId, 'Test invalidation'),
      ).resolves.not.toThrow();
    });

    it('should handle cache errors gracefully', async () => {
      cacheService.smembers.mockRejectedValue(new Error('Cache error'));

      await expect(
        service.invalidateTokenFamily(mockFamilyId, 'Test invalidation'),
      ).resolves.not.toThrow();
    });
  });

  // ==========================================================================
  // INVALIDATE TOKEN
  // ==========================================================================

  describe('invalidateToken', () => {
    it('should remove token from family and delete it', async () => {
      cacheService.get.mockResolvedValue(JSON.stringify(mockTokenData));
      cacheService.srem.mockResolvedValue(1);
      cacheService.del.mockResolvedValue(1);
      cacheService.setWithExpiry.mockResolvedValue(true);

      await service.invalidateToken(mockToken);

      expect(cacheService.srem).toHaveBeenCalledWith(
        CACHE_KEYS.REFRESH_TOKEN_FAMILY(mockFamilyId),
        mockTokenHash,
      );
      expect(cacheService.del).toHaveBeenCalledWith(
        CACHE_KEYS.REFRESH_TOKEN(mockTokenHash),
      );
    });

    it('should mark token as used', async () => {
      cacheService.get.mockResolvedValue(JSON.stringify(mockTokenData));
      cacheService.srem.mockResolvedValue(1);
      cacheService.del.mockResolvedValue(1);
      cacheService.setWithExpiry.mockResolvedValue(true);

      await service.invalidateToken(mockToken);

      expect(cacheService.setWithExpiry).toHaveBeenCalledWith(
        CACHE_KEYS.REFRESH_TOKEN_USED(mockTokenHash),
        '1',
        CACHE_TTL.REFRESH_TOKEN_USED,
      );
    });

    it('should handle non-existent token gracefully', async () => {
      cacheService.get.mockResolvedValue(null);
      cacheService.del.mockResolvedValue(0);
      cacheService.setWithExpiry.mockResolvedValue(true);

      await expect(service.invalidateToken(mockToken)).resolves.not.toThrow();
    });
  });

  // ==========================================================================
  // INVALIDATE ALL USER TOKENS
  // ==========================================================================

  describe('invalidateAllUserTokens', () => {
    it('should find and invalidate all families with user tokens', async () => {
      const familyKey = 'auth:refresh:family:family1';
      cacheService.keys.mockResolvedValue([familyKey]);
      cacheService.smembers.mockResolvedValue([mockTokenHash]);
      cacheService.get.mockResolvedValue(JSON.stringify(mockTokenData));
      cacheService.del.mockResolvedValue(1);
      cacheService.setWithExpiry.mockResolvedValue(true);
      cacheService.delSet.mockResolvedValue(1);

      await service.invalidateAllUserTokens(mockUserId);

      expect(cacheService.keys).toHaveBeenCalledWith('auth:refresh:family:*');
    });

    it('should not invalidate families without matching user', async () => {
      const familyKey = 'auth:refresh:family:family1';
      const differentUserData = { ...mockTokenData, userId: 'different-user' };
      cacheService.keys.mockResolvedValue([familyKey]);
      cacheService.smembers.mockResolvedValue([mockTokenHash]);
      cacheService.get.mockResolvedValue(JSON.stringify(differentUserData));

      await service.invalidateAllUserTokens(mockUserId);

      expect(cacheService.delSet).not.toHaveBeenCalled();
    });

    it('should handle cache errors gracefully', async () => {
      cacheService.keys.mockRejectedValue(new Error('Cache error'));

      await expect(
        service.invalidateAllUserTokens(mockUserId),
      ).resolves.not.toThrow();
    });

    it('should handle empty results gracefully', async () => {
      cacheService.keys.mockResolvedValue([]);

      await expect(
        service.invalidateAllUserTokens(mockUserId),
      ).resolves.not.toThrow();
    });
  });

  // ==========================================================================
  // HASH CONSISTENCY
  // ==========================================================================

  describe('hash consistency', () => {
    it('should use same hash for store and validate operations', async () => {
      cacheService.setWithExpiry.mockResolvedValue(true);
      cacheService.sadd.mockResolvedValue(1);
      cacheService.expireSet.mockResolvedValue(true);
      cacheService.setNX.mockResolvedValue(true);
      cacheService.get.mockResolvedValue(JSON.stringify(mockTokenData));
      cacheService.set.mockResolvedValue(true);

      await service.storeRefreshToken(mockToken, {
        familyId: mockFamilyId,
        userId: mockUserId,
        email: mockEmail,
      });

      await service.validateAndRotate(mockToken);

      // Get the keys used in both operations
      const storeKey = cacheService.setWithExpiry.mock.calls[0][0];
      const validateKey = cacheService.get.mock.calls[0][0];

      expect(storeKey).toBe(validateKey);
    });
  });
});
