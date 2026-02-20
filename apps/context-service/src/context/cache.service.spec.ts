import { Test, TestingModule } from '@nestjs/testing';
import { CacheService } from './cache.service';
import { CONTEXT_CACHE_ADAPTER } from './interfaces/context-cache-adapter.interface';
import { CustomerContext } from '@vecterai/shared-types';

describe('CacheService', () => {
  let service: CacheService;
  let adapter: Record<string, jest.Mock>;

  const mockContext: CustomerContext = {
    id: 'ctx-1',
    tenantId: 'tenant-123',
    customerId: 'customer-456',
    currentState: {
      activeConversation: false,
      channel: null,
      intent: null,
      sentiment: null,
      entities: {},
      awaitingInput: null,
    },
    interactionSummary: {
      totalCalls: 0,
      totalMessages: 0,
      totalBookings: 0,
      lastContactAt: null,
      preferredChannel: null,
    },
    conversationHistory: [],
    reminderPreferences: { enabled: true, channels: ['sms'], advanceHours: 24 },
    flags: {
      vip: false,
      blacklisted: false,
      needsFollowUp: false,
      followUpReason: null,
      followUpDeadline: null,
    },
    cacheVersion: 1,
    lastSyncedAt: new Date(),
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    adapter = {
      getContext: jest.fn().mockResolvedValue(null),
      setContext: jest.fn().mockResolvedValue(undefined),
      deleteContext: jest.fn().mockResolvedValue(undefined),
      refreshTTL: jest.fn().mockResolvedValue(undefined),
      exists: jest.fn().mockResolvedValue(false),
      getContextsByPattern: jest.fn().mockResolvedValue([]),
      publish: jest.fn().mockResolvedValue(undefined),
      subscribe: jest.fn().mockResolvedValue(undefined),
      unsubscribe: jest.fn().mockResolvedValue(undefined),
      isConnected: jest.fn().mockReturnValue(true),
      disconnect: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CacheService,
        { provide: CONTEXT_CACHE_ADAPTER, useValue: adapter },
      ],
    }).compile();

    service = module.get<CacheService>(CacheService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getContext', () => {
    it('should delegate to adapter with computed key', async () => {
      adapter.getContext.mockResolvedValue(mockContext);

      const result = await service.getContext('tenant-123', 'customer-456');

      expect(result).toEqual(mockContext);
      expect(adapter.getContext).toHaveBeenCalledWith(expect.stringContaining('tenant-123'));
    });

    it('should return null on cache miss', async () => {
      const result = await service.getContext('tenant-123', 'customer-456');

      expect(result).toBeNull();
    });
  });

  describe('setContext', () => {
    it('should delegate to adapter with key and TTL', async () => {
      await service.setContext(mockContext);

      expect(adapter.setContext).toHaveBeenCalledWith(
        expect.stringContaining('tenant-123'),
        mockContext,
        expect.any(Number),
      );
    });
  });

  describe('deleteContext', () => {
    it('should delegate to adapter with computed key', async () => {
      await service.deleteContext('tenant-123', 'customer-456');

      expect(adapter.deleteContext).toHaveBeenCalledWith(expect.stringContaining('tenant-123'));
    });
  });

  describe('refreshTTL', () => {
    it('should delegate to adapter', async () => {
      await service.refreshTTL('tenant-123', 'customer-456');

      expect(adapter.refreshTTL).toHaveBeenCalledWith(
        expect.stringContaining('tenant-123'),
        expect.any(Number),
      );
    });
  });

  describe('exists', () => {
    it('should return true when context exists', async () => {
      adapter.exists.mockResolvedValue(true);

      const result = await service.exists('tenant-123', 'customer-456');

      expect(result).toBe(true);
    });

    it('should return false when context does not exist', async () => {
      const result = await service.exists('tenant-123', 'customer-456');

      expect(result).toBe(false);
    });
  });

  describe('getContextsByTenant', () => {
    it('should query adapter with tenant pattern', async () => {
      adapter.getContextsByPattern.mockResolvedValue([mockContext]);

      const result = await service.getContextsByTenant('tenant-123');

      expect(result).toEqual([mockContext]);
      expect(adapter.getContextsByPattern).toHaveBeenCalledWith('ctx:tenant-123:*');
    });
  });

  describe('publish', () => {
    it('should delegate to adapter', async () => {
      const event = { type: 'test' };

      await service.publish('channel-1', event);

      expect(adapter.publish).toHaveBeenCalledWith('channel-1', event);
    });
  });

  describe('subscribe', () => {
    it('should delegate to adapter', async () => {
      const handler = jest.fn();

      await service.subscribe('channel-1', handler);

      expect(adapter.subscribe).toHaveBeenCalledWith('channel-1', handler);
    });
  });

  describe('unsubscribe', () => {
    it('should delegate to adapter', async () => {
      await service.unsubscribe('channel-1');

      expect(adapter.unsubscribe).toHaveBeenCalledWith('channel-1');
    });
  });

  describe('isConnected', () => {
    it('should return adapter connection status', () => {
      expect(service.isConnected()).toBe(true);

      adapter.isConnected.mockReturnValue(false);
      expect(service.isConnected()).toBe(false);
    });
  });

  describe('onModuleDestroy', () => {
    it('should disconnect adapter', async () => {
      await service.onModuleDestroy();

      expect(adapter.disconnect).toHaveBeenCalled();
    });
  });
});
