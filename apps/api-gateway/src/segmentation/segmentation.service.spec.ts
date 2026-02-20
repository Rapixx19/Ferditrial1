import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { SegmentationService } from './segmentation.service.js';
import { PrismaService } from '../database/prisma.service.js';
import {
  MockedPrismaService,
  createMockPrismaService,
} from '../common/testing/mock-prisma.types.js';

// Mock data
const mockTenantId = 'tenant-123';

const mockSegment = {
  id: 'segment-123',
  tenantId: mockTenantId,
  name: 'VIP Customers',
  description: 'Customers with VIP status',
  rules: [{ field: 'vip', operator: 'equals', value: true }],
  isStatic: false,
  memberCount: 10,
  lastRefresh: new Date('2025-01-15T10:00:00Z'),
  active: true,
  createdAt: new Date('2025-01-01T00:00:00Z'),
  updatedAt: new Date('2025-01-15T10:00:00Z'),
};

const mockStaticSegment = {
  ...mockSegment,
  id: 'segment-static-123',
  name: 'Manual Segment',
  description: 'Manually curated segment',
  rules: [],
  isStatic: true,
  memberCount: 5,
  lastRefresh: null,
};

const mockCustomer = {
  id: 'customer-123',
  tenantId: mockTenantId,
  name: 'John Doe',
  email: 'john@example.com',
  phone: '+1234567890',
  vip: true,
  blacklisted: false,
  tags: ['loyal', 'premium'],
  languagePreference: 'en',
  deletedAt: null,
  createdAt: new Date('2024-06-01T00:00:00Z'),
  updatedAt: new Date('2025-01-01T00:00:00Z'),
};

const mockCustomer2 = {
  ...mockCustomer,
  id: 'customer-456',
  name: 'Jane Smith',
  email: 'jane@example.com',
  phone: '+1987654321',
  vip: false,
  tags: ['new'],
};

const mockMembership = {
  id: 'membership-123',
  segmentId: 'segment-123',
  customerId: 'customer-123',
  addedAt: new Date('2025-01-10T00:00:00Z'),
  customer: {
    id: 'customer-123',
    name: 'John Doe',
    email: 'john@example.com',
    phone: '+1234567890',
    vip: true,
    tags: ['loyal', 'premium'],
    languagePreference: 'en',
    createdAt: new Date('2024-06-01T00:00:00Z'),
  },
};

describe('SegmentationService', () => {
  let service: SegmentationService;
  let prismaService: MockedPrismaService;

  beforeEach(async () => {
    prismaService = createMockPrismaService();

    // Configure $transaction to pass through to callbacks
    prismaService.$transaction.mockImplementation((callback: unknown) =>
      (callback as (tx: MockedPrismaService) => Promise<unknown>)(prismaService),
    );

    const module: TestingModule = await Test.createTestingModule({
      providers: [SegmentationService, { provide: PrismaService, useValue: prismaService }],
    }).compile();

    service = module.get<SegmentationService>(SegmentationService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    const createStaticDto = {
      tenantId: mockTenantId,
      name: 'New Segment',
      description: 'Test segment',
      rules: [],
      isStatic: true,
    };

    const createDynamicDto = {
      tenantId: mockTenantId,
      name: 'Dynamic Segment',
      description: 'Dynamic test segment',
      rules: [{ field: 'vip' as const, operator: 'equals' as const, value: true }],
      isStatic: false,
    };

    it('should create a static segment successfully', async () => {
      const createdSegment = { ...mockStaticSegment, name: 'New Segment' };
      prismaService.customerSegment.create.mockResolvedValue(createdSegment);
      prismaService.customerSegment.findFirst.mockResolvedValue(createdSegment);

      const result = await service.create(createStaticDto);

      expect(result).toBeDefined();
      expect(result.name).toBe('New Segment');
      expect(result.isStatic).toBe(true);
      expect(prismaService.customerSegment.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenantId: mockTenantId,
          name: 'New Segment',
          isStatic: true,
          active: true,
          memberCount: 0,
        }),
      });
    });

    it('should create a dynamic segment and trigger membership refresh', async () => {
      const createdSegment = { ...mockSegment, name: 'Dynamic Segment', memberCount: 0 };
      prismaService.customerSegment.create.mockResolvedValue(createdSegment);
      prismaService.customerSegment.findFirst.mockResolvedValue({
        ...createdSegment,
        memberCount: 1,
      });
      prismaService.customer.findMany.mockResolvedValue([mockCustomer]);
      prismaService.customerSegmentMembership.findMany.mockResolvedValue([]);

      const result = await service.create(createDynamicDto);

      expect(result).toBeDefined();
      expect(result.name).toBe('Dynamic Segment');
      // Should have called refresh membership for dynamic segment
      expect(prismaService.customer.findMany).toHaveBeenCalled();
    });

    it('should create a segment without description', async () => {
      const dtoWithoutDescription = {
        tenantId: mockTenantId,
        name: 'No Desc Segment',
        rules: [],
        isStatic: true,
      };
      const createdSegment = {
        ...mockStaticSegment,
        name: 'No Desc Segment',
        description: null,
      };
      prismaService.customerSegment.create.mockResolvedValue(createdSegment);
      prismaService.customerSegment.findFirst.mockResolvedValue(createdSegment);

      const result = await service.create(dtoWithoutDescription);

      expect(result.description).toBeNull();
      expect(prismaService.customerSegment.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          description: null,
        }),
      });
    });

    it('should default isStatic to false when not provided', async () => {
      const dtoWithoutIsStatic = {
        tenantId: mockTenantId,
        name: 'Default Dynamic',
        rules: [{ field: 'vip' as const, operator: 'equals' as const, value: true }],
      };
      const createdSegment = { ...mockSegment, name: 'Default Dynamic', isStatic: false };
      prismaService.customerSegment.create.mockResolvedValue(createdSegment);
      prismaService.customerSegment.findFirst.mockResolvedValue(createdSegment);
      prismaService.customer.findMany.mockResolvedValue([]);
      prismaService.customerSegmentMembership.findMany.mockResolvedValue([]);

      const result = await service.create(dtoWithoutIsStatic);

      expect(result.isStatic).toBe(false);
    });
  });

  describe('findOne', () => {
    it('should return a segment by id', async () => {
      prismaService.customerSegment.findFirst.mockResolvedValue(mockSegment);

      const result = await service.findOne('segment-123', mockTenantId);

      expect(result).toBeDefined();
      expect(result.id).toBe('segment-123');
      expect(result.name).toBe('VIP Customers');
      expect(prismaService.customerSegment.findFirst).toHaveBeenCalledWith({
        where: { id: 'segment-123', tenantId: mockTenantId },
      });
    });

    it('should throw NotFoundException when segment not found', async () => {
      prismaService.customerSegment.findFirst.mockResolvedValue(null);

      await expect(service.findOne('invalid-id', mockTenantId)).rejects.toThrow(NotFoundException);
    });

    it('should not return segment from different tenant', async () => {
      prismaService.customerSegment.findFirst.mockResolvedValue(null);

      await expect(service.findOne('segment-123', 'other-tenant')).rejects.toThrow(
        NotFoundException,
      );

      expect(prismaService.customerSegment.findFirst).toHaveBeenCalledWith({
        where: { id: 'segment-123', tenantId: 'other-tenant' },
      });
    });
  });

  describe('findAllByTenant', () => {
    it('should return paginated segments', async () => {
      const segments = [mockSegment, mockStaticSegment];
      prismaService.customerSegment.findMany.mockResolvedValue(segments);
      prismaService.customerSegment.count.mockResolvedValue(2);

      const result = await service.findAllByTenant(mockTenantId, 1, 20);

      expect(result.data).toHaveLength(2);
      expect(result.total).toBe(2);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
    });

    it('should return only active segments by default', async () => {
      prismaService.customerSegment.findMany.mockResolvedValue([mockSegment]);
      prismaService.customerSegment.count.mockResolvedValue(1);

      await service.findAllByTenant(mockTenantId, 1, 20, true);

      expect(prismaService.customerSegment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenantId: mockTenantId,
            active: true,
          }),
        }),
      );
    });

    it('should return all segments when activeOnly is false', async () => {
      const inactiveSegment = { ...mockSegment, active: false };
      prismaService.customerSegment.findMany.mockResolvedValue([mockSegment, inactiveSegment]);
      prismaService.customerSegment.count.mockResolvedValue(2);

      const result = await service.findAllByTenant(mockTenantId, 1, 20, false);

      expect(result.data).toHaveLength(2);
      expect(prismaService.customerSegment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenantId: mockTenantId },
        }),
      );
    });

    it('should handle pagination correctly', async () => {
      prismaService.customerSegment.findMany.mockResolvedValue([mockSegment]);
      prismaService.customerSegment.count.mockResolvedValue(25);

      const result = await service.findAllByTenant(mockTenantId, 2, 10);

      expect(result.page).toBe(2);
      expect(result.limit).toBe(10);
      expect(prismaService.customerSegment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 10,
          take: 10,
        }),
      );
    });

    it('should use default pagination values', async () => {
      prismaService.customerSegment.findMany.mockResolvedValue([]);
      prismaService.customerSegment.count.mockResolvedValue(0);

      const result = await service.findAllByTenant(mockTenantId);

      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
      expect(prismaService.customerSegment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 0,
          take: 20,
        }),
      );
    });

    it('should order segments by createdAt descending', async () => {
      prismaService.customerSegment.findMany.mockResolvedValue([mockSegment]);
      prismaService.customerSegment.count.mockResolvedValue(1);

      await service.findAllByTenant(mockTenantId);

      expect(prismaService.customerSegment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: { createdAt: 'desc' },
        }),
      );
    });
  });

  describe('update', () => {
    it('should update segment name', async () => {
      prismaService.customerSegment.findFirst
        .mockResolvedValueOnce(mockSegment) // First call: find existing
        .mockResolvedValueOnce({ ...mockSegment, name: 'Updated Name' }); // Second call: findOne after update
      prismaService.customerSegment.update.mockResolvedValue({
        ...mockSegment,
        name: 'Updated Name',
      });

      const result = await service.update('segment-123', mockTenantId, {
        name: 'Updated Name',
      });

      expect(result.name).toBe('Updated Name');
      expect(prismaService.customerSegment.update).toHaveBeenCalledWith({
        where: { id: 'segment-123' },
        data: { name: 'Updated Name' },
      });
    });

    it('should update segment description', async () => {
      prismaService.customerSegment.findFirst
        .mockResolvedValueOnce(mockSegment)
        .mockResolvedValueOnce({ ...mockSegment, description: 'New description' });
      prismaService.customerSegment.update.mockResolvedValue({
        ...mockSegment,
        description: 'New description',
      });

      const result = await service.update('segment-123', mockTenantId, {
        description: 'New description',
      });

      expect(result.description).toBe('New description');
    });

    it('should update segment rules and refresh membership for dynamic segment', async () => {
      const newRules = [
        { field: 'tags' as const, operator: 'array_contains' as const, value: ['premium'] },
      ];
      const updatedSegment = { ...mockSegment, rules: newRules };

      prismaService.customerSegment.findFirst
        .mockResolvedValueOnce(mockSegment) // First call: find existing
        .mockResolvedValueOnce(updatedSegment) // Second call: refresh membership
        .mockResolvedValueOnce(updatedSegment); // Third call: findOne after update
      prismaService.customerSegment.update.mockResolvedValue(updatedSegment);
      prismaService.customer.findMany.mockResolvedValue([mockCustomer]);
      prismaService.customerSegmentMembership.findMany.mockResolvedValue([]);

      const result = await service.update('segment-123', mockTenantId, { rules: newRules });

      expect(result.rules).toEqual(newRules);
      // Should have triggered membership refresh
      expect(prismaService.customer.findMany).toHaveBeenCalled();
    });

    it('should not refresh membership when updating static segment rules', async () => {
      const newRules = [{ field: 'vip' as const, operator: 'equals' as const, value: true }];

      prismaService.customerSegment.findFirst
        .mockResolvedValueOnce(mockStaticSegment)
        .mockResolvedValueOnce({ ...mockStaticSegment, rules: newRules });
      prismaService.customerSegment.update.mockResolvedValue({
        ...mockStaticSegment,
        rules: newRules,
      });

      await service.update('segment-static-123', mockTenantId, { rules: newRules });

      // Should not have called customer.findMany for membership refresh
      expect(prismaService.customer.findMany).not.toHaveBeenCalled();
    });

    it('should update active status', async () => {
      prismaService.customerSegment.findFirst
        .mockResolvedValueOnce(mockSegment)
        .mockResolvedValueOnce({ ...mockSegment, active: false });
      prismaService.customerSegment.update.mockResolvedValue({
        ...mockSegment,
        active: false,
      });

      const result = await service.update('segment-123', mockTenantId, { active: false });

      expect(result.active).toBe(false);
    });

    it('should throw NotFoundException when segment not found', async () => {
      prismaService.customerSegment.findFirst.mockResolvedValue(null);

      await expect(service.update('invalid-id', mockTenantId, { name: 'Test' })).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should update multiple fields at once', async () => {
      const updates = {
        name: 'New Name',
        description: 'New Description',
        active: false,
      };

      prismaService.customerSegment.findFirst
        .mockResolvedValueOnce(mockSegment)
        .mockResolvedValueOnce({ ...mockSegment, ...updates });
      prismaService.customerSegment.update.mockResolvedValue({ ...mockSegment, ...updates });

      const result = await service.update('segment-123', mockTenantId, updates);

      expect(result.name).toBe('New Name');
      expect(result.description).toBe('New Description');
      expect(result.active).toBe(false);
    });
  });

  describe('remove', () => {
    it('should delete segment and its memberships', async () => {
      prismaService.customerSegment.findFirst.mockResolvedValue(mockSegment);
      prismaService.customerSegmentMembership.deleteMany.mockResolvedValue({ count: 10 });
      prismaService.customerSegment.delete.mockResolvedValue(mockSegment);

      await expect(service.remove('segment-123', mockTenantId)).resolves.not.toThrow();

      expect(prismaService.customerSegmentMembership.deleteMany).toHaveBeenCalledWith({
        where: { segmentId: 'segment-123' },
      });
      expect(prismaService.customerSegment.delete).toHaveBeenCalledWith({
        where: { id: 'segment-123' },
      });
    });

    it('should throw NotFoundException when segment not found', async () => {
      prismaService.customerSegment.findFirst.mockResolvedValue(null);

      await expect(service.remove('invalid-id', mockTenantId)).rejects.toThrow(NotFoundException);
    });

    it('should delete memberships before deleting segment', async () => {
      prismaService.customerSegment.findFirst.mockResolvedValue(mockSegment);
      prismaService.customerSegmentMembership.deleteMany.mockResolvedValue({ count: 5 });
      prismaService.customerSegment.delete.mockResolvedValue(mockSegment);

      await service.remove('segment-123', mockTenantId);

      const deleteManyCalls =
        prismaService.customerSegmentMembership.deleteMany.mock.invocationCallOrder[0];
      const deleteCalls = prismaService.customerSegment.delete.mock.invocationCallOrder[0];

      expect(deleteManyCalls).toBeLessThan(deleteCalls);
    });
  });

  describe('getMembers', () => {
    it('should return paginated segment members', async () => {
      prismaService.customerSegment.findFirst.mockResolvedValue(mockSegment);
      prismaService.customerSegmentMembership.findMany.mockResolvedValue([mockMembership]);
      prismaService.customerSegmentMembership.count.mockResolvedValue(1);

      const result = await service.getMembers('segment-123', mockTenantId, 1, 20);

      expect(result.segmentId).toBe('segment-123');
      expect(result.segmentName).toBe('VIP Customers');
      expect(result.members).toHaveLength(1);
      expect(result.members[0].customerId).toBe('customer-123');
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
    });

    it('should include customer details in members response', async () => {
      prismaService.customerSegment.findFirst.mockResolvedValue(mockSegment);
      prismaService.customerSegmentMembership.findMany.mockResolvedValue([mockMembership]);
      prismaService.customerSegmentMembership.count.mockResolvedValue(1);

      const result = await service.getMembers('segment-123', mockTenantId);

      expect(result.members[0].customer).toBeDefined();
      expect(result.members[0].customer.name).toBe('John Doe');
      expect(result.members[0].customer.email).toBe('john@example.com');
      expect(result.members[0].customer.vip).toBe(true);
    });

    it('should throw NotFoundException when segment not found', async () => {
      prismaService.customerSegment.findFirst.mockResolvedValue(null);

      await expect(service.getMembers('invalid-id', mockTenantId)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should handle pagination correctly', async () => {
      prismaService.customerSegment.findFirst.mockResolvedValue(mockSegment);
      prismaService.customerSegmentMembership.findMany.mockResolvedValue([]);
      prismaService.customerSegmentMembership.count.mockResolvedValue(50);

      const result = await service.getMembers('segment-123', mockTenantId, 3, 10);

      expect(result.page).toBe(3);
      expect(result.limit).toBe(10);
      expect(prismaService.customerSegmentMembership.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 20,
          take: 10,
        }),
      );
    });

    it('should order members by addedAt descending', async () => {
      prismaService.customerSegment.findFirst.mockResolvedValue(mockSegment);
      prismaService.customerSegmentMembership.findMany.mockResolvedValue([]);
      prismaService.customerSegmentMembership.count.mockResolvedValue(0);

      await service.getMembers('segment-123', mockTenantId);

      expect(prismaService.customerSegmentMembership.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: { addedAt: 'desc' },
        }),
      );
    });

    it('should return empty members array when segment has no members', async () => {
      prismaService.customerSegment.findFirst.mockResolvedValue(mockSegment);
      prismaService.customerSegmentMembership.findMany.mockResolvedValue([]);
      prismaService.customerSegmentMembership.count.mockResolvedValue(0);

      const result = await service.getMembers('segment-123', mockTenantId);

      expect(result.members).toHaveLength(0);
      expect(result.total).toBe(0);
    });
  });

  describe('addCustomersToSegment', () => {
    it('should add customers to static segment', async () => {
      prismaService.customerSegment.findFirst.mockResolvedValue(mockStaticSegment);
      prismaService.customerSegmentMembership.findMany.mockResolvedValue([]);
      prismaService.customerSegmentMembership.createMany.mockResolvedValue({ count: 2 });
      prismaService.customerSegment.update.mockResolvedValue({
        ...mockStaticSegment,
        memberCount: 7,
      });

      const result = await service.addCustomersToSegment('segment-static-123', mockTenantId, [
        'customer-123',
        'customer-456',
      ]);

      expect(result.added).toBe(2);
      expect(result.skipped).toBe(0);
      expect(prismaService.customerSegmentMembership.createMany).toHaveBeenCalledWith({
        data: [
          { segmentId: 'segment-static-123', customerId: 'customer-123' },
          { segmentId: 'segment-static-123', customerId: 'customer-456' },
        ],
      });
    });

    it('should skip already existing members', async () => {
      prismaService.customerSegment.findFirst.mockResolvedValue(mockStaticSegment);
      prismaService.customerSegmentMembership.findMany.mockResolvedValue([
        { customerId: 'customer-123' },
      ]);
      prismaService.customerSegmentMembership.createMany.mockResolvedValue({ count: 1 });
      prismaService.customerSegment.update.mockResolvedValue({
        ...mockStaticSegment,
        memberCount: 6,
      });

      const result = await service.addCustomersToSegment('segment-static-123', mockTenantId, [
        'customer-123',
        'customer-456',
      ]);

      expect(result.added).toBe(1);
      expect(result.skipped).toBe(1);
      expect(prismaService.customerSegmentMembership.createMany).toHaveBeenCalledWith({
        data: [{ segmentId: 'segment-static-123', customerId: 'customer-456' }],
      });
    });

    it('should throw BadRequestException when adding to dynamic segment', async () => {
      prismaService.customerSegment.findFirst.mockResolvedValue(mockSegment);

      await expect(
        service.addCustomersToSegment('segment-123', mockTenantId, ['customer-123']),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException when segment not found', async () => {
      prismaService.customerSegment.findFirst.mockResolvedValue(null);

      await expect(
        service.addCustomersToSegment('invalid-id', mockTenantId, ['customer-123']),
      ).rejects.toThrow(NotFoundException);
    });

    it('should increment memberCount correctly', async () => {
      prismaService.customerSegment.findFirst.mockResolvedValue(mockStaticSegment);
      prismaService.customerSegmentMembership.findMany.mockResolvedValue([]);
      prismaService.customerSegmentMembership.createMany.mockResolvedValue({ count: 3 });
      prismaService.customerSegment.update.mockResolvedValue({
        ...mockStaticSegment,
        memberCount: 8,
      });

      await service.addCustomersToSegment('segment-static-123', mockTenantId, [
        'customer-1',
        'customer-2',
        'customer-3',
      ]);

      expect(prismaService.customerSegment.update).toHaveBeenCalledWith({
        where: { id: 'segment-static-123' },
        data: { memberCount: { increment: 3 } },
      });
    });

    it('should not update memberCount when all customers already exist', async () => {
      prismaService.customerSegment.findFirst.mockResolvedValue(mockStaticSegment);
      prismaService.customerSegmentMembership.findMany.mockResolvedValue([
        { customerId: 'customer-123' },
        { customerId: 'customer-456' },
      ]);

      const result = await service.addCustomersToSegment('segment-static-123', mockTenantId, [
        'customer-123',
        'customer-456',
      ]);

      expect(result.added).toBe(0);
      expect(result.skipped).toBe(2);
      expect(prismaService.customerSegmentMembership.createMany).not.toHaveBeenCalled();
      expect(prismaService.customerSegment.update).not.toHaveBeenCalled();
    });
  });

  describe('removeCustomersFromSegment', () => {
    it('should remove customers from static segment', async () => {
      prismaService.customerSegment.findFirst.mockResolvedValue(mockStaticSegment);
      prismaService.customerSegmentMembership.deleteMany.mockResolvedValue({ count: 2 });
      prismaService.customerSegment.update.mockResolvedValue({
        ...mockStaticSegment,
        memberCount: 3,
      });

      const result = await service.removeCustomersFromSegment('segment-static-123', mockTenantId, [
        'customer-123',
        'customer-456',
      ]);

      expect(result.removed).toBe(2);
      expect(prismaService.customerSegmentMembership.deleteMany).toHaveBeenCalledWith({
        where: {
          segmentId: 'segment-static-123',
          customerId: { in: ['customer-123', 'customer-456'] },
        },
      });
    });

    it('should throw BadRequestException when removing from dynamic segment', async () => {
      prismaService.customerSegment.findFirst.mockResolvedValue(mockSegment);

      await expect(
        service.removeCustomersFromSegment('segment-123', mockTenantId, ['customer-123']),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException when segment not found', async () => {
      prismaService.customerSegment.findFirst.mockResolvedValue(null);

      await expect(
        service.removeCustomersFromSegment('invalid-id', mockTenantId, ['customer-123']),
      ).rejects.toThrow(NotFoundException);
    });

    it('should decrement memberCount correctly', async () => {
      prismaService.customerSegment.findFirst.mockResolvedValue(mockStaticSegment);
      prismaService.customerSegmentMembership.deleteMany.mockResolvedValue({ count: 3 });
      prismaService.customerSegment.update.mockResolvedValue({
        ...mockStaticSegment,
        memberCount: 2,
      });

      await service.removeCustomersFromSegment('segment-static-123', mockTenantId, [
        'customer-1',
        'customer-2',
        'customer-3',
      ]);

      expect(prismaService.customerSegment.update).toHaveBeenCalledWith({
        where: { id: 'segment-static-123' },
        data: { memberCount: { decrement: 3 } },
      });
    });

    it('should not update memberCount when no customers removed', async () => {
      prismaService.customerSegment.findFirst.mockResolvedValue(mockStaticSegment);
      prismaService.customerSegmentMembership.deleteMany.mockResolvedValue({ count: 0 });

      const result = await service.removeCustomersFromSegment('segment-static-123', mockTenantId, [
        'nonexistent-customer',
      ]);

      expect(result.removed).toBe(0);
      expect(prismaService.customerSegment.update).not.toHaveBeenCalled();
    });
  });

  describe('refreshSegmentMembership', () => {
    it('should refresh membership for dynamic segment', async () => {
      prismaService.customerSegment.findFirst.mockResolvedValue(mockSegment);
      prismaService.customer.findMany.mockResolvedValue([mockCustomer, mockCustomer2]);
      prismaService.customerSegmentMembership.findMany.mockResolvedValue([
        { customerId: 'customer-123', id: 'membership-123' },
      ]);

      const result = await service.refreshSegmentMembership('segment-123', mockTenantId);

      expect(result.segmentId).toBe('segment-123');
      expect(result.previousCount).toBe(10);
      expect(result.newCount).toBe(2);
      expect(result.added).toBe(1); // customer-456 added
      expect(result.removed).toBe(0); // customer-123 kept
      expect(result.refreshedAt).toBeInstanceOf(Date);
    });

    it('should add new matching customers', async () => {
      prismaService.customerSegment.findFirst.mockResolvedValue(mockSegment);
      prismaService.customer.findMany.mockResolvedValue([mockCustomer, mockCustomer2]);
      prismaService.customerSegmentMembership.findMany.mockResolvedValue([]);

      const result = await service.refreshSegmentMembership('segment-123', mockTenantId);

      expect(result.added).toBe(2);
      expect(result.removed).toBe(0);
    });

    it('should remove non-matching customers', async () => {
      prismaService.customerSegment.findFirst.mockResolvedValue(mockSegment);
      prismaService.customer.findMany.mockResolvedValue([]); // No matching customers
      prismaService.customerSegmentMembership.findMany.mockResolvedValue([
        { customerId: 'customer-123', id: 'membership-123' },
        { customerId: 'customer-456', id: 'membership-456' },
      ]);

      const result = await service.refreshSegmentMembership('segment-123', mockTenantId);

      expect(result.added).toBe(0);
      expect(result.removed).toBe(2);
    });

    it('should throw BadRequestException for static segment', async () => {
      prismaService.customerSegment.findFirst.mockResolvedValue(mockStaticSegment);

      await expect(
        service.refreshSegmentMembership('segment-static-123', mockTenantId),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException when segment not found', async () => {
      prismaService.customerSegment.findFirst.mockResolvedValue(null);

      await expect(service.refreshSegmentMembership('invalid-id', mockTenantId)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should update segment memberCount and lastRefresh', async () => {
      prismaService.customerSegment.findFirst.mockResolvedValue(mockSegment);
      prismaService.customer.findMany.mockResolvedValue([mockCustomer]);
      prismaService.customerSegmentMembership.findMany.mockResolvedValue([]);

      await service.refreshSegmentMembership('segment-123', mockTenantId);

      expect(prismaService.customerSegment.update).toHaveBeenCalledWith({
        where: { id: 'segment-123' },
        data: {
          memberCount: 1,
          lastRefresh: expect.any(Date),
        },
      });
    });

    it('should use transaction for atomic updates', async () => {
      prismaService.customerSegment.findFirst.mockResolvedValue(mockSegment);
      prismaService.customer.findMany.mockResolvedValue([mockCustomer]);
      prismaService.customerSegmentMembership.findMany.mockResolvedValue([]);

      await service.refreshSegmentMembership('segment-123', mockTenantId);

      expect(prismaService.$transaction).toHaveBeenCalled();
    });

    it('should handle VIP rule correctly', async () => {
      const vipSegment = {
        ...mockSegment,
        rules: [{ field: 'vip', operator: 'equals', value: true }],
      };
      prismaService.customerSegment.findFirst.mockResolvedValue(vipSegment);
      prismaService.customer.findMany.mockResolvedValue([mockCustomer]);
      prismaService.customerSegmentMembership.findMany.mockResolvedValue([]);

      await service.refreshSegmentMembership('segment-123', mockTenantId);

      expect(prismaService.customer.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            AND: expect.arrayContaining([expect.objectContaining({ tenantId: mockTenantId })]),
          }),
        }),
      );
    });

    it('should handle tags rule correctly', async () => {
      const tagsSegment = {
        ...mockSegment,
        rules: [{ field: 'tags', operator: 'array_contains', value: ['premium'] }],
      };
      prismaService.customerSegment.findFirst.mockResolvedValue(tagsSegment);
      prismaService.customer.findMany.mockResolvedValue([mockCustomer]);
      prismaService.customerSegmentMembership.findMany.mockResolvedValue([]);

      await service.refreshSegmentMembership('segment-123', mockTenantId);

      expect(prismaService.customer.findMany).toHaveBeenCalled();
    });

    it('should handle date range rule correctly', async () => {
      const dateSegment = {
        ...mockSegment,
        rules: [
          {
            field: 'createdAt',
            operator: 'between',
            value: '2024-01-01',
            value2: '2024-12-31',
          },
        ],
      };
      prismaService.customerSegment.findFirst.mockResolvedValue(dateSegment);
      prismaService.customer.findMany.mockResolvedValue([mockCustomer]);
      prismaService.customerSegmentMembership.findMany.mockResolvedValue([]);

      await service.refreshSegmentMembership('segment-123', mockTenantId);

      expect(prismaService.customer.findMany).toHaveBeenCalled();
    });
  });

  describe('exportMembers', () => {
    const mockMembershipsWithCustomers = [
      {
        ...mockMembership,
        customer: {
          id: 'customer-123',
          name: 'John Doe',
          email: 'john@example.com',
          phone: '+1234567890',
          vip: true,
          tags: ['loyal', 'premium'],
          languagePreference: 'en',
          createdAt: new Date('2024-06-01T00:00:00Z'),
        },
      },
      {
        id: 'membership-456',
        segmentId: 'segment-123',
        customerId: 'customer-456',
        addedAt: new Date('2025-01-11T00:00:00Z'),
        customer: {
          id: 'customer-456',
          name: 'Jane Smith',
          email: 'jane@example.com',
          phone: '+1987654321',
          vip: false,
          tags: ['new'],
          languagePreference: 'de',
          createdAt: new Date('2024-12-01T00:00:00Z'),
        },
      },
    ];

    it('should export members as CSV', async () => {
      prismaService.customerSegment.findFirst.mockResolvedValue(mockSegment);
      prismaService.customerSegmentMembership.findMany.mockResolvedValue(
        mockMembershipsWithCustomers,
      );

      const result = await service.exportMembers('segment-123', mockTenantId, 'csv');

      expect(result.segmentId).toBe('segment-123');
      expect(result.segmentName).toBe('VIP Customers');
      expect(result.memberCount).toBe(2);
      expect(result.format).toBe('csv');
      expect(result.content).toContain('id,name,email,phone,vip,tags,language,createdAt');
      expect(result.content).toContain('customer-123');
      expect(result.content).toContain('John Doe');
      expect(result.content).toContain('john@example.com');
    });

    it('should export members as JSON', async () => {
      prismaService.customerSegment.findFirst.mockResolvedValue(mockSegment);
      prismaService.customerSegmentMembership.findMany.mockResolvedValue(
        mockMembershipsWithCustomers,
      );

      const result = await service.exportMembers('segment-123', mockTenantId, 'json');

      expect(result.format).toBe('json');
      expect(result.content).toBeDefined();

      const parsed = JSON.parse(result.content!);
      expect(parsed.segmentId).toBe('segment-123');
      expect(parsed.segmentName).toBe('VIP Customers');
      expect(parsed.memberCount).toBe(2);
      expect(parsed.members).toHaveLength(2);
      expect(parsed.members[0].name).toBe('John Doe');
    });

    it('should default to CSV format', async () => {
      prismaService.customerSegment.findFirst.mockResolvedValue(mockSegment);
      prismaService.customerSegmentMembership.findMany.mockResolvedValue(
        mockMembershipsWithCustomers,
      );

      const result = await service.exportMembers('segment-123', mockTenantId);

      expect(result.format).toBe('csv');
    });

    it('should throw NotFoundException when segment not found', async () => {
      prismaService.customerSegment.findFirst.mockResolvedValue(null);

      await expect(service.exportMembers('invalid-id', mockTenantId, 'csv')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should handle empty segment export', async () => {
      prismaService.customerSegment.findFirst.mockResolvedValue(mockSegment);
      prismaService.customerSegmentMembership.findMany.mockResolvedValue([]);

      const result = await service.exportMembers('segment-123', mockTenantId, 'csv');

      expect(result.memberCount).toBe(0);
      expect(result.content).toContain('id,name,email,phone,vip,tags,language,createdAt');
      // Should only have header line
      expect(result.content!.split('\n').length).toBe(1);
    });

    it('should properly escape CSV special characters', async () => {
      const memberWithSpecialChars = [
        {
          id: 'membership-special',
          segmentId: 'segment-123',
          customerId: 'customer-special',
          addedAt: new Date(),
          customer: {
            id: 'customer-special',
            name: 'John "The Great" Doe',
            email: 'john,special@example.com',
            phone: '+1234567890',
            vip: false,
            tags: ['tag,with,commas'],
            languagePreference: 'en',
            createdAt: new Date(),
          },
        },
      ];

      prismaService.customerSegment.findFirst.mockResolvedValue(mockSegment);
      prismaService.customerSegmentMembership.findMany.mockResolvedValue(memberWithSpecialChars);

      const result = await service.exportMembers('segment-123', mockTenantId, 'csv');

      // Names and emails with special characters should be properly escaped
      expect(result.content).toContain('"John ""The Great"" Doe"');
      expect(result.content).toContain('"john,special@example.com"');
    });

    it('should include exportedAt timestamp in JSON export', async () => {
      prismaService.customerSegment.findFirst.mockResolvedValue(mockSegment);
      prismaService.customerSegmentMembership.findMany.mockResolvedValue(
        mockMembershipsWithCustomers,
      );

      const result = await service.exportMembers('segment-123', mockTenantId, 'json');

      const parsed = JSON.parse(result.content!);
      expect(parsed.exportedAt).toBeDefined();
      expect(new Date(parsed.exportedAt)).toBeInstanceOf(Date);
    });

    it('should handle customers with null fields', async () => {
      const memberWithNulls = [
        {
          id: 'membership-null',
          segmentId: 'segment-123',
          customerId: 'customer-null',
          addedAt: new Date(),
          customer: {
            id: 'customer-null',
            name: null,
            email: null,
            phone: null,
            vip: false,
            tags: [],
            languagePreference: 'en',
            createdAt: new Date(),
          },
        },
      ];

      prismaService.customerSegment.findFirst.mockResolvedValue(mockSegment);
      prismaService.customerSegmentMembership.findMany.mockResolvedValue(memberWithNulls);

      const result = await service.exportMembers('segment-123', mockTenantId, 'csv');

      expect(result.content).toBeDefined();
      expect(result.memberCount).toBe(1);
    });

    it('should join tags with semicolon in CSV export', async () => {
      prismaService.customerSegment.findFirst.mockResolvedValue(mockSegment);
      prismaService.customerSegmentMembership.findMany.mockResolvedValue(
        mockMembershipsWithCustomers,
      );

      const result = await service.exportMembers('segment-123', mockTenantId, 'csv');

      expect(result.content).toContain('loyal;premium');
    });
  });

  describe('rule building', () => {
    it('should build condition for equals operator on string field', async () => {
      const segment = {
        ...mockSegment,
        rules: [{ field: 'email', operator: 'equals', value: 'test@example.com' }],
      };
      prismaService.customerSegment.findFirst.mockResolvedValue(segment);
      prismaService.customer.findMany.mockResolvedValue([]);
      prismaService.customerSegmentMembership.findMany.mockResolvedValue([]);

      await service.refreshSegmentMembership('segment-123', mockTenantId);

      expect(prismaService.customer.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            AND: expect.arrayContaining([{ email: 'test@example.com' }]),
          }),
        }),
      );
    });

    it('should build condition for contains operator', async () => {
      const segment = {
        ...mockSegment,
        rules: [{ field: 'name', operator: 'contains', value: 'john' }],
      };
      prismaService.customerSegment.findFirst.mockResolvedValue(segment);
      prismaService.customer.findMany.mockResolvedValue([]);
      prismaService.customerSegmentMembership.findMany.mockResolvedValue([]);

      await service.refreshSegmentMembership('segment-123', mockTenantId);

      expect(prismaService.customer.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            AND: expect.arrayContaining([{ name: { contains: 'john', mode: 'insensitive' } }]),
          }),
        }),
      );
    });

    it('should build condition for is_null operator', async () => {
      const segment = {
        ...mockSegment,
        rules: [{ field: 'phone', operator: 'is_null' }],
      };
      prismaService.customerSegment.findFirst.mockResolvedValue(segment);
      prismaService.customer.findMany.mockResolvedValue([]);
      prismaService.customerSegmentMembership.findMany.mockResolvedValue([]);

      await service.refreshSegmentMembership('segment-123', mockTenantId);

      expect(prismaService.customer.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            AND: expect.arrayContaining([{ phone: null }]),
          }),
        }),
      );
    });

    it('should build condition for greater_than operator on date', async () => {
      const segment = {
        ...mockSegment,
        rules: [{ field: 'createdAt', operator: 'greater_than', value: '2024-01-01' }],
      };
      prismaService.customerSegment.findFirst.mockResolvedValue(segment);
      prismaService.customer.findMany.mockResolvedValue([]);
      prismaService.customerSegmentMembership.findMany.mockResolvedValue([]);

      await service.refreshSegmentMembership('segment-123', mockTenantId);

      expect(prismaService.customer.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            AND: expect.arrayContaining([{ createdAt: { gt: expect.any(Date) } }]),
          }),
        }),
      );
    });

    it('should build condition for array_contains operator', async () => {
      const segment = {
        ...mockSegment,
        rules: [{ field: 'tags', operator: 'array_contains', value: ['vip', 'premium'] }],
      };
      prismaService.customerSegment.findFirst.mockResolvedValue(segment);
      prismaService.customer.findMany.mockResolvedValue([]);
      prismaService.customerSegmentMembership.findMany.mockResolvedValue([]);

      await service.refreshSegmentMembership('segment-123', mockTenantId);

      expect(prismaService.customer.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            AND: expect.arrayContaining([{ tags: { hasSome: ['vip', 'premium'] } }]),
          }),
        }),
      );
    });

    it('should combine multiple rules with AND', async () => {
      const segment = {
        ...mockSegment,
        rules: [
          { field: 'vip', operator: 'equals', value: true },
          { field: 'tags', operator: 'array_contains', value: ['premium'] },
        ],
      };
      prismaService.customerSegment.findFirst.mockResolvedValue(segment);
      prismaService.customer.findMany.mockResolvedValue([]);
      prismaService.customerSegmentMembership.findMany.mockResolvedValue([]);

      await service.refreshSegmentMembership('segment-123', mockTenantId);

      expect(prismaService.customer.findMany).toHaveBeenCalledWith({
        where: {
          AND: expect.arrayContaining([
            { tenantId: mockTenantId, deletedAt: null },
            { vip: true },
            { tags: { hasSome: ['premium'] } },
          ]),
        },
        select: { id: true },
      });
    });

    it('should filter out deleted customers', async () => {
      const segment = {
        ...mockSegment,
        rules: [{ field: 'vip', operator: 'equals', value: true }],
      };
      prismaService.customerSegment.findFirst.mockResolvedValue(segment);
      prismaService.customer.findMany.mockResolvedValue([]);
      prismaService.customerSegmentMembership.findMany.mockResolvedValue([]);

      await service.refreshSegmentMembership('segment-123', mockTenantId);

      expect(prismaService.customer.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            AND: expect.arrayContaining([expect.objectContaining({ deletedAt: null })]),
          }),
        }),
      );
    });
  });

  describe('edge cases', () => {
    it('should handle segment with empty rules array', async () => {
      const emptyRulesSegment = { ...mockSegment, rules: [] };
      prismaService.customerSegment.findFirst.mockResolvedValue(emptyRulesSegment);
      prismaService.customer.findMany.mockResolvedValue([mockCustomer, mockCustomer2]);
      prismaService.customerSegmentMembership.findMany.mockResolvedValue([]);

      const result = await service.refreshSegmentMembership('segment-123', mockTenantId);

      // Should match all non-deleted customers in tenant
      expect(result.newCount).toBe(2);
    });

    it('should handle refreshing segment with no changes', async () => {
      prismaService.customerSegment.findFirst.mockResolvedValue(mockSegment);
      prismaService.customer.findMany.mockResolvedValue([{ id: 'customer-123' }]);
      prismaService.customerSegmentMembership.findMany.mockResolvedValue([
        { customerId: 'customer-123', id: 'membership-123' },
      ]);

      const result = await service.refreshSegmentMembership('segment-123', mockTenantId);

      expect(result.added).toBe(0);
      expect(result.removed).toBe(0);
      expect(result.newCount).toBe(1);
    });

    it('should handle concurrent membership updates gracefully', async () => {
      prismaService.customerSegment.findFirst.mockResolvedValue(mockSegment);
      prismaService.customer.findMany.mockResolvedValue([mockCustomer]);
      prismaService.customerSegmentMembership.findMany.mockResolvedValue([]);

      // Simulate transaction behavior
      await service.refreshSegmentMembership('segment-123', mockTenantId);

      expect(prismaService.$transaction).toHaveBeenCalled();
    });
  });
});
