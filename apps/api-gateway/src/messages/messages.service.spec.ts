import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { MessagesService } from './messages.service';
import { PrismaService } from '../database/prisma.service';

// ============================================================================
// MOCK DATA
// ============================================================================

const mockTenantId = 'tenant-123';
const mockCustomerId = 'customer-123';
const mockMessageId = 'message-123';

const mockMessage = {
  id: mockMessageId,
  tenantId: mockTenantId,
  customerId: mockCustomerId,
  interactionId: 'interaction-123',
  channel: 'whatsapp',
  direction: 'inbound',
  content: 'Hello, I would like to book an appointment',
  status: 'delivered',
  externalMessageId: 'wa-msg-123',
  metadata: { platform: 'whatsapp' },
  createdAt: new Date('2024-01-15T10:00:00Z'),
};

const mockSmsMessage = {
  ...mockMessage,
  id: 'message-124',
  channel: 'sms',
  externalMessageId: 'sms-msg-123',
};

const mockEmailMessage = {
  ...mockMessage,
  id: 'message-125',
  channel: 'email',
  direction: 'outbound',
  status: 'sent',
  externalMessageId: 'email-msg-123',
};

// ============================================================================
// TEST SUITE
// ============================================================================

type MockPrismaService = {
  message: {
    findMany: jest.Mock;
    findFirst: jest.Mock;
    count: jest.Mock;
  };
};

describe('MessagesService', () => {
  let service: MessagesService;
  let prisma: MockPrismaService;

  beforeEach(async () => {
    const mockPrisma = {
      message: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        count: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MessagesService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<MessagesService>(MessagesService);
    prisma = module.get<PrismaService>(PrismaService) as unknown as MockPrismaService;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ==========================================================================
  // FIND ALL
  // ==========================================================================

  describe('findAll', () => {
    it('should return paginated messages', async () => {
      prisma.message.findMany.mockResolvedValue([mockMessage]);
      prisma.message.count.mockResolvedValue(1);

      const result = await service.findAll(mockTenantId, 1, 20);

      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
      expect(prisma.message.findMany).toHaveBeenCalledWith({
        where: { tenantId: mockTenantId },
        skip: 0,
        take: 20,
        orderBy: { createdAt: 'desc' },
      });
    });

    it('should calculate skip correctly for pagination', async () => {
      prisma.message.findMany.mockResolvedValue([]);
      prisma.message.count.mockResolvedValue(0);

      await service.findAll(mockTenantId, 3, 10);

      expect(prisma.message.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 20,
          take: 10,
        }),
      );
    });

    it('should filter by customerId', async () => {
      prisma.message.findMany.mockResolvedValue([mockMessage]);
      prisma.message.count.mockResolvedValue(1);

      await service.findAll(mockTenantId, 1, 20, mockCustomerId);

      expect(prisma.message.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ customerId: mockCustomerId }),
        }),
      );
    });

    it('should filter by channel', async () => {
      prisma.message.findMany.mockResolvedValue([mockMessage]);
      prisma.message.count.mockResolvedValue(1);

      await service.findAll(mockTenantId, 1, 20, undefined, 'whatsapp');

      expect(prisma.message.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ channel: 'whatsapp' }),
        }),
      );
    });

    it('should filter by direction', async () => {
      prisma.message.findMany.mockResolvedValue([mockMessage]);
      prisma.message.count.mockResolvedValue(1);

      await service.findAll(mockTenantId, 1, 20, undefined, undefined, 'inbound');

      expect(prisma.message.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ direction: 'inbound' }),
        }),
      );
    });

    it('should filter by date range', async () => {
      prisma.message.findMany.mockResolvedValue([mockMessage]);
      prisma.message.count.mockResolvedValue(1);

      await service.findAll(
        mockTenantId,
        1,
        20,
        undefined,
        undefined,
        undefined,
        '2024-01-01',
        '2024-01-31',
      );

      expect(prisma.message.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            createdAt: {
              gte: new Date('2024-01-01'),
              lte: new Date('2024-01-31'),
            },
          }),
        }),
      );
    });

    it('should return empty data when no messages found', async () => {
      prisma.message.findMany.mockResolvedValue([]);
      prisma.message.count.mockResolvedValue(0);

      const result = await service.findAll(mockTenantId);

      expect(result.data).toHaveLength(0);
      expect(result.total).toBe(0);
    });

    it('should apply multiple filters together', async () => {
      prisma.message.findMany.mockResolvedValue([mockMessage]);
      prisma.message.count.mockResolvedValue(1);

      await service.findAll(mockTenantId, 1, 20, mockCustomerId, 'whatsapp', 'inbound');

      expect(prisma.message.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            customerId: mockCustomerId,
            channel: 'whatsapp',
            direction: 'inbound',
          }),
        }),
      );
    });
  });

  // ==========================================================================
  // FIND ONE
  // ==========================================================================

  describe('findOne', () => {
    it('should return message by id', async () => {
      prisma.message.findFirst.mockResolvedValue(mockMessage);

      const result = await service.findOne(mockMessageId, mockTenantId);

      expect(result.id).toBe(mockMessageId);
      expect(result.channel).toBe('whatsapp');
      expect(prisma.message.findFirst).toHaveBeenCalledWith({
        where: { id: mockMessageId, tenantId: mockTenantId },
      });
    });

    it('should throw NotFoundException when message not found', async () => {
      prisma.message.findFirst.mockResolvedValue(null);

      await expect(service.findOne('invalid-id', mockTenantId)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should enforce tenant isolation', async () => {
      prisma.message.findFirst.mockResolvedValue(null);

      await expect(service.findOne(mockMessageId, 'other-tenant')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ==========================================================================
  // FIND BY CUSTOMER
  // ==========================================================================

  describe('findByCustomer', () => {
    it('should return paginated messages for customer', async () => {
      prisma.message.findMany.mockResolvedValue([mockMessage]);
      prisma.message.count.mockResolvedValue(1);

      const result = await service.findByCustomer(mockTenantId, mockCustomerId, 1, 20);

      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(prisma.message.findMany).toHaveBeenCalledWith({
        where: { tenantId: mockTenantId, customerId: mockCustomerId },
        skip: 0,
        take: 20,
        orderBy: { createdAt: 'desc' },
      });
    });

    it('should filter by channel', async () => {
      prisma.message.findMany.mockResolvedValue([mockMessage]);
      prisma.message.count.mockResolvedValue(1);

      await service.findByCustomer(mockTenantId, mockCustomerId, 1, 20, 'whatsapp');

      expect(prisma.message.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ channel: 'whatsapp' }),
        }),
      );
    });

    it('should return empty when customer has no messages', async () => {
      prisma.message.findMany.mockResolvedValue([]);
      prisma.message.count.mockResolvedValue(0);

      const result = await service.findByCustomer(mockTenantId, 'no-messages-customer');

      expect(result.data).toHaveLength(0);
      expect(result.total).toBe(0);
    });
  });

  // ==========================================================================
  // GET CONVERSATION THREAD
  // ==========================================================================

  describe('getConversationThread', () => {
    it('should return messages ordered by createdAt ascending', async () => {
      const messages = [
        { ...mockMessage, id: 'msg-1', createdAt: new Date('2024-01-15T10:00:00Z') },
        { ...mockMessage, id: 'msg-2', createdAt: new Date('2024-01-15T10:05:00Z') },
        { ...mockMessage, id: 'msg-3', createdAt: new Date('2024-01-15T10:10:00Z') },
      ];
      prisma.message.findMany.mockResolvedValue(messages);

      const result = await service.getConversationThread(mockTenantId, mockCustomerId, 'whatsapp');

      expect(result).toHaveLength(3);
      expect(prisma.message.findMany).toHaveBeenCalledWith({
        where: {
          tenantId: mockTenantId,
          customerId: mockCustomerId,
          channel: 'whatsapp',
        },
        take: 50,
        orderBy: { createdAt: 'asc' },
      });
    });

    it('should respect custom limit', async () => {
      prisma.message.findMany.mockResolvedValue([]);

      await service.getConversationThread(mockTenantId, mockCustomerId, 'sms', 100);

      expect(prisma.message.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 100 }),
      );
    });

    it('should return empty array for no messages', async () => {
      prisma.message.findMany.mockResolvedValue([]);

      const result = await service.getConversationThread(mockTenantId, mockCustomerId, 'email');

      expect(result).toHaveLength(0);
    });
  });

  // ==========================================================================
  // GET STATS
  // ==========================================================================

  describe('getStats', () => {
    it('should calculate message statistics', async () => {
      const messages = [
        { channel: 'whatsapp', direction: 'inbound', status: 'delivered' },
        { channel: 'whatsapp', direction: 'outbound', status: 'delivered' },
        { channel: 'sms', direction: 'inbound', status: 'read' },
        { channel: 'email', direction: 'outbound', status: 'sent' },
      ];
      prisma.message.findMany.mockResolvedValue(messages);
      prisma.message.count.mockResolvedValue(4);

      const result = await service.getStats(mockTenantId);

      expect(result.totalMessages).toBe(4);
      expect(result.messagesByChannel.whatsapp).toBe(2);
      expect(result.messagesByChannel.sms).toBe(1);
      expect(result.messagesByChannel.email).toBe(1);
      expect(result.messagesByDirection.inbound).toBe(2);
      expect(result.messagesByDirection.outbound).toBe(2);
      expect(result.messagesByStatus.delivered).toBe(2);
      expect(result.messagesByStatus.read).toBe(1);
      expect(result.messagesByStatus.sent).toBe(1);
    });

    it('should handle zero messages', async () => {
      prisma.message.findMany.mockResolvedValue([]);
      prisma.message.count.mockResolvedValue(0);

      const result = await service.getStats(mockTenantId);

      expect(result.totalMessages).toBe(0);
      expect(result.messagesByChannel.whatsapp).toBe(0);
      expect(result.messagesByChannel.sms).toBe(0);
      expect(result.messagesByChannel.email).toBe(0);
      expect(result.messagesByDirection.inbound).toBe(0);
      expect(result.messagesByDirection.outbound).toBe(0);
      expect(result.messagesByStatus).toEqual({});
    });

    it('should handle null status values', async () => {
      const messages = [
        { channel: 'whatsapp', direction: 'inbound', status: null },
        { channel: 'sms', direction: 'outbound', status: 'delivered' },
      ];
      prisma.message.findMany.mockResolvedValue(messages);
      prisma.message.count.mockResolvedValue(2);

      const result = await service.getStats(mockTenantId);

      expect(result.totalMessages).toBe(2);
      expect(result.messagesByStatus.delivered).toBe(1);
      expect(result.messagesByStatus.null).toBeUndefined();
    });

    it('should filter by date range', async () => {
      prisma.message.findMany.mockResolvedValue([]);
      prisma.message.count.mockResolvedValue(0);

      await service.getStats(mockTenantId, '2024-01-01', '2024-01-31');

      expect(prisma.message.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            createdAt: {
              gte: new Date('2024-01-01'),
              lte: new Date('2024-01-31'),
            },
          }),
        }),
      );
    });

    it('should handle unknown channel values', async () => {
      const messages = [
        { channel: 'unknown', direction: 'inbound', status: 'delivered' },
      ];
      prisma.message.findMany.mockResolvedValue(messages);
      prisma.message.count.mockResolvedValue(1);

      const result = await service.getStats(mockTenantId);

      expect(result.messagesByChannel.whatsapp).toBe(0);
      expect(result.messagesByChannel.sms).toBe(0);
      expect(result.messagesByChannel.email).toBe(0);
    });

    it('should count multiple statuses correctly', async () => {
      const messages = [
        { channel: 'whatsapp', direction: 'inbound', status: 'delivered' },
        { channel: 'whatsapp', direction: 'inbound', status: 'delivered' },
        { channel: 'whatsapp', direction: 'inbound', status: 'failed' },
        { channel: 'whatsapp', direction: 'inbound', status: 'failed' },
        { channel: 'whatsapp', direction: 'inbound', status: 'failed' },
      ];
      prisma.message.findMany.mockResolvedValue(messages);
      prisma.message.count.mockResolvedValue(5);

      const result = await service.getStats(mockTenantId);

      expect(result.messagesByStatus.delivered).toBe(2);
      expect(result.messagesByStatus.failed).toBe(3);
    });
  });

  // ==========================================================================
  // RESPONSE MAPPING
  // ==========================================================================

  describe('response mapping', () => {
    it('should map metadata as object', async () => {
      prisma.message.findFirst.mockResolvedValue(mockMessage);

      const result = await service.findOne(mockMessageId, mockTenantId);

      expect(result.metadata).toEqual({ platform: 'whatsapp' });
    });

    it('should handle null fields', async () => {
      const messageWithNulls = {
        ...mockMessage,
        customerId: null,
        interactionId: null,
        content: null,
        status: null,
        metadata: null,
      };
      prisma.message.findFirst.mockResolvedValue(messageWithNulls);

      const result = await service.findOne(mockMessageId, mockTenantId);

      expect(result.customerId).toBeNull();
      expect(result.interactionId).toBeNull();
      expect(result.content).toBeNull();
      expect(result.status).toBeNull();
    });
  });
});
