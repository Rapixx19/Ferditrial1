import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ConflictException } from '@nestjs/common';
import { CustomerContextsService } from './customer-contexts.service';
import { PrismaService } from '../database/prisma.service';

// ============================================================================
// MOCK DATA
// ============================================================================

const mockTenantId = 'tenant-123';
const mockCustomerId = 'customer-123';
const mockContextId = 'context-123';

const mockCustomer = {
  id: mockCustomerId,
  tenantId: mockTenantId,
  name: 'John Doe',
  email: 'john@example.com',
};

const mockContext = {
  id: mockContextId,
  tenantId: mockTenantId,
  customerId: mockCustomerId,
  activeConversation: false,
  currentChannel: null,
  currentIntent: null,
  currentSentiment: null,
  currentEntities: {},
  awaitingInput: null,
  totalCalls: 5,
  totalMessages: 20,
  totalBookings: 3,
  lastContactAt: new Date('2024-01-15T10:00:00Z'),
  preferredChannel: 'whatsapp',
  conversationHistory: [],
  reminderPreferences: { sms: true, email: false },
  needsFollowUp: false,
  followUpReason: null,
  followUpDeadline: null,
  lastSyncedAt: new Date('2024-01-15T10:00:00Z'),
  cacheVersion: 1,
  createdAt: new Date('2024-01-01T00:00:00Z'),
  updatedAt: new Date('2024-01-15T10:00:00Z'),
};

const mockActiveContext = {
  ...mockContext,
  id: 'context-456',
  activeConversation: true,
  currentChannel: 'whatsapp',
  currentIntent: 'booking',
  currentSentiment: 'positive',
};

const mockFollowUpContext = {
  ...mockContext,
  id: 'context-789',
  needsFollowUp: true,
  followUpReason: 'Waiting for callback',
  followUpDeadline: new Date('2024-01-20T10:00:00Z'),
};

// ============================================================================
// TEST SUITE
// ============================================================================

type MockPrismaService = {
  customerContext: {
    create: jest.Mock;
    findMany: jest.Mock;
    findFirst: jest.Mock;
    findUnique: jest.Mock;
    count: jest.Mock;
    update: jest.Mock;
    delete: jest.Mock;
  };
  customer: {
    findFirst: jest.Mock;
  };
};

describe('CustomerContextsService', () => {
  let service: CustomerContextsService;
  let prisma: MockPrismaService;

  beforeEach(async () => {
    const mockPrisma = {
      customerContext: {
        create: jest.fn(),
        findMany: jest.fn(),
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        count: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      customer: {
        findFirst: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CustomerContextsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<CustomerContextsService>(CustomerContextsService);
    prisma = module.get<PrismaService>(PrismaService) as unknown as MockPrismaService;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ==========================================================================
  // CREATE
  // ==========================================================================

  describe('create', () => {
    it('should create a new customer context', async () => {
      prisma.customer.findFirst.mockResolvedValue(mockCustomer);
      prisma.customerContext.findUnique.mockResolvedValue(null);
      prisma.customerContext.create.mockResolvedValue(mockContext);

      const dto = {
        customerId: mockCustomerId,
        activeConversation: false,
        preferredChannel: 'whatsapp',
      };

      const result = await service.create(mockTenantId, dto);

      expect(result.id).toBe(mockContextId);
      expect(result.customerId).toBe(mockCustomerId);
      expect(prisma.customer.findFirst).toHaveBeenCalledWith({
        where: { id: mockCustomerId, tenantId: mockTenantId },
      });
      expect(prisma.customerContext.create).toHaveBeenCalled();
    });

    it('should throw NotFoundException when customer not found', async () => {
      prisma.customer.findFirst.mockResolvedValue(null);

      const dto = { customerId: 'invalid-customer' };

      await expect(service.create(mockTenantId, dto)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw ConflictException when context already exists', async () => {
      prisma.customer.findFirst.mockResolvedValue(mockCustomer);
      prisma.customerContext.findUnique.mockResolvedValue(mockContext);

      const dto = { customerId: mockCustomerId };

      await expect(service.create(mockTenantId, dto)).rejects.toThrow(
        ConflictException,
      );
    });

    it('should create context with all optional fields', async () => {
      prisma.customer.findFirst.mockResolvedValue(mockCustomer);
      prisma.customerContext.findUnique.mockResolvedValue(null);
      prisma.customerContext.create.mockResolvedValue({
        ...mockContext,
        currentIntent: 'booking',
        currentSentiment: 'positive',
        currentEntities: { service: 'haircut' },
        needsFollowUp: true,
        followUpReason: 'Callback requested',
        followUpDeadline: new Date('2024-01-20'),
      });

      const dto = {
        customerId: mockCustomerId,
        activeConversation: true,
        currentChannel: 'whatsapp',
        currentIntent: 'booking',
        currentSentiment: 'positive',
        currentEntities: { service: 'haircut' },
        awaitingInput: 'date_selection',
        preferredChannel: 'sms',
        reminderPreferences: { sms: true },
        needsFollowUp: true,
        followUpReason: 'Callback requested',
        followUpDeadline: '2024-01-20',
      };

      const result = await service.create(mockTenantId, dto);

      expect(result.currentIntent).toBe('booking');
      expect(result.currentSentiment).toBe('positive');
      expect(result.needsFollowUp).toBe(true);
    });
  });

  // ==========================================================================
  // FIND ALL
  // ==========================================================================

  describe('findAll', () => {
    it('should return paginated contexts', async () => {
      prisma.customerContext.findMany.mockResolvedValue([mockContext]);
      prisma.customerContext.count.mockResolvedValue(1);

      const result = await service.findAll(mockTenantId, 1, 20);

      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
      expect(prisma.customerContext.findMany).toHaveBeenCalledWith({
        where: { tenantId: mockTenantId },
        skip: 0,
        take: 20,
        orderBy: { updatedAt: 'desc' },
      });
    });

    it('should calculate skip correctly for pagination', async () => {
      prisma.customerContext.findMany.mockResolvedValue([]);
      prisma.customerContext.count.mockResolvedValue(0);

      await service.findAll(mockTenantId, 3, 10);

      expect(prisma.customerContext.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 20,
          take: 10,
        }),
      );
    });

    it('should filter by activeOnly', async () => {
      prisma.customerContext.findMany.mockResolvedValue([mockActiveContext]);
      prisma.customerContext.count.mockResolvedValue(1);

      await service.findAll(mockTenantId, 1, 20, true);

      expect(prisma.customerContext.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ activeConversation: true }),
        }),
      );
    });

    it('should filter by needsFollowUp', async () => {
      prisma.customerContext.findMany.mockResolvedValue([mockFollowUpContext]);
      prisma.customerContext.count.mockResolvedValue(1);

      await service.findAll(mockTenantId, 1, 20, undefined, true);

      expect(prisma.customerContext.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ needsFollowUp: true }),
        }),
      );
    });

    it('should apply multiple filters together', async () => {
      prisma.customerContext.findMany.mockResolvedValue([]);
      prisma.customerContext.count.mockResolvedValue(0);

      await service.findAll(mockTenantId, 1, 20, true, true);

      expect(prisma.customerContext.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            activeConversation: true,
            needsFollowUp: true,
          }),
        }),
      );
    });

    it('should return empty data when no contexts found', async () => {
      prisma.customerContext.findMany.mockResolvedValue([]);
      prisma.customerContext.count.mockResolvedValue(0);

      const result = await service.findAll(mockTenantId);

      expect(result.data).toHaveLength(0);
      expect(result.total).toBe(0);
    });
  });

  // ==========================================================================
  // FIND ONE
  // ==========================================================================

  describe('findOne', () => {
    it('should return context by id', async () => {
      prisma.customerContext.findFirst.mockResolvedValue(mockContext);

      const result = await service.findOne(mockContextId, mockTenantId);

      expect(result.id).toBe(mockContextId);
      expect(result.customerId).toBe(mockCustomerId);
      expect(prisma.customerContext.findFirst).toHaveBeenCalledWith({
        where: { id: mockContextId, tenantId: mockTenantId },
      });
    });

    it('should throw NotFoundException when context not found', async () => {
      prisma.customerContext.findFirst.mockResolvedValue(null);

      await expect(service.findOne('invalid-id', mockTenantId)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should enforce tenant isolation', async () => {
      prisma.customerContext.findFirst.mockResolvedValue(null);

      await expect(service.findOne(mockContextId, 'other-tenant')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ==========================================================================
  // FIND BY CUSTOMER
  // ==========================================================================

  describe('findByCustomer', () => {
    it('should return context by customer id', async () => {
      prisma.customerContext.findFirst.mockResolvedValue(mockContext);

      const result = await service.findByCustomer(mockCustomerId, mockTenantId);

      expect(result.customerId).toBe(mockCustomerId);
      expect(prisma.customerContext.findFirst).toHaveBeenCalledWith({
        where: { customerId: mockCustomerId, tenantId: mockTenantId },
      });
    });

    it('should throw NotFoundException when customer context not found', async () => {
      prisma.customerContext.findFirst.mockResolvedValue(null);

      await expect(
        service.findByCustomer('invalid-customer', mockTenantId),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ==========================================================================
  // GET OR CREATE
  // ==========================================================================

  describe('getOrCreate', () => {
    it('should return existing context', async () => {
      prisma.customerContext.findUnique.mockResolvedValue(mockContext);

      const result = await service.getOrCreate(mockCustomerId, mockTenantId);

      expect(result.id).toBe(mockContextId);
      expect(prisma.customerContext.create).not.toHaveBeenCalled();
    });

    it('should create new context when not found', async () => {
      prisma.customerContext.findUnique.mockResolvedValue(null);
      prisma.customer.findFirst.mockResolvedValue(mockCustomer);
      prisma.customerContext.create.mockResolvedValue(mockContext);

      const result = await service.getOrCreate(mockCustomerId, mockTenantId);

      expect(result.id).toBe(mockContextId);
      expect(prisma.customerContext.create).toHaveBeenCalledWith({
        data: {
          tenantId: mockTenantId,
          customerId: mockCustomerId,
        },
      });
    });

    it('should throw NotFoundException when customer not found during create', async () => {
      prisma.customerContext.findUnique.mockResolvedValue(null);
      prisma.customer.findFirst.mockResolvedValue(null);

      await expect(
        service.getOrCreate('invalid-customer', mockTenantId),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ==========================================================================
  // UPDATE
  // ==========================================================================

  describe('update', () => {
    it('should update context fields', async () => {
      prisma.customerContext.findFirst.mockResolvedValue(mockContext);
      prisma.customerContext.update.mockResolvedValue({
        ...mockContext,
        currentIntent: 'support',
        cacheVersion: 2,
      });

      const dto = { currentIntent: 'support' };

      const result = await service.update(mockContextId, mockTenantId, dto);

      expect(result.currentIntent).toBe('support');
      expect(prisma.customerContext.update).toHaveBeenCalledWith({
        where: { id: mockContextId },
        data: expect.objectContaining({
          currentIntent: 'support',
          cacheVersion: { increment: 1 },
        }),
      });
    });

    it('should throw NotFoundException when context not found', async () => {
      prisma.customerContext.findFirst.mockResolvedValue(null);

      await expect(
        service.update('invalid-id', mockTenantId, {}),
      ).rejects.toThrow(NotFoundException);
    });

    it('should increment cache version on update', async () => {
      prisma.customerContext.findFirst.mockResolvedValue(mockContext);
      prisma.customerContext.update.mockResolvedValue({
        ...mockContext,
        cacheVersion: 2,
      });

      await service.update(mockContextId, mockTenantId, {});

      expect(prisma.customerContext.update).toHaveBeenCalledWith({
        where: { id: mockContextId },
        data: expect.objectContaining({
          cacheVersion: { increment: 1 },
          lastSyncedAt: expect.any(Date),
        }),
      });
    });

    it('should update multiple fields at once', async () => {
      prisma.customerContext.findFirst.mockResolvedValue(mockContext);
      prisma.customerContext.update.mockResolvedValue({
        ...mockContext,
        activeConversation: true,
        currentChannel: 'sms',
        currentIntent: 'booking',
        needsFollowUp: true,
      });

      const dto = {
        activeConversation: true,
        currentChannel: 'sms',
        currentIntent: 'booking',
        needsFollowUp: true,
        followUpReason: 'Need to confirm appointment',
      };

      const result = await service.update(mockContextId, mockTenantId, dto);

      expect(result.activeConversation).toBe(true);
      expect(prisma.customerContext.update).toHaveBeenCalledWith({
        where: { id: mockContextId },
        data: expect.objectContaining({
          activeConversation: true,
          currentChannel: 'sms',
          currentIntent: 'booking',
          needsFollowUp: true,
          followUpReason: 'Need to confirm appointment',
        }),
      });
    });

    it('should handle null followUpDeadline', async () => {
      prisma.customerContext.findFirst.mockResolvedValue(mockFollowUpContext);
      prisma.customerContext.update.mockResolvedValue({
        ...mockContext,
        followUpDeadline: null,
      });

      const dto = { followUpDeadline: null };

      await service.update(mockContextId, mockTenantId, dto);

      expect(prisma.customerContext.update).toHaveBeenCalledWith({
        where: { id: mockContextId },
        data: expect.objectContaining({
          followUpDeadline: null,
        }),
      });
    });

    it('should update JSON fields', async () => {
      prisma.customerContext.findFirst.mockResolvedValue(mockContext);
      prisma.customerContext.update.mockResolvedValue({
        ...mockContext,
        currentEntities: { service: 'massage', duration: 60 },
        reminderPreferences: { sms: false, email: true },
      });

      const dto = {
        currentEntities: { service: 'massage', duration: 60 },
        reminderPreferences: { sms: false, email: true },
      };

      await service.update(mockContextId, mockTenantId, dto);

      expect(prisma.customerContext.update).toHaveBeenCalledWith({
        where: { id: mockContextId },
        data: expect.objectContaining({
          currentEntities: { service: 'massage', duration: 60 },
          reminderPreferences: { sms: false, email: true },
        }),
      });
    });
  });

  // ==========================================================================
  // START CONVERSATION
  // ==========================================================================

  describe('startConversation', () => {
    it('should start a conversation on specified channel', async () => {
      prisma.customerContext.findUnique.mockResolvedValue(mockContext);
      prisma.customerContext.update.mockResolvedValue({
        ...mockContext,
        activeConversation: true,
        currentChannel: 'whatsapp',
      });

      const result = await service.startConversation(
        mockCustomerId,
        mockTenantId,
        'whatsapp',
      );

      expect(result.activeConversation).toBe(true);
      expect(result.currentChannel).toBe('whatsapp');
      expect(prisma.customerContext.update).toHaveBeenCalledWith({
        where: { id: mockContextId },
        data: expect.objectContaining({
          activeConversation: true,
          currentChannel: 'whatsapp',
          lastContactAt: expect.any(Date),
          cacheVersion: { increment: 1 },
        }),
      });
    });

    it('should create context if not exists and start conversation', async () => {
      prisma.customerContext.findUnique.mockResolvedValue(null);
      prisma.customer.findFirst.mockResolvedValue(mockCustomer);
      prisma.customerContext.create.mockResolvedValue(mockContext);
      prisma.customerContext.update.mockResolvedValue({
        ...mockContext,
        activeConversation: true,
        currentChannel: 'sms',
      });

      const result = await service.startConversation(
        mockCustomerId,
        mockTenantId,
        'sms',
      );

      expect(result.activeConversation).toBe(true);
      expect(prisma.customerContext.create).toHaveBeenCalled();
      expect(prisma.customerContext.update).toHaveBeenCalled();
    });

    it('should update lastContactAt timestamp', async () => {
      prisma.customerContext.findUnique.mockResolvedValue(mockContext);
      prisma.customerContext.update.mockResolvedValue({
        ...mockContext,
        activeConversation: true,
        currentChannel: 'phone',
        lastContactAt: new Date(),
      });

      await service.startConversation(mockCustomerId, mockTenantId, 'phone');

      expect(prisma.customerContext.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            lastContactAt: expect.any(Date),
          }),
        }),
      );
    });
  });

  // ==========================================================================
  // END CONVERSATION
  // ==========================================================================

  describe('endConversation', () => {
    it('should end an active conversation', async () => {
      prisma.customerContext.findFirst.mockResolvedValue({
        ...mockActiveContext,
        conversationHistory: [],
      });
      prisma.customerContext.update.mockResolvedValue({
        ...mockContext,
        activeConversation: false,
        currentChannel: null,
        currentIntent: null,
        currentSentiment: null,
        currentEntities: {},
      });

      const result = await service.endConversation(mockCustomerId, mockTenantId);

      expect(result.activeConversation).toBe(false);
      expect(prisma.customerContext.update).toHaveBeenCalledWith({
        where: { id: mockActiveContext.id },
        data: expect.objectContaining({
          activeConversation: false,
          currentChannel: null,
          currentIntent: null,
          currentSentiment: null,
          currentEntities: {},
          awaitingInput: null,
        }),
      });
    });

    it('should throw NotFoundException when context not found', async () => {
      prisma.customerContext.findFirst.mockResolvedValue(null);

      await expect(
        service.endConversation('invalid-customer', mockTenantId),
      ).rejects.toThrow(NotFoundException);
    });

    it('should add summary to conversation history', async () => {
      prisma.customerContext.findFirst.mockResolvedValue({
        ...mockActiveContext,
        conversationHistory: [],
      });
      prisma.customerContext.update.mockResolvedValue(mockContext);

      const summary = {
        intent: 'booking',
        sentiment: 'positive',
        summary: 'Customer booked a haircut for next week',
      };

      await service.endConversation(mockCustomerId, mockTenantId, summary);

      expect(prisma.customerContext.update).toHaveBeenCalledWith({
        where: { id: mockActiveContext.id },
        data: expect.objectContaining({
          conversationHistory: expect.arrayContaining([
            expect.objectContaining({
              channel: 'whatsapp',
              intent: 'booking',
              sentiment: 'positive',
              summary: 'Customer booked a haircut for next week',
              endedAt: expect.any(String),
            }),
          ]),
        }),
      });
    });

    it('should trim history to max 10 conversations', async () => {
      const existingHistory = Array(12)
        .fill(null)
        .map((_, i) => ({
          channel: 'whatsapp',
          intent: `intent-${i}`,
          endedAt: new Date().toISOString(),
        }));

      prisma.customerContext.findFirst.mockResolvedValue({
        ...mockActiveContext,
        conversationHistory: existingHistory,
      });
      prisma.customerContext.update.mockResolvedValue(mockContext);

      const summary = { intent: 'new-intent', summary: 'New conversation' };

      await service.endConversation(mockCustomerId, mockTenantId, summary);

      const updateCall = prisma.customerContext.update.mock.calls[0][0];
      const historyArg = updateCall.data.conversationHistory;

      // Should have 10 items (trimmed from 13 = 12 existing + 1 new)
      expect(historyArg).toHaveLength(10);
    });

    it('should use current values when summary fields are missing', async () => {
      prisma.customerContext.findFirst.mockResolvedValue({
        ...mockActiveContext,
        currentIntent: 'original-intent',
        currentSentiment: 'original-sentiment',
        conversationHistory: [],
      });
      prisma.customerContext.update.mockResolvedValue(mockContext);

      const summary = { summary: 'Conversation ended' };

      await service.endConversation(mockCustomerId, mockTenantId, summary);

      expect(prisma.customerContext.update).toHaveBeenCalledWith({
        where: { id: mockActiveContext.id },
        data: expect.objectContaining({
          conversationHistory: expect.arrayContaining([
            expect.objectContaining({
              intent: 'original-intent',
              sentiment: 'original-sentiment',
            }),
          ]),
        }),
      });
    });

    it('should not add to history when no summary provided', async () => {
      prisma.customerContext.findFirst.mockResolvedValue({
        ...mockActiveContext,
        conversationHistory: [{ old: 'conversation' }],
      });
      prisma.customerContext.update.mockResolvedValue(mockContext);

      await service.endConversation(mockCustomerId, mockTenantId);

      expect(prisma.customerContext.update).toHaveBeenCalledWith({
        where: { id: mockActiveContext.id },
        data: expect.objectContaining({
          conversationHistory: [{ old: 'conversation' }],
        }),
      });
    });

    it('should handle null conversationHistory', async () => {
      prisma.customerContext.findFirst.mockResolvedValue({
        ...mockActiveContext,
        conversationHistory: null,
      });
      prisma.customerContext.update.mockResolvedValue(mockContext);

      const summary = { summary: 'New conversation' };

      await service.endConversation(mockCustomerId, mockTenantId, summary);

      expect(prisma.customerContext.update).toHaveBeenCalledWith({
        where: { id: mockActiveContext.id },
        data: expect.objectContaining({
          conversationHistory: expect.arrayContaining([
            expect.objectContaining({
              summary: 'New conversation',
            }),
          ]),
        }),
      });
    });
  });

  // ==========================================================================
  // INCREMENT STATS
  // ==========================================================================

  describe('incrementStats', () => {
    it('should increment call count', async () => {
      prisma.customerContext.findUnique.mockResolvedValue(mockContext);
      prisma.customerContext.update.mockResolvedValue({
        ...mockContext,
        totalCalls: 6,
      });

      const dto = { calls: 1 };

      const result = await service.incrementStats(mockCustomerId, mockTenantId, dto);

      expect(result.totalCalls).toBe(6);
      expect(prisma.customerContext.update).toHaveBeenCalledWith({
        where: { id: mockContextId },
        data: expect.objectContaining({
          totalCalls: { increment: 1 },
          lastContactAt: expect.any(Date),
        }),
      });
    });

    it('should increment message count', async () => {
      prisma.customerContext.findUnique.mockResolvedValue(mockContext);
      prisma.customerContext.update.mockResolvedValue({
        ...mockContext,
        totalMessages: 25,
      });

      const dto = { messages: 5 };

      await service.incrementStats(mockCustomerId, mockTenantId, dto);

      expect(prisma.customerContext.update).toHaveBeenCalledWith({
        where: { id: mockContextId },
        data: expect.objectContaining({
          totalMessages: { increment: 5 },
        }),
      });
    });

    it('should increment booking count', async () => {
      prisma.customerContext.findUnique.mockResolvedValue(mockContext);
      prisma.customerContext.update.mockResolvedValue({
        ...mockContext,
        totalBookings: 4,
      });

      const dto = { bookings: 1 };

      await service.incrementStats(mockCustomerId, mockTenantId, dto);

      expect(prisma.customerContext.update).toHaveBeenCalledWith({
        where: { id: mockContextId },
        data: expect.objectContaining({
          totalBookings: { increment: 1 },
        }),
      });
    });

    it('should increment multiple stats at once', async () => {
      prisma.customerContext.findUnique.mockResolvedValue(mockContext);
      prisma.customerContext.update.mockResolvedValue({
        ...mockContext,
        totalCalls: 7,
        totalMessages: 22,
        totalBookings: 5,
      });

      const dto = { calls: 2, messages: 2, bookings: 2 };

      await service.incrementStats(mockCustomerId, mockTenantId, dto);

      expect(prisma.customerContext.update).toHaveBeenCalledWith({
        where: { id: mockContextId },
        data: expect.objectContaining({
          totalCalls: { increment: 2 },
          totalMessages: { increment: 2 },
          totalBookings: { increment: 2 },
        }),
      });
    });

    it('should create context if not exists and increment stats', async () => {
      prisma.customerContext.findUnique.mockResolvedValue(null);
      prisma.customer.findFirst.mockResolvedValue(mockCustomer);
      prisma.customerContext.create.mockResolvedValue(mockContext);
      prisma.customerContext.update.mockResolvedValue({
        ...mockContext,
        totalCalls: 1,
      });

      const dto = { calls: 1 };

      await service.incrementStats(mockCustomerId, mockTenantId, dto);

      expect(prisma.customerContext.create).toHaveBeenCalled();
      expect(prisma.customerContext.update).toHaveBeenCalled();
    });

    it('should update lastContactAt on increment', async () => {
      prisma.customerContext.findUnique.mockResolvedValue(mockContext);
      prisma.customerContext.update.mockResolvedValue(mockContext);

      await service.incrementStats(mockCustomerId, mockTenantId, { calls: 1 });

      expect(prisma.customerContext.update).toHaveBeenCalledWith({
        where: { id: mockContextId },
        data: expect.objectContaining({
          lastContactAt: expect.any(Date),
          cacheVersion: { increment: 1 },
        }),
      });
    });
  });

  // ==========================================================================
  // GET ACTIVE CONVERSATIONS
  // ==========================================================================

  describe('getActiveConversations', () => {
    it('should return all active conversations', async () => {
      prisma.customerContext.findMany.mockResolvedValue([mockActiveContext]);

      const result = await service.getActiveConversations(mockTenantId);

      expect(result).toHaveLength(1);
      expect(result[0].activeConversation).toBe(true);
      expect(prisma.customerContext.findMany).toHaveBeenCalledWith({
        where: {
          tenantId: mockTenantId,
          activeConversation: true,
        },
        orderBy: { lastContactAt: 'desc' },
      });
    });

    it('should return empty array when no active conversations', async () => {
      prisma.customerContext.findMany.mockResolvedValue([]);

      const result = await service.getActiveConversations(mockTenantId);

      expect(result).toHaveLength(0);
    });

    it('should order by lastContactAt descending', async () => {
      const contexts = [
        { ...mockActiveContext, id: 'ctx-1', lastContactAt: new Date('2024-01-15') },
        { ...mockActiveContext, id: 'ctx-2', lastContactAt: new Date('2024-01-14') },
      ];
      prisma.customerContext.findMany.mockResolvedValue(contexts);

      const result = await service.getActiveConversations(mockTenantId);

      expect(result).toHaveLength(2);
      expect(prisma.customerContext.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: { lastContactAt: 'desc' },
        }),
      );
    });
  });

  // ==========================================================================
  // GET FOLLOW UPS
  // ==========================================================================

  describe('getFollowUps', () => {
    it('should return paginated follow-ups', async () => {
      prisma.customerContext.findMany.mockResolvedValue([mockFollowUpContext]);
      prisma.customerContext.count.mockResolvedValue(1);

      const result = await service.getFollowUps(mockTenantId, 1, 20);

      expect(result.data).toHaveLength(1);
      expect(result.data[0].needsFollowUp).toBe(true);
      expect(result.total).toBe(1);
      expect(prisma.customerContext.findMany).toHaveBeenCalledWith({
        where: {
          tenantId: mockTenantId,
          needsFollowUp: true,
        },
        skip: 0,
        take: 20,
        orderBy: { followUpDeadline: 'asc' },
      });
    });

    it('should order by followUpDeadline ascending', async () => {
      const followUps = [
        { ...mockFollowUpContext, followUpDeadline: new Date('2024-01-18') },
        { ...mockFollowUpContext, id: 'ctx-2', followUpDeadline: new Date('2024-01-20') },
      ];
      prisma.customerContext.findMany.mockResolvedValue(followUps);
      prisma.customerContext.count.mockResolvedValue(2);

      await service.getFollowUps(mockTenantId);

      expect(prisma.customerContext.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: { followUpDeadline: 'asc' },
        }),
      );
    });

    it('should return empty when no follow-ups needed', async () => {
      prisma.customerContext.findMany.mockResolvedValue([]);
      prisma.customerContext.count.mockResolvedValue(0);

      const result = await service.getFollowUps(mockTenantId);

      expect(result.data).toHaveLength(0);
      expect(result.total).toBe(0);
    });

    it('should calculate pagination correctly', async () => {
      prisma.customerContext.findMany.mockResolvedValue([]);
      prisma.customerContext.count.mockResolvedValue(0);

      await service.getFollowUps(mockTenantId, 2, 15);

      expect(prisma.customerContext.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 15,
          take: 15,
        }),
      );
    });
  });

  // ==========================================================================
  // REMOVE
  // ==========================================================================

  describe('remove', () => {
    it('should delete existing context', async () => {
      prisma.customerContext.findFirst.mockResolvedValue(mockContext);
      prisma.customerContext.delete.mockResolvedValue(mockContext);

      await service.remove(mockContextId, mockTenantId);

      expect(prisma.customerContext.delete).toHaveBeenCalledWith({
        where: { id: mockContextId },
      });
    });

    it('should throw NotFoundException when context not found', async () => {
      prisma.customerContext.findFirst.mockResolvedValue(null);

      await expect(service.remove('invalid-id', mockTenantId)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should enforce tenant isolation', async () => {
      prisma.customerContext.findFirst.mockResolvedValue(null);

      await expect(service.remove(mockContextId, 'other-tenant')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ==========================================================================
  // RESPONSE MAPPING
  // ==========================================================================

  describe('response mapping', () => {
    it('should map all context fields correctly', async () => {
      prisma.customerContext.findFirst.mockResolvedValue(mockContext);

      const result = await service.findOne(mockContextId, mockTenantId);

      expect(result.id).toBe(mockContextId);
      expect(result.tenantId).toBe(mockTenantId);
      expect(result.customerId).toBe(mockCustomerId);
      expect(result.activeConversation).toBe(false);
      expect(result.totalCalls).toBe(5);
      expect(result.totalMessages).toBe(20);
      expect(result.totalBookings).toBe(3);
      expect(result.preferredChannel).toBe('whatsapp');
      expect(result.reminderPreferences).toEqual({ sms: true, email: false });
      expect(result.cacheVersion).toBe(1);
    });

    it('should handle null fields', async () => {
      const contextWithNulls = {
        ...mockContext,
        currentChannel: null,
        currentIntent: null,
        currentSentiment: null,
        awaitingInput: null,
        lastContactAt: null,
        preferredChannel: null,
        followUpReason: null,
        followUpDeadline: null,
      };
      prisma.customerContext.findFirst.mockResolvedValue(contextWithNulls);

      const result = await service.findOne(mockContextId, mockTenantId);

      expect(result.currentChannel).toBeNull();
      expect(result.currentIntent).toBeNull();
      expect(result.currentSentiment).toBeNull();
      expect(result.awaitingInput).toBeNull();
      expect(result.lastContactAt).toBeNull();
      expect(result.preferredChannel).toBeNull();
      expect(result.followUpReason).toBeNull();
      expect(result.followUpDeadline).toBeNull();
    });

    it('should map JSON fields as proper types', async () => {
      const contextWithJson = {
        ...mockContext,
        currentEntities: { name: 'John', service: 'haircut' },
        conversationHistory: [{ intent: 'booking', endedAt: '2024-01-15' }],
        reminderPreferences: { sms: true, email: true, push: false },
      };
      prisma.customerContext.findFirst.mockResolvedValue(contextWithJson);

      const result = await service.findOne(mockContextId, mockTenantId);

      expect(result.currentEntities).toEqual({ name: 'John', service: 'haircut' });
      expect(result.conversationHistory).toEqual([
        { intent: 'booking', endedAt: '2024-01-15' },
      ]);
      expect(result.reminderPreferences).toEqual({
        sms: true,
        email: true,
        push: false,
      });
    });
  });
});
