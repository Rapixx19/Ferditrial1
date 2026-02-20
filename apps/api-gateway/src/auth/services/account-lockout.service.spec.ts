import { Test, TestingModule } from '@nestjs/testing';
import { AccountLockoutService, LockoutStatus } from './account-lockout.service.js';
import { CacheService } from '../../cache/cache.service.js';

describe('AccountLockoutService', () => {
  let service: AccountLockoutService;
  let cacheService: jest.Mocked<CacheService>;

  // Mock cache data store
  const mockStore = new Map<string, { value: string; expiry?: number }>();

  beforeEach(async () => {
    mockStore.clear();

    const mockCacheService = {
      get: jest.fn().mockImplementation((key: string) => {
        const item = mockStore.get(key);
        if (item && item.expiry && Date.now() > item.expiry) {
          mockStore.delete(key);
          return Promise.resolve(null);
        }
        return Promise.resolve(item?.value ?? null);
      }),
      set: jest.fn().mockImplementation((key: string, value: string, ttl?: number) => {
        mockStore.set(key, {
          value,
          expiry: ttl ? Date.now() + ttl * 1000 : undefined,
        });
        return Promise.resolve(true);
      }),
      setWithExpiry: jest.fn().mockImplementation((key: string, value: string, ttl: number) => {
        mockStore.set(key, {
          value,
          expiry: Date.now() + ttl * 1000,
        });
        return Promise.resolve(true);
      }),
      del: jest.fn().mockImplementation((key: string) => {
        mockStore.delete(key);
        return Promise.resolve(1);
      }),
      exists: jest.fn().mockImplementation((key: string) => {
        const item = mockStore.get(key);
        if (item && item.expiry && Date.now() > item.expiry) {
          mockStore.delete(key);
          return Promise.resolve(false);
        }
        return Promise.resolve(mockStore.has(key));
      }),
      incr: jest.fn().mockImplementation((key: string) => {
        const item = mockStore.get(key);
        const newValue = item ? parseInt(item.value, 10) + 1 : 1;
        mockStore.set(key, { value: String(newValue), expiry: item?.expiry });
        return Promise.resolve(newValue);
      }),
      expire: jest.fn().mockImplementation((key: string, ttl: number) => {
        const item = mockStore.get(key);
        if (item) {
          item.expiry = Date.now() + ttl * 1000;
        }
        return Promise.resolve(true);
      }),
      ttl: jest.fn().mockImplementation((key: string) => {
        const item = mockStore.get(key);
        if (!item?.expiry) return Promise.resolve(-1);
        const remaining = Math.ceil((item.expiry - Date.now()) / 1000);
        return Promise.resolve(remaining > 0 ? remaining : -1);
      }),
      keys: jest.fn().mockResolvedValue([]),
      sadd: jest.fn().mockResolvedValue(1),
      smembers: jest.fn().mockResolvedValue([]),
      srem: jest.fn().mockResolvedValue(1),
      expireSet: jest.fn().mockResolvedValue(true),
      delSet: jest.fn().mockResolvedValue(1),
      setNX: jest.fn().mockResolvedValue(true),
      isConnected: jest.fn().mockReturnValue(true),
      ping: jest.fn().mockResolvedValue(true),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [AccountLockoutService, { provide: CacheService, useValue: mockCacheService }],
    }).compile();

    service = module.get<AccountLockoutService>(AccountLockoutService);
    cacheService = module.get(CacheService);
  });

  describe('isLocked', () => {
    it('should return not locked for new user', async () => {
      const status = await service.isLocked('user@test.com');

      expect(status.isLocked).toBe(false);
      expect(status.failedAttempts).toBe(0);
      expect(status.remainingAttempts).toBe(5);
    });

    it('should return locked status when account is locked', async () => {
      // Manually set lockout
      mockStore.set('auth:lockout:user@test.com', {
        value: 'locked',
        expiry: Date.now() + 900000, // 15 minutes
      });

      const status = await service.isLocked('user@test.com');

      expect(status.isLocked).toBe(true);
      expect(status.remainingAttempts).toBe(0);
      expect(status.lockoutExpiresAt).toBeDefined();
      expect(status.lockoutRemainingSeconds).toBeGreaterThan(0);
    });

    it('should return failed attempts count', async () => {
      mockStore.set('auth:attempts:user@test.com', {
        value: '3',
        expiry: Date.now() + 900000,
      });

      const status = await service.isLocked('user@test.com');

      expect(status.isLocked).toBe(false);
      expect(status.failedAttempts).toBe(3);
      expect(status.remainingAttempts).toBe(2);
    });
  });

  describe('recordFailedAttempt', () => {
    it('should increment failed attempts', async () => {
      const status1 = await service.recordFailedAttempt('user@test.com');
      expect(status1.failedAttempts).toBe(1);
      expect(status1.remainingAttempts).toBe(4);
      expect(status1.isLocked).toBe(false);

      const status2 = await service.recordFailedAttempt('user@test.com');
      expect(status2.failedAttempts).toBe(2);
      expect(status2.remainingAttempts).toBe(3);
      expect(status2.isLocked).toBe(false);
    });

    it('should lock account after max attempts (5)', async () => {
      let status: LockoutStatus;

      // Record 4 failed attempts
      for (let i = 0; i < 4; i++) {
        status = await service.recordFailedAttempt('user@test.com');
        expect(status.isLocked).toBe(false);
      }

      // 5th attempt should trigger lockout
      status = await service.recordFailedAttempt('user@test.com');
      expect(status.isLocked).toBe(true);
      expect(status.failedAttempts).toBe(5);
      expect(status.remainingAttempts).toBe(0);
      expect(status.lockoutExpiresAt).toBeDefined();
    });

    it('should return locked status if already locked', async () => {
      // Lock the account first
      mockStore.set('auth:lockout:user@test.com', {
        value: 'locked',
        expiry: Date.now() + 900000,
      });

      const status = await service.recordFailedAttempt('user@test.com');

      expect(status.isLocked).toBe(true);
      expect(cacheService.incr).not.toHaveBeenCalled();
    });

    it('should set expiry on first failed attempt', async () => {
      await service.recordFailedAttempt('user@test.com');

      expect(cacheService.expire).toHaveBeenCalledWith(
        'auth:attempts:user@test.com',
        15 * 60, // 15 minutes
      );
    });
  });

  describe('resetAttempts', () => {
    it('should clear failed attempts on successful login', async () => {
      // Record some failed attempts
      await service.recordFailedAttempt('user@test.com');
      await service.recordFailedAttempt('user@test.com');

      // Reset on successful login
      await service.resetAttempts('user@test.com');

      const status = await service.isLocked('user@test.com');
      expect(status.failedAttempts).toBe(0);
      expect(status.remainingAttempts).toBe(5);
    });
  });

  describe('unlockAccount', () => {
    it('should manually unlock a locked account', async () => {
      // Lock the account
      for (let i = 0; i < 5; i++) {
        await service.recordFailedAttempt('user@test.com');
      }

      let status = await service.isLocked('user@test.com');
      expect(status.isLocked).toBe(true);

      // Manually unlock
      await service.unlockAccount('user@test.com');

      status = await service.isLocked('user@test.com');
      expect(status.isLocked).toBe(false);
      expect(status.failedAttempts).toBe(0);
    });
  });

  describe('getConfig', () => {
    it('should return current lockout configuration', () => {
      const config = service.getConfig();

      expect(config.maxAttempts).toBe(5);
      expect(config.lockoutDuration).toBe(15 * 60);
      expect(config.attemptWindow).toBe(15 * 60);
    });
  });

  describe('parallel agents simulation', () => {
    it('should handle concurrent login attempts correctly', async () => {
      // Simulate 10 concurrent failed login attempts
      const attempts = Array(10)
        .fill(null)
        .map(() => service.recordFailedAttempt('concurrent@test.com'));

      const results = await Promise.all(attempts);

      // At least one should result in lockout
      const lockedResults = results.filter((r) => r.isLocked);
      expect(lockedResults.length).toBeGreaterThan(0);

      // Account should be locked after all attempts
      const finalStatus = await service.isLocked('concurrent@test.com');
      expect(finalStatus.isLocked).toBe(true);
    });

    it('should isolate lockout between different users', async () => {
      // Lock user1
      for (let i = 0; i < 5; i++) {
        await service.recordFailedAttempt('user1@test.com');
      }

      // user2 should not be affected
      const user1Status = await service.isLocked('user1@test.com');
      const user2Status = await service.isLocked('user2@test.com');

      expect(user1Status.isLocked).toBe(true);
      expect(user2Status.isLocked).toBe(false);
      expect(user2Status.remainingAttempts).toBe(5);
    });
  });
});
