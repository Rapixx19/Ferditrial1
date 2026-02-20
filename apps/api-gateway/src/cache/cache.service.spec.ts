import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { CacheService } from './cache.service.js';
import { CACHE_ADAPTER } from './interfaces/cache-adapter.interface.js';
import type { CacheAdapter } from './interfaces/cache-adapter.interface.js';

const createMockAdapter = (): jest.Mocked<CacheAdapter> => ({
  get: jest.fn(),
  set: jest.fn(),
  del: jest.fn(),
  exists: jest.fn(),
  expire: jest.fn(),
  ttl: jest.fn(),
  setWithExpiry: jest.fn(),
  incr: jest.fn(),
  sadd: jest.fn(),
  smembers: jest.fn(),
  srem: jest.fn(),
  expireSet: jest.fn(),
  delSet: jest.fn(),
  keys: jest.fn(),
  isConnected: jest.fn(),
  ping: jest.fn(),
  disconnect: jest.fn(),
});

describe('CacheService', () => {
  let service: CacheService;
  let adapter: jest.Mocked<CacheAdapter>;

  beforeEach(async () => {
    adapter = createMockAdapter();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CacheService,
        { provide: CACHE_ADAPTER, useValue: adapter },
      ],
    }).compile();

    service = module.get<CacheService>(CacheService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('get', () => {
    it('should delegate to adapter and return value', async () => {
      adapter.get.mockResolvedValue('cached-value');

      const result = await service.get('test-key');

      expect(adapter.get).toHaveBeenCalledWith('test-key');
      expect(result).toBe('cached-value');
    });

    it('should return null when key does not exist', async () => {
      adapter.get.mockResolvedValue(null);

      const result = await service.get('missing-key');

      expect(result).toBeNull();
    });
  });

  describe('set', () => {
    it('should delegate to adapter without TTL', async () => {
      adapter.set.mockResolvedValue(true);

      const result = await service.set('key', 'value');

      expect(adapter.set).toHaveBeenCalledWith('key', 'value', undefined);
      expect(result).toBe(true);
    });

    it('should delegate to adapter with TTL', async () => {
      adapter.set.mockResolvedValue(true);

      const result = await service.set('key', 'value', 300);

      expect(adapter.set).toHaveBeenCalledWith('key', 'value', 300);
      expect(result).toBe(true);
    });
  });

  describe('del', () => {
    it('should delegate to adapter and return count', async () => {
      adapter.del.mockResolvedValue(1);

      const result = await service.del('key');

      expect(adapter.del).toHaveBeenCalledWith('key');
      expect(result).toBe(1);
    });

    it('should return 0 when key does not exist', async () => {
      adapter.del.mockResolvedValue(0);

      const result = await service.del('missing');

      expect(result).toBe(0);
    });
  });

  describe('exists', () => {
    it('should return true when key exists', async () => {
      adapter.exists.mockResolvedValue(true);

      const result = await service.exists('key');

      expect(adapter.exists).toHaveBeenCalledWith('key');
      expect(result).toBe(true);
    });

    it('should return false when key does not exist', async () => {
      adapter.exists.mockResolvedValue(false);

      const result = await service.exists('missing');

      expect(result).toBe(false);
    });
  });

  describe('expire', () => {
    it('should delegate to adapter', async () => {
      adapter.expire.mockResolvedValue(true);

      const result = await service.expire('key', 600);

      expect(adapter.expire).toHaveBeenCalledWith('key', 600);
      expect(result).toBe(true);
    });
  });

  describe('ttl', () => {
    it('should return TTL in seconds', async () => {
      adapter.ttl.mockResolvedValue(120);

      const result = await service.ttl('key');

      expect(adapter.ttl).toHaveBeenCalledWith('key');
      expect(result).toBe(120);
    });

    it('should return -2 when key does not exist', async () => {
      adapter.ttl.mockResolvedValue(-2);

      const result = await service.ttl('missing');

      expect(result).toBe(-2);
    });
  });

  describe('setWithExpiry', () => {
    it('should delegate to adapter', async () => {
      adapter.setWithExpiry.mockResolvedValue(true);

      const result = await service.setWithExpiry('key', 'value', 300);

      expect(adapter.setWithExpiry).toHaveBeenCalledWith('key', 'value', 300);
      expect(result).toBe(true);
    });
  });

  describe('incr', () => {
    it('should delegate to adapter and return new value', async () => {
      adapter.incr.mockResolvedValue(5);

      const result = await service.incr('counter');

      expect(adapter.incr).toHaveBeenCalledWith('counter');
      expect(result).toBe(5);
    });
  });

  describe('sadd', () => {
    it('should delegate to adapter', async () => {
      adapter.sadd.mockResolvedValue(1);

      const result = await service.sadd('set-key', 'member');

      expect(adapter.sadd).toHaveBeenCalledWith('set-key', 'member');
      expect(result).toBe(1);
    });
  });

  describe('smembers', () => {
    it('should return all members of a set', async () => {
      adapter.smembers.mockResolvedValue(['a', 'b', 'c']);

      const result = await service.smembers('set-key');

      expect(adapter.smembers).toHaveBeenCalledWith('set-key');
      expect(result).toEqual(['a', 'b', 'c']);
    });
  });

  describe('srem', () => {
    it('should delegate to adapter', async () => {
      adapter.srem.mockResolvedValue(1);

      const result = await service.srem('set-key', 'member');

      expect(adapter.srem).toHaveBeenCalledWith('set-key', 'member');
      expect(result).toBe(1);
    });
  });

  describe('expireSet', () => {
    it('should delegate to adapter', async () => {
      adapter.expireSet.mockResolvedValue(true);

      const result = await service.expireSet('set-key', 300);

      expect(adapter.expireSet).toHaveBeenCalledWith('set-key', 300);
      expect(result).toBe(true);
    });
  });

  describe('delSet', () => {
    it('should delegate to adapter', async () => {
      adapter.delSet.mockResolvedValue(1);

      const result = await service.delSet('set-key');

      expect(adapter.delSet).toHaveBeenCalledWith('set-key');
      expect(result).toBe(1);
    });
  });

  describe('keys', () => {
    it('should return matching keys', async () => {
      adapter.keys.mockResolvedValue(['prefix:a', 'prefix:b']);

      const result = await service.keys('prefix:*');

      expect(adapter.keys).toHaveBeenCalledWith('prefix:*');
      expect(result).toEqual(['prefix:a', 'prefix:b']);
    });
  });

  describe('isConnected', () => {
    it('should delegate to adapter', () => {
      adapter.isConnected.mockReturnValue(true);

      const result = service.isConnected();

      expect(adapter.isConnected).toHaveBeenCalled();
      expect(result).toBe(true);
    });

    it('should return false when not connected', () => {
      adapter.isConnected.mockReturnValue(false);

      const result = service.isConnected();

      expect(result).toBe(false);
    });
  });

  describe('ping', () => {
    it('should delegate to adapter', async () => {
      adapter.ping.mockResolvedValue(true);

      const result = await service.ping();

      expect(adapter.ping).toHaveBeenCalled();
      expect(result).toBe(true);
    });
  });

  describe('onModuleDestroy', () => {
    it('should call adapter disconnect', async () => {
      adapter.disconnect.mockResolvedValue();

      await service.onModuleDestroy();

      expect(adapter.disconnect).toHaveBeenCalled();
    });
  });
});
