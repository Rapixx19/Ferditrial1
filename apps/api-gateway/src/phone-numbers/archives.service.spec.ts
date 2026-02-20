import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { NotFoundException } from '@nestjs/common';
import { ArchivesService } from './archives.service.js';
import { PrismaService } from '../database/prisma.service.js';
import {
  MockedPrismaService,
  createMockPrismaService,
} from '../common/testing/mock-prisma.types.js';

describe('ArchivesService', () => {
  let service: ArchivesService;
  let prismaService: MockedPrismaService;

  const mockTenant = {
    id: 'tenant-1',
    name: 'Test Business',
    email: 'test@example.com',
  };

  const mockCustomer = {
    id: 'customer-1',
    name: 'John Doe',
    phone: '+14155551111',
    tenantId: 'tenant-1',
  };

  const mockMessages = [
    {
      id: 'msg-1',
      tenantId: 'tenant-1',
      customerId: 'customer-1',
      direction: 'inbound',
      content: 'Hello, I would like to book an appointment',
      channel: 'whatsapp',
      createdAt: new Date('2024-01-15T10:00:00Z'),
      customer: mockCustomer,
    },
    {
      id: 'msg-2',
      tenantId: 'tenant-1',
      customerId: 'customer-1',
      direction: 'outbound',
      content: 'Sure, when would you like to come in?',
      channel: 'whatsapp',
      createdAt: new Date('2024-01-15T10:01:00Z'),
      customer: mockCustomer,
    },
  ];

  const mockArchivedConversation = {
    id: 'archive-1',
    originalTenantId: 'tenant-1',
    originalTenantName: 'Test Business',
    phoneNumber: '+14155551234',
    customerPhone: '+14155551111',
    customerName: 'John Doe',
    messages: [
      {
        id: 'msg-1',
        direction: 'inbound',
        content: 'Hello',
        timestamp: '2024-01-15T10:00:00Z',
        channel: 'whatsapp',
      },
    ],
    messageCount: 1,
    firstMessageAt: new Date('2024-01-15T10:00:00Z'),
    lastMessageAt: new Date('2024-01-15T10:01:00Z'),
    archivedAt: new Date(),
    archivedReason: 'cancellation',
    retentionUntil: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
  };

  beforeEach(async () => {
    prismaService = createMockPrismaService();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ArchivesService,
        {
          provide: PrismaService,
          useValue: prismaService,
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn().mockReturnValue(365),
          },
        },
      ],
    }).compile();

    service = module.get<ArchivesService>(ArchivesService);
  });

  describe('archiveConversationsForNumber', () => {
    it('should archive conversations grouped by customer', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);
      prismaService.message.findMany.mockResolvedValue(mockMessages);
      prismaService.archivedConversation.create.mockResolvedValue(mockArchivedConversation);

      const result = await service.archiveConversationsForNumber(
        '+14155551234',
        'tenant-1',
        'cancellation',
      );

      expect(result).toBe(1); // One customer = one archived conversation
      expect(prismaService.archivedConversation.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            originalTenantId: 'tenant-1',
            originalTenantName: 'Test Business',
            phoneNumber: '+14155551234',
            customerPhone: '+14155551111',
            archivedReason: 'cancellation',
          }),
        }),
      );
    });

    it('should throw NotFoundException if tenant not found', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(null);

      await expect(
        service.archiveConversationsForNumber('+14155551234', 'invalid-tenant', 'cancellation'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should return 0 when no messages to archive', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);
      prismaService.message.findMany.mockResolvedValue([]);

      const result = await service.archiveConversationsForNumber(
        '+14155551234',
        'tenant-1',
        'cancellation',
      );

      expect(result).toBe(0);
      expect(prismaService.archivedConversation.create).not.toHaveBeenCalled();
    });

    it('should skip messages without customer phone', async () => {
      const messagesWithoutPhone = [
        {
          ...mockMessages[0],
          customer: { ...mockCustomer, phone: null },
        },
      ];
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);
      prismaService.message.findMany.mockResolvedValue(messagesWithoutPhone);

      const result = await service.archiveConversationsForNumber(
        '+14155551234',
        'tenant-1',
        'cancellation',
      );

      expect(result).toBe(0);
    });
  });

  describe('getArchivedConversationsByPhone', () => {
    it('should return paginated archived conversations by phone number', async () => {
      prismaService.archivedConversation.findMany.mockResolvedValue([mockArchivedConversation]);
      prismaService.archivedConversation.count.mockResolvedValue(1);

      const result = await service.getArchivedConversationsByPhone('+14155551234', 1, 20);

      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
      expect(prismaService.archivedConversation.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { phoneNumber: '+14155551234' },
        }),
      );
    });

    it('should return empty array when no conversations found', async () => {
      prismaService.archivedConversation.findMany.mockResolvedValue([]);
      prismaService.archivedConversation.count.mockResolvedValue(0);

      const result = await service.getArchivedConversationsByPhone('+19999999999');

      expect(result.data).toHaveLength(0);
      expect(result.total).toBe(0);
    });
  });

  describe('getArchivedConversationsByTenant', () => {
    it('should return paginated archived conversations by tenant', async () => {
      prismaService.archivedConversation.findMany.mockResolvedValue([mockArchivedConversation]);
      prismaService.archivedConversation.count.mockResolvedValue(1);

      const result = await service.getArchivedConversationsByTenant('tenant-1', 1, 20);

      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(prismaService.archivedConversation.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { originalTenantId: 'tenant-1' },
        }),
      );
    });
  });

  describe('getArchivedConversation', () => {
    it('should return a specific archived conversation with messages', async () => {
      prismaService.archivedConversation.findUnique.mockResolvedValue(mockArchivedConversation);

      const result = await service.getArchivedConversation('archive-1');

      expect(result.conversation.id).toBe('archive-1');
      expect(result.messages).toHaveLength(1);
    });

    it('should throw NotFoundException if conversation not found', async () => {
      prismaService.archivedConversation.findUnique.mockResolvedValue(null);

      await expect(service.getArchivedConversation('invalid-id')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('cleanupExpiredArchives', () => {
    it('should delete archived conversations past retention date', async () => {
      prismaService.archivedConversation.deleteMany.mockResolvedValue({ count: 5 });

      const result = await service.cleanupExpiredArchives();

      expect(result).toBe(5);
      expect(prismaService.archivedConversation.deleteMany).toHaveBeenCalledWith({
        where: {
          retentionUntil: { lte: expect.any(Date) },
        },
      });
    });

    it('should return 0 when no archives to clean up', async () => {
      prismaService.archivedConversation.deleteMany.mockResolvedValue({ count: 0 });

      const result = await service.cleanupExpiredArchives();

      expect(result).toBe(0);
    });
  });
});
