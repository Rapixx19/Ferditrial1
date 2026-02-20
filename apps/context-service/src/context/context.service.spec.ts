import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { ContextService } from './context.service';
import { PrismaService } from './prisma.service';
import { CacheService } from './cache.service';
import { EventService } from './event.service';
import { CustomerContext } from '@vecterai/shared-types';

describe('ContextService', () => {
  let service: ContextService;
  let prisma: jest.Mocked<PrismaService>;
  let cache: jest.Mocked<CacheService>;
  let events: jest.Mocked<EventService>;

  const tenantId = 'tenant-123';
  const customerId = 'customer-456';

  const mockContext: CustomerContext = {
    id: 'ctx-1',
    tenantId,
    customerId,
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
    reminderPreferences: {
      enabled: true,
      channels: ['sms'],
      advanceHours: 24,
    },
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

  const mockDbContext = {
    id: 'ctx-1',
    tenantId,
    customerId,
    activeConversation: false,
    currentChannel: null,
    currentIntent: null,
    currentSentiment: null,
    currentEntities: {},
    awaitingInput: null,
    totalCalls: 0,
    totalMessages: 0,
    totalBookings: 0,
    lastContactAt: null,
    preferredChannel: null,
    conversationHistory: [],
    reminderPreferences: { enabled: true, channels: ['sms'], advanceHours: 24 },
    needsFollowUp: false,
    followUpReason: null,
    followUpDeadline: null,
    cacheVersion: 1,
    lastSyncedAt: new Date(),
    createdAt: new Date(),
    updatedAt: new Date(),
    customer: { tenantId, vip: false, blacklisted: false },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ContextService,
        {
          provide: PrismaService,
          useValue: {
            customerContext: {
              findUnique: jest.fn(),
              findFirst: jest.fn(),
              findMany: jest.fn(),
              create: jest.fn(),
              update: jest.fn(),
              delete: jest.fn(),
            },
            customer: {
              findFirst: jest.fn(),
            },
          },
        },
        {
          provide: CacheService,
          useValue: {
            getContext: jest.fn(),
            setContext: jest.fn(),
            deleteContext: jest.fn(),
            getContextsByTenant: jest.fn(),
          },
        },
        {
          provide: EventService,
          useValue: {
            onContextCreated: jest.fn(),
            onConversationStarted: jest.fn(),
            onConversationEnded: jest.fn(),
            onIntentDetected: jest.fn(),
            onSentimentChanged: jest.fn(),
            onFollowUpScheduled: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<ContextService>(ContextService);
    prisma = module.get(PrismaService);
    cache = module.get(CacheService);
    events = module.get(EventService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ======================== getOrCreateContext ========================

  describe('getOrCreateContext', () => {
    it('should return context from cache when available', async () => {
      cache.getContext.mockResolvedValue(mockContext);

      const result = await service.getOrCreateContext(tenantId, customerId);

      expect(result).toEqual(mockContext);
      expect(cache.getContext).toHaveBeenCalledWith(tenantId, customerId);
      expect(prisma.customerContext.findUnique).not.toHaveBeenCalled();
    });

    it('should load from DB on cache miss and populate cache', async () => {
      cache.getContext.mockResolvedValue(null);
      prisma.customerContext.findUnique.mockResolvedValue(mockDbContext as any);

      const result = await service.getOrCreateContext(tenantId, customerId);

      expect(result.id).toBe('ctx-1');
      expect(cache.setContext).toHaveBeenCalled();
    });

    it('should throw BadRequestException when customer belongs to different tenant', async () => {
      cache.getContext.mockResolvedValue(null);
      prisma.customerContext.findUnique.mockResolvedValue({
        ...mockDbContext,
        customer: { tenantId: 'other-tenant', vip: false, blacklisted: false },
      } as any);

      await expect(service.getOrCreateContext(tenantId, customerId)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should create new context when not in cache or DB', async () => {
      cache.getContext.mockResolvedValue(null);
      prisma.customerContext.findUnique.mockResolvedValue(null);
      prisma.customer.findFirst.mockResolvedValue({ id: customerId, tenantId } as any);
      prisma.customerContext.create.mockResolvedValue(mockDbContext as any);

      const result = await service.getOrCreateContext(tenantId, customerId);

      expect(result).toBeDefined();
      expect(prisma.customerContext.create).toHaveBeenCalled();
    });
  });

  // ======================== createContext ========================

  describe('createContext', () => {
    it('should create context for valid customer', async () => {
      prisma.customer.findFirst.mockResolvedValue({ id: customerId, tenantId } as any);
      prisma.customerContext.create.mockResolvedValue(mockDbContext as any);

      const result = await service.createContext(tenantId, customerId);

      expect(result).toBeDefined();
      expect(cache.setContext).toHaveBeenCalled();
      expect(events.onContextCreated).toHaveBeenCalledWith(tenantId, customerId);
    });

    it('should throw NotFoundException when customer does not exist', async () => {
      prisma.customer.findFirst.mockResolvedValue(null);

      await expect(service.createContext(tenantId, customerId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ======================== updateConversationState ========================

  describe('updateConversationState', () => {
    beforeEach(() => {
      cache.getContext.mockResolvedValue({ ...mockContext });
    });

    it('should update state and persist', async () => {
      const state = { intent: 'booking_new' as any, sentiment: 'positive' as any };

      const result = await service.updateConversationState(tenantId, customerId, state);

      expect(result.currentState.intent).toBe('booking_new');
      expect(prisma.customerContext.update).toHaveBeenCalled();
      expect(cache.setContext).toHaveBeenCalled();
    });

    it('should publish conversation started event when activating', async () => {
      const state = { activeConversation: true, channel: 'call' as any };

      await service.updateConversationState(tenantId, customerId, state);

      expect(events.onConversationStarted).toHaveBeenCalledWith(tenantId, customerId, 'call');
    });

    it('should publish intent detected event', async () => {
      const state = { intent: 'booking_new' as any };

      await service.updateConversationState(tenantId, customerId, state);

      expect(events.onIntentDetected).toHaveBeenCalledWith(
        tenantId,
        customerId,
        'booking_new',
        1.0,
      );
    });

    it('should publish sentiment changed event when sentiment differs', async () => {
      cache.getContext.mockResolvedValue({
        ...mockContext,
        currentState: { ...mockContext.currentState, sentiment: 'neutral' },
      } as any);

      await service.updateConversationState(tenantId, customerId, {
        sentiment: 'positive' as any,
      });

      expect(events.onSentimentChanged).toHaveBeenCalledWith(
        tenantId,
        customerId,
        'neutral',
        'positive',
      );
    });

    it('should not publish sentiment changed when sentiment is the same', async () => {
      cache.getContext.mockResolvedValue({
        ...mockContext,
        currentState: { ...mockContext.currentState, sentiment: 'positive' },
      } as any);

      await service.updateConversationState(tenantId, customerId, {
        sentiment: 'positive' as any,
      });

      expect(events.onSentimentChanged).not.toHaveBeenCalled();
    });
  });

  // ======================== endConversation ========================

  describe('endConversation', () => {
    it('should end active conversation and update history', async () => {
      const activeContext = {
        ...mockContext,
        currentState: {
          ...mockContext.currentState,
          activeConversation: true,
          channel: 'call' as any,
          intent: 'booking_new',
        },
      };
      cache.getContext.mockResolvedValue(activeContext);

      const result = await service.endConversation(
        tenantId,
        customerId,
        'booked',
        'Customer booked appointment',
        'interaction-1',
      );

      expect(result.currentState.activeConversation).toBe(false);
      expect(result.conversationHistory).toHaveLength(1);
      expect(result.interactionSummary.totalCalls).toBe(1);
      expect(events.onConversationEnded).toHaveBeenCalled();
    });

    it('should return context unchanged if no active conversation', async () => {
      cache.getContext.mockResolvedValue({ ...mockContext });

      const result = await service.endConversation(
        tenantId,
        customerId,
        'booked',
        'summary',
        'interaction-1',
      );

      expect(prisma.customerContext.update).not.toHaveBeenCalled();
      expect(result.currentState.activeConversation).toBe(false);
    });

    it('should trim conversation history to max 10 entries', async () => {
      const history = Array.from({ length: 10 }, (_, i) => ({
        timestamp: new Date(),
        channel: 'call' as any,
        summary: `Entry ${i}`,
        intent: 'unknown',
        outcome: 'resolved',
        interactionId: `int-${i}`,
      }));
      const activeContext = {
        ...mockContext,
        currentState: { ...mockContext.currentState, activeConversation: true, channel: 'sms' as any },
        conversationHistory: history,
      };
      cache.getContext.mockResolvedValue(activeContext);

      const result = await service.endConversation(
        tenantId,
        customerId,
        'resolved',
        'summary',
        'interaction-new',
      );

      expect(result.conversationHistory.length).toBeLessThanOrEqual(10);
    });

    it('should increment totalMessages for messaging channels', async () => {
      const activeContext = {
        ...mockContext,
        currentState: { ...mockContext.currentState, activeConversation: true, channel: 'whatsapp' as any },
      };
      cache.getContext.mockResolvedValue(activeContext);

      const result = await service.endConversation(
        tenantId,
        customerId,
        'resolved',
        'summary',
        'interaction-1',
      );

      expect(result.interactionSummary.totalMessages).toBe(1);
    });
  });

  // ======================== incrementBookingCount ========================

  describe('incrementBookingCount', () => {
    it('should increment booking count and persist', async () => {
      cache.getContext.mockResolvedValue({ ...mockContext });

      const result = await service.incrementBookingCount(tenantId, customerId);

      expect(result.interactionSummary.totalBookings).toBe(1);
      expect(prisma.customerContext.update).toHaveBeenCalled();
      expect(cache.setContext).toHaveBeenCalled();
    });
  });

  // ======================== setFollowUp ========================

  describe('setFollowUp', () => {
    it('should set follow-up flags and publish event', async () => {
      cache.getContext.mockResolvedValue({ ...mockContext });
      const deadline = new Date('2026-02-01');

      const result = await service.setFollowUp(tenantId, customerId, 'needs callback', deadline);

      expect(result.flags.needsFollowUp).toBe(true);
      expect(result.flags.followUpReason).toBe('needs callback');
      expect(events.onFollowUpScheduled).toHaveBeenCalledWith(
        tenantId,
        customerId,
        'needs callback',
        deadline,
      );
    });
  });

  // ======================== clearFollowUp ========================

  describe('clearFollowUp', () => {
    it('should clear follow-up flags', async () => {
      const ctxWithFollowUp = {
        ...mockContext,
        flags: { ...mockContext.flags, needsFollowUp: true, followUpReason: 'test' },
      };
      cache.getContext.mockResolvedValue(ctxWithFollowUp);

      const result = await service.clearFollowUp(tenantId, customerId);

      expect(result.flags.needsFollowUp).toBe(false);
      expect(result.flags.followUpReason).toBeNull();
    });
  });

  // ======================== updateReminderPreferences ========================

  describe('updateReminderPreferences', () => {
    it('should merge preferences and persist', async () => {
      cache.getContext.mockResolvedValue({ ...mockContext });

      const result = await service.updateReminderPreferences(tenantId, customerId, {
        advanceHours: 48,
      });

      expect(result.reminderPreferences.advanceHours).toBe(48);
      expect(result.reminderPreferences.enabled).toBe(true); // unchanged
      expect(prisma.customerContext.update).toHaveBeenCalled();
    });
  });

  // ======================== getFollowUpList ========================

  describe('getFollowUpList', () => {
    it('should return contexts needing follow-up', async () => {
      prisma.customerContext.findMany.mockResolvedValue([mockDbContext as any]);

      const result = await service.getFollowUpList(tenantId);

      expect(result).toHaveLength(1);
      expect(prisma.customerContext.findMany).toHaveBeenCalledWith({
        where: { tenantId, needsFollowUp: true },
        orderBy: { followUpDeadline: 'asc' },
      });
    });
  });

  // ======================== getActiveConversations ========================

  describe('getActiveConversations', () => {
    it('should return active contexts from cache', async () => {
      const activeCtx = {
        ...mockContext,
        currentState: { ...mockContext.currentState, activeConversation: true },
      };
      cache.getContextsByTenant.mockResolvedValue([activeCtx]);

      const result = await service.getActiveConversations(tenantId);

      expect(result).toHaveLength(1);
      expect(prisma.customerContext.findMany).not.toHaveBeenCalled();
    });

    it('should fall back to DB when cache has no active conversations', async () => {
      cache.getContextsByTenant.mockResolvedValue([]);
      prisma.customerContext.findMany.mockResolvedValue([mockDbContext as any]);

      const result = await service.getActiveConversations(tenantId);

      expect(result).toHaveLength(1);
      expect(prisma.customerContext.findMany).toHaveBeenCalled();
    });
  });

  // ======================== deleteContext ========================

  describe('deleteContext', () => {
    it('should delete from DB and cache', async () => {
      prisma.customerContext.findFirst.mockResolvedValue(mockDbContext as any);

      await service.deleteContext(tenantId, customerId);

      expect(prisma.customerContext.delete).toHaveBeenCalledWith({ where: { customerId } });
      expect(cache.deleteContext).toHaveBeenCalledWith(tenantId, customerId);
    });

    it('should throw NotFoundException when context not found', async () => {
      prisma.customerContext.findFirst.mockResolvedValue(null);

      await expect(service.deleteContext(tenantId, customerId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
