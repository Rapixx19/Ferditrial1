import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { InteractionsService } from './interactions.service';
import { PrismaService } from '../database/prisma.service';

// ============================================================================
// MOCK DATA
// ============================================================================

const mockTenantId = 'tenant-123';
const mockCustomerId = 'customer-123';
const mockStaffId = 'staff-123';
const mockInteractionId = 'interaction-123';

const mockCustomer = {
  id: mockCustomerId,
  tenantId: mockTenantId,
  name: 'Test Customer',
};

const mockStaff = {
  id: mockStaffId,
  tenantId: mockTenantId,
  name: 'Test Staff',
  active: true,
};

const mockInteraction = {
  id: mockInteractionId,
  tenantId: mockTenantId,
  customerId: mockCustomerId,
  type: 'call',
  direction: 'inbound',
  status: 'active',
  intent: 'booking',
  sentiment: 'positive',
  escalated: false,
  escalatedTo: null,
  summary: null,
  metadata: {},
  createdAt: new Date('2024-01-15T10:00:00Z'),
  completedAt: null,
};

const mockInteractionWithRelations = {
  ...mockInteraction,
  calls: [
    { id: 'call-1', twilioCallSid: 'CA123', vapiCallId: 'vapi-1', durationSeconds: 120, outcome: 'completed' },
  ],
  messages: [
    { id: 'msg-1', channel: 'whatsapp', direction: 'inbound', content: 'Hello', status: 'delivered' },
  ],
};

// ============================================================================
// TEST SUITE
// ============================================================================

type MockPrismaService = {
  interaction: {
    create: jest.Mock;
    findMany: jest.Mock;
    findFirst: jest.Mock;
    count: jest.Mock;
    update: jest.Mock;
    delete: jest.Mock;
  };
  customer: {
    findFirst: jest.Mock;
  };
  staff: {
    findFirst: jest.Mock;
  };
};

describe('InteractionsService', () => {
  let service: InteractionsService;
  let prisma: MockPrismaService;

  beforeEach(async () => {
    const mockPrisma = {
      interaction: {
        create: jest.fn(),
        findMany: jest.fn(),
        findFirst: jest.fn(),
        count: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      customer: {
        findFirst: jest.fn(),
      },
      staff: {
        findFirst: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InteractionsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<InteractionsService>(InteractionsService);
    prisma = module.get<PrismaService>(PrismaService) as unknown as MockPrismaService;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ==========================================================================
  // CREATE
  // ==========================================================================

  describe('create', () => {
    it('should create interaction with minimal data', async () => {
      prisma.interaction.create.mockResolvedValue(mockInteraction);

      const result = await service.create(mockTenantId, { type: 'call' });

      expect(result.id).toBe(mockInteractionId);
      expect(result.type).toBe('call');
      expect(prisma.interaction.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenantId: mockTenantId,
          type: 'call',
          status: 'active',
        }),
      });
    });

    it('should create interaction with all fields', async () => {
      prisma.customer.findFirst.mockResolvedValue(mockCustomer);
      prisma.staff.findFirst.mockResolvedValue(mockStaff);
      prisma.interaction.create.mockResolvedValue({
        ...mockInteraction,
        escalated: true,
        escalatedTo: mockStaffId,
      });

      const result = await service.create(mockTenantId, {
        type: 'call',
        customerId: mockCustomerId,
        direction: 'inbound',
        status: 'active',
        intent: 'booking',
        sentiment: 'positive',
        escalated: true,
        escalatedTo: mockStaffId,
        summary: 'Test summary',
        metadata: { key: 'value' },
      });

      expect(result.id).toBeDefined();
      expect(prisma.customer.findFirst).toHaveBeenCalled();
      expect(prisma.staff.findFirst).toHaveBeenCalled();
    });

    it('should throw NotFoundException when customer not found', async () => {
      prisma.customer.findFirst.mockResolvedValue(null);

      await expect(
        service.create(mockTenantId, { type: 'call', customerId: 'invalid-customer' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException when staff not found', async () => {
      prisma.customer.findFirst.mockResolvedValue(mockCustomer);
      prisma.staff.findFirst.mockResolvedValue(null);

      await expect(
        service.create(mockTenantId, {
          type: 'call',
          customerId: mockCustomerId,
          escalatedTo: 'invalid-staff',
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ==========================================================================
  // FIND ALL
  // ==========================================================================

  describe('findAll', () => {
    it('should return paginated interactions', async () => {
      prisma.interaction.findMany.mockResolvedValue([mockInteraction]);
      prisma.interaction.count.mockResolvedValue(1);

      const result = await service.findAll(mockTenantId, 1, 20);

      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
    });

    it('should filter by customerId', async () => {
      prisma.interaction.findMany.mockResolvedValue([mockInteraction]);
      prisma.interaction.count.mockResolvedValue(1);

      await service.findAll(mockTenantId, 1, 20, mockCustomerId);

      expect(prisma.interaction.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ customerId: mockCustomerId }),
        }),
      );
    });

    it('should filter by type', async () => {
      prisma.interaction.findMany.mockResolvedValue([]);
      prisma.interaction.count.mockResolvedValue(0);

      await service.findAll(mockTenantId, 1, 20, undefined, 'call');

      expect(prisma.interaction.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ type: 'call' }),
        }),
      );
    });

    it('should filter by status', async () => {
      prisma.interaction.findMany.mockResolvedValue([]);
      prisma.interaction.count.mockResolvedValue(0);

      await service.findAll(mockTenantId, 1, 20, undefined, undefined, 'active');

      expect(prisma.interaction.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: 'active' }),
        }),
      );
    });

    it('should filter by escalated flag', async () => {
      prisma.interaction.findMany.mockResolvedValue([]);
      prisma.interaction.count.mockResolvedValue(0);

      await service.findAll(mockTenantId, 1, 20, undefined, undefined, undefined, true);

      expect(prisma.interaction.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ escalated: true }),
        }),
      );
    });

    it('should filter by date range', async () => {
      prisma.interaction.findMany.mockResolvedValue([]);
      prisma.interaction.count.mockResolvedValue(0);

      await service.findAll(
        mockTenantId,
        1,
        20,
        undefined,
        undefined,
        undefined,
        undefined,
        '2024-01-01',
        '2024-01-31',
      );

      expect(prisma.interaction.findMany).toHaveBeenCalledWith(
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
  });

  // ==========================================================================
  // FIND ONE
  // ==========================================================================

  describe('findOne', () => {
    it('should return interaction with calls and messages', async () => {
      prisma.interaction.findFirst.mockResolvedValue(mockInteractionWithRelations);

      const result = await service.findOne(mockInteractionId, mockTenantId);

      expect(result.id).toBe(mockInteractionId);
      expect(result.calls).toHaveLength(1);
      expect(result.messages).toHaveLength(1);
      expect(prisma.interaction.findFirst).toHaveBeenCalledWith({
        where: { id: mockInteractionId, tenantId: mockTenantId },
        include: expect.objectContaining({
          calls: expect.any(Object),
          messages: expect.any(Object),
        }),
      });
    });

    it('should throw NotFoundException when not found', async () => {
      prisma.interaction.findFirst.mockResolvedValue(null);

      await expect(service.findOne('invalid-id', mockTenantId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ==========================================================================
  // FIND BY CUSTOMER
  // ==========================================================================

  describe('findByCustomer', () => {
    it('should return paginated customer interactions', async () => {
      prisma.interaction.findMany.mockResolvedValue([mockInteraction]);
      prisma.interaction.count.mockResolvedValue(1);

      const result = await service.findByCustomer(mockTenantId, mockCustomerId, 1, 20);

      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(prisma.interaction.findMany).toHaveBeenCalledWith({
        where: { tenantId: mockTenantId, customerId: mockCustomerId },
        skip: 0,
        take: 20,
        orderBy: { createdAt: 'desc' },
      });
    });

    it('should return empty when customer has no interactions', async () => {
      prisma.interaction.findMany.mockResolvedValue([]);
      prisma.interaction.count.mockResolvedValue(0);

      const result = await service.findByCustomer(mockTenantId, 'no-interactions');

      expect(result.data).toHaveLength(0);
    });
  });

  // ==========================================================================
  // GET ESCALATED
  // ==========================================================================

  describe('getEscalated', () => {
    it('should return active escalated interactions only', async () => {
      const escalatedInteraction = { ...mockInteraction, escalated: true };
      prisma.interaction.findMany.mockResolvedValue([escalatedInteraction]);
      prisma.interaction.count.mockResolvedValue(1);

      const result = await service.getEscalated(mockTenantId);

      expect(result.data).toHaveLength(1);
      expect(prisma.interaction.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenantId: mockTenantId,
            escalated: true,
            completedAt: null,
          },
        }),
      );
    });

    it('should return empty when no escalated interactions', async () => {
      prisma.interaction.findMany.mockResolvedValue([]);
      prisma.interaction.count.mockResolvedValue(0);

      const result = await service.getEscalated(mockTenantId);

      expect(result.data).toHaveLength(0);
    });
  });

  // ==========================================================================
  // UPDATE
  // ==========================================================================

  describe('update', () => {
    it('should update interaction fields', async () => {
      prisma.interaction.findFirst.mockResolvedValue(mockInteraction);
      prisma.interaction.update.mockResolvedValue({
        ...mockInteraction,
        status: 'resolved',
        summary: 'Updated summary',
      });

      const result = await service.update(mockInteractionId, mockTenantId, {
        status: 'resolved',
        summary: 'Updated summary',
      });

      expect(result.status).toBe('resolved');
      expect(result.summary).toBe('Updated summary');
    });

    it('should throw NotFoundException when not found', async () => {
      prisma.interaction.findFirst.mockResolvedValue(null);

      await expect(
        service.update('invalid-id', mockTenantId, { status: 'resolved' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should validate staff when escalatedTo is provided', async () => {
      prisma.interaction.findFirst.mockResolvedValue(mockInteraction);
      prisma.staff.findFirst.mockResolvedValue(null);

      await expect(
        service.update(mockInteractionId, mockTenantId, { escalatedTo: 'invalid-staff' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should connect escalated staff', async () => {
      prisma.interaction.findFirst.mockResolvedValue(mockInteraction);
      prisma.staff.findFirst.mockResolvedValue(mockStaff);
      prisma.interaction.update.mockResolvedValue({
        ...mockInteraction,
        escalatedTo: mockStaffId,
      });

      await service.update(mockInteractionId, mockTenantId, { escalatedTo: mockStaffId });

      expect(prisma.interaction.update).toHaveBeenCalledWith({
        where: { id: mockInteractionId },
        data: expect.objectContaining({
          escalatedStaff: { connect: { id: mockStaffId } },
        }),
      });
    });

    it('should disconnect escalated staff when set to null', async () => {
      prisma.interaction.findFirst.mockResolvedValue({
        ...mockInteraction,
        escalatedTo: mockStaffId,
      });
      prisma.interaction.update.mockResolvedValue({
        ...mockInteraction,
        escalatedTo: null,
      });

      await service.update(mockInteractionId, mockTenantId, { escalatedTo: null });

      expect(prisma.interaction.update).toHaveBeenCalledWith({
        where: { id: mockInteractionId },
        data: expect.objectContaining({
          escalatedStaff: { disconnect: true },
        }),
      });
    });

    it('should only update provided fields', async () => {
      prisma.interaction.findFirst.mockResolvedValue(mockInteraction);
      prisma.interaction.update.mockResolvedValue({
        ...mockInteraction,
        intent: 'inquiry',
      });

      await service.update(mockInteractionId, mockTenantId, { intent: 'inquiry' });

      expect(prisma.interaction.update).toHaveBeenCalledWith({
        where: { id: mockInteractionId },
        data: { intent: 'inquiry' },
      });
    });
  });

  // ==========================================================================
  // ESCALATE
  // ==========================================================================

  describe('escalate', () => {
    it('should escalate interaction to staff', async () => {
      prisma.interaction.findFirst.mockResolvedValue(mockInteraction);
      prisma.staff.findFirst.mockResolvedValue(mockStaff);
      prisma.interaction.update.mockResolvedValue({
        ...mockInteraction,
        escalated: true,
        escalatedTo: mockStaffId,
        status: 'escalated',
      });

      const result = await service.escalate(mockInteractionId, mockTenantId, mockStaffId, 'Customer requested');

      expect(result.escalated).toBe(true);
      expect(result.escalatedTo).toBe(mockStaffId);
      expect(result.status).toBe('escalated');
      expect(prisma.interaction.update).toHaveBeenCalledWith({
        where: { id: mockInteractionId },
        data: expect.objectContaining({
          escalated: true,
          escalatedTo: mockStaffId,
          status: 'escalated',
          metadata: expect.objectContaining({
            escalationReason: 'Customer requested',
          }),
        }),
      });
    });

    it('should throw NotFoundException when interaction not found', async () => {
      prisma.interaction.findFirst.mockResolvedValue(null);

      await expect(
        service.escalate('invalid-id', mockTenantId, mockStaffId),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException when staff not found', async () => {
      prisma.interaction.findFirst.mockResolvedValue(mockInteraction);
      prisma.staff.findFirst.mockResolvedValue(null);

      await expect(
        service.escalate(mockInteractionId, mockTenantId, 'invalid-staff'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should require active staff member', async () => {
      prisma.interaction.findFirst.mockResolvedValue(mockInteraction);
      prisma.staff.findFirst.mockResolvedValue(null); // inactive staff won't be found

      await expect(
        service.escalate(mockInteractionId, mockTenantId, mockStaffId),
      ).rejects.toThrow(NotFoundException);

      expect(prisma.staff.findFirst).toHaveBeenCalledWith({
        where: { id: mockStaffId, tenantId: mockTenantId, active: true },
      });
    });

    it('should preserve existing metadata when escalating', async () => {
      prisma.interaction.findFirst.mockResolvedValue({
        ...mockInteraction,
        metadata: { existingKey: 'existingValue' },
      });
      prisma.staff.findFirst.mockResolvedValue(mockStaff);
      prisma.interaction.update.mockResolvedValue({
        ...mockInteraction,
        escalated: true,
        escalatedTo: mockStaffId,
      });

      await service.escalate(mockInteractionId, mockTenantId, mockStaffId, 'Test reason');

      expect(prisma.interaction.update).toHaveBeenCalledWith({
        where: { id: mockInteractionId },
        data: expect.objectContaining({
          metadata: expect.objectContaining({
            existingKey: 'existingValue',
            escalationReason: 'Test reason',
          }),
        }),
      });
    });
  });

  // ==========================================================================
  // COMPLETE
  // ==========================================================================

  describe('complete', () => {
    it('should mark interaction as completed', async () => {
      prisma.interaction.findFirst.mockResolvedValue(mockInteraction);
      prisma.interaction.update.mockResolvedValue({
        ...mockInteraction,
        status: 'completed',
        completedAt: new Date(),
      });

      const result = await service.complete(mockInteractionId, mockTenantId);

      expect(result.status).toBe('completed');
      expect(prisma.interaction.update).toHaveBeenCalledWith({
        where: { id: mockInteractionId },
        data: expect.objectContaining({
          status: 'completed',
          completedAt: expect.any(Date),
        }),
      });
    });

    it('should include summary if provided', async () => {
      prisma.interaction.findFirst.mockResolvedValue(mockInteraction);
      prisma.interaction.update.mockResolvedValue({
        ...mockInteraction,
        status: 'completed',
        summary: 'Completed with summary',
      });

      await service.complete(mockInteractionId, mockTenantId, 'Completed with summary');

      expect(prisma.interaction.update).toHaveBeenCalledWith({
        where: { id: mockInteractionId },
        data: expect.objectContaining({
          summary: 'Completed with summary',
        }),
      });
    });

    it('should throw NotFoundException when not found', async () => {
      prisma.interaction.findFirst.mockResolvedValue(null);

      await expect(service.complete('invalid-id', mockTenantId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ==========================================================================
  // GET STATS
  // ==========================================================================

  describe('getStats', () => {
    it('should calculate interaction statistics', async () => {
      const interactions = [
        { type: 'call', status: 'completed', intent: 'booking', escalated: false, createdAt: new Date('2024-01-15T10:00:00Z'), completedAt: new Date('2024-01-15T10:05:00Z') },
        { type: 'call', status: 'completed', intent: 'inquiry', escalated: true, createdAt: new Date('2024-01-15T11:00:00Z'), completedAt: new Date('2024-01-15T11:10:00Z') },
        { type: 'message', status: 'active', intent: 'booking', escalated: false, createdAt: new Date('2024-01-15T12:00:00Z'), completedAt: null },
      ];
      prisma.interaction.findMany.mockResolvedValue(interactions);

      const result = await service.getStats(mockTenantId);

      expect(result.totalInteractions).toBe(3);
      expect(result.byType.call).toBe(2);
      expect(result.byType.message).toBe(1);
      expect(result.byStatus.completed).toBe(2);
      expect(result.byStatus.active).toBe(1);
      expect(result.byIntent.booking).toBe(2);
      expect(result.byIntent.inquiry).toBe(1);
      expect(result.escalationRate).toBe(0.33);
      expect(result.averageResolutionTime).toBe(450); // (300 + 600) / 2 seconds
    });

    it('should handle zero interactions', async () => {
      prisma.interaction.findMany.mockResolvedValue([]);

      const result = await service.getStats(mockTenantId);

      expect(result.totalInteractions).toBe(0);
      expect(result.byType).toEqual({});
      expect(result.byStatus).toEqual({});
      expect(result.byIntent).toEqual({});
      expect(result.escalationRate).toBe(0);
      expect(result.averageResolutionTime).toBeNull();
    });

    it('should handle null status and intent', async () => {
      const interactions = [
        { type: 'call', status: null, intent: null, escalated: false, createdAt: new Date(), completedAt: null },
      ];
      prisma.interaction.findMany.mockResolvedValue(interactions);

      const result = await service.getStats(mockTenantId);

      expect(result.byStatus).toEqual({});
      expect(result.byIntent).toEqual({});
    });

    it('should filter by date range', async () => {
      prisma.interaction.findMany.mockResolvedValue([]);

      await service.getStats(mockTenantId, '2024-01-01', '2024-01-31');

      expect(prisma.interaction.findMany).toHaveBeenCalledWith(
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

    it('should return null resolution time when no completed interactions', async () => {
      const interactions = [
        { type: 'call', status: 'active', intent: 'booking', escalated: false, createdAt: new Date(), completedAt: null },
      ];
      prisma.interaction.findMany.mockResolvedValue(interactions);

      const result = await service.getStats(mockTenantId);

      expect(result.averageResolutionTime).toBeNull();
    });
  });

  // ==========================================================================
  // REMOVE
  // ==========================================================================

  describe('remove', () => {
    it('should delete interaction', async () => {
      prisma.interaction.findFirst.mockResolvedValue(mockInteraction);
      prisma.interaction.delete.mockResolvedValue(mockInteraction);

      await service.remove(mockInteractionId, mockTenantId);

      expect(prisma.interaction.delete).toHaveBeenCalledWith({
        where: { id: mockInteractionId },
      });
    });

    it('should throw NotFoundException when not found', async () => {
      prisma.interaction.findFirst.mockResolvedValue(null);

      await expect(service.remove('invalid-id', mockTenantId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
