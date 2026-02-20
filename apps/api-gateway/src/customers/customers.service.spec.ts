import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ConflictException } from '@nestjs/common';
import { CustomersService } from './customers.service.js';
import { PrismaService } from '../database/prisma.service.js';
import { WebhooksOutboundService } from '../webhooks-outbound/webhooks-outbound.service.js';
import {
  MockedPrismaService,
  createMockPrismaService,
} from '../common/testing/mock-prisma.types.js';

const mockCustomer = {
  id: 'customer-123',
  tenantId: 'tenant-123',
  name: 'John Doe',
  email: 'john@example.com',
  phone: '+1234567890',
  languagePreference: 'en',
  preferences: {},
  tags: ['vip'],
  vip: true,
  blacklisted: false,
  deletedAt: null,
  deletedBy: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockTenant = {
  id: 'tenant-123',
  name: 'Test Tenant',
  subdomain: 'test',
};

describe('CustomersService', () => {
  let service: CustomersService;
  let prismaService: MockedPrismaService;

  beforeEach(async () => {
    prismaService = createMockPrismaService();

    const mockWebhooksOutboundService = {
      onCustomerCreated: jest.fn().mockResolvedValue(undefined),
      onCustomerUpdated: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CustomersService,
        { provide: PrismaService, useValue: prismaService },
        { provide: WebhooksOutboundService, useValue: mockWebhooksOutboundService },
      ],
    }).compile();

    service = module.get<CustomersService>(CustomersService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    const createDto = {
      tenantId: 'tenant-123',
      name: 'Jane Smith',
      email: 'jane@example.com',
      phone: '+1987654321',
    };

    it('should create a customer successfully', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);
      prismaService.customer.findUnique.mockResolvedValue(null); // No duplicate phone
      prismaService.customer.create.mockResolvedValue({ ...mockCustomer, ...createDto });

      const result = await service.create(createDto);

      expect(result).toBeDefined();
      expect(result.name).toBe('Jane Smith');
      expect(prismaService.customer.create).toHaveBeenCalled();
    });

    it('should throw NotFoundException when tenant does not exist', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(null);

      await expect(service.create(createDto)).rejects.toThrow(NotFoundException);
    });

    it('should throw ConflictException when phone already exists for tenant', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);
      prismaService.customer.findUnique.mockResolvedValue(mockCustomer);

      await expect(service.create({ ...createDto, phone: '+1234567890' })).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('findOne', () => {
    it('should return a customer by id', async () => {
      prismaService.customer.findFirst.mockResolvedValue(mockCustomer);

      const result = await service.findOne('customer-123', 'tenant-123');

      expect(result).toBeDefined();
      expect(result.id).toBe('customer-123');
    });

    it('should throw NotFoundException when customer not found', async () => {
      prismaService.customer.findFirst.mockResolvedValue(null);

      await expect(service.findOne('invalid-id', 'tenant-123')).rejects.toThrow(NotFoundException);
    });

    it('should not return soft-deleted customers by default', async () => {
      prismaService.customer.findFirst.mockResolvedValue(null);

      await expect(service.findOne('deleted-customer', 'tenant-123')).rejects.toThrow(
        NotFoundException,
      );

      expect(prismaService.customer.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            deletedAt: null,
          }),
        }),
      );
    });
  });

  describe('findAllByTenant', () => {
    it('should return paginated customers', async () => {
      const customers = [mockCustomer];
      prismaService.customer.findMany.mockResolvedValue(customers);
      prismaService.customer.count.mockResolvedValue(1);

      const result = await service.findAllByTenant('tenant-123', 1, 20);

      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
    });

    it('should filter by search term', async () => {
      prismaService.customer.findMany.mockResolvedValue([mockCustomer]);
      prismaService.customer.count.mockResolvedValue(1);

      await service.findAllByTenant('tenant-123', 1, 20, 'john');

      expect(prismaService.customer.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: expect.arrayContaining([
              expect.objectContaining({ name: expect.any(Object) }),
              expect.objectContaining({ email: expect.any(Object) }),
              expect.objectContaining({ phone: expect.any(Object) }),
            ]),
          }),
        }),
      );
    });

    it('should filter by vipOnly', async () => {
      prismaService.customer.findMany.mockResolvedValue([mockCustomer]);
      prismaService.customer.count.mockResolvedValue(1);

      await service.findAllByTenant('tenant-123', 1, 20, undefined, true);

      expect(prismaService.customer.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            vip: true,
          }),
        }),
      );
    });
  });

  describe('update', () => {
    it('should update a customer', async () => {
      prismaService.customer.findFirst.mockResolvedValue(mockCustomer);
      prismaService.customer.update.mockResolvedValue({
        ...mockCustomer,
        name: 'Updated Name',
      });

      const result = await service.update('customer-123', 'tenant-123', {
        name: 'Updated Name',
      });

      expect(result.name).toBe('Updated Name');
    });

    it('should throw NotFoundException when customer not found', async () => {
      prismaService.customer.findFirst.mockResolvedValue(null);

      await expect(service.update('invalid-id', 'tenant-123', { name: 'Test' })).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw ConflictException when updating to existing phone', async () => {
      prismaService.customer.findFirst.mockResolvedValue(mockCustomer);
      prismaService.customer.findUnique.mockResolvedValue({
        ...mockCustomer,
        id: 'other-customer',
      });

      await expect(
        service.update('customer-123', 'tenant-123', { phone: '+9999999999' }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('remove', () => {
    it('should soft delete a customer', async () => {
      prismaService.customer.findFirst.mockResolvedValue(mockCustomer);
      prismaService.customer.update.mockResolvedValue({
        ...mockCustomer,
        deletedAt: new Date(),
      });

      await expect(service.remove('customer-123', 'tenant-123')).resolves.not.toThrow();

      expect(prismaService.customer.update).toHaveBeenCalledWith({
        where: { id: 'customer-123' },
        data: expect.objectContaining({
          deletedAt: expect.any(Date),
        }),
      });
    });

    it('should throw NotFoundException when customer not found', async () => {
      prismaService.customer.findFirst.mockResolvedValue(null);

      await expect(service.remove('invalid-id', 'tenant-123')).rejects.toThrow(NotFoundException);
    });
  });

  describe('restore', () => {
    it('should restore a soft-deleted customer', async () => {
      const deletedCustomer = { ...mockCustomer, deletedAt: new Date() };
      prismaService.customer.findFirst.mockResolvedValue(deletedCustomer);
      prismaService.customer.update.mockResolvedValue({ ...mockCustomer, deletedAt: null });

      const result = await service.restore('customer-123', 'tenant-123');

      expect(prismaService.customer.update).toHaveBeenCalledWith({
        where: { id: 'customer-123' },
        data: { deletedAt: null, deletedBy: null },
      });
      expect(result).toBeDefined();
    });
  });

  describe('findByPhone', () => {
    it('should return customer by phone', async () => {
      prismaService.customer.findUnique.mockResolvedValue(mockCustomer);

      const result = await service.findByPhone('tenant-123', '+1234567890');

      expect(result).toBeDefined();
      expect(result.phone).toBe('+1234567890');
    });

    it('should throw NotFoundException when customer not found', async () => {
      prismaService.customer.findUnique.mockResolvedValue(null);

      await expect(service.findByPhone('tenant-123', '+0000000000')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('findOrCreateByPhone', () => {
    it('should return existing customer if found', async () => {
      prismaService.customer.upsert.mockResolvedValue(mockCustomer);

      const result = await service.findOrCreateByPhone('tenant-123', '+1234567890');

      expect(result).toBeDefined();
      expect(result.phone).toBe('+1234567890');
      expect(prismaService.customer.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenantId_phone: { tenantId: 'tenant-123', phone: '+1234567890' } },
        }),
      );
    });

    it('should create customer if not found', async () => {
      prismaService.customer.upsert.mockResolvedValue({
        ...mockCustomer,
        phone: '+9999999999',
        name: 'New Customer',
      });

      const result = await service.findOrCreateByPhone('tenant-123', '+9999999999', 'New Customer');

      expect(result).toBeDefined();
      expect(prismaService.customer.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenantId_phone: { tenantId: 'tenant-123', phone: '+9999999999' } },
          create: expect.objectContaining({
            tenantId: 'tenant-123',
            phone: '+9999999999',
            name: 'New Customer',
          }),
        }),
      );
    });
  });

  describe('addTag', () => {
    it('should add a tag to customer', async () => {
      prismaService.customer.findFirst.mockResolvedValue(mockCustomer);
      prismaService.customer.update.mockResolvedValue({
        ...mockCustomer,
        tags: ['vip', 'new-tag'],
      });

      const result = await service.addTag('customer-123', 'tenant-123', 'new-tag');

      expect(result.tags).toContain('new-tag');
    });

    it('should not duplicate existing tag', async () => {
      prismaService.customer.findFirst.mockResolvedValue(mockCustomer);
      prismaService.customer.update.mockResolvedValue(mockCustomer);

      const result = await service.addTag('customer-123', 'tenant-123', 'vip');

      expect(result.tags.filter((t: string) => t === 'vip')).toHaveLength(1);
    });

    it('should throw NotFoundException when customer not found', async () => {
      prismaService.customer.findFirst.mockResolvedValue(null);

      await expect(service.addTag('invalid-id', 'tenant-123', 'tag')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('removeTag', () => {
    it('should remove a tag from customer', async () => {
      prismaService.customer.findFirst.mockResolvedValue(mockCustomer);
      prismaService.customer.update.mockResolvedValue({
        ...mockCustomer,
        tags: [],
      });

      const result = await service.removeTag('customer-123', 'tenant-123', 'vip');

      expect(result.tags).not.toContain('vip');
    });

    it('should throw NotFoundException when customer not found', async () => {
      prismaService.customer.findFirst.mockResolvedValue(null);

      await expect(service.removeTag('invalid-id', 'tenant-123', 'tag')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('blacklist', () => {
    it('should blacklist a customer', async () => {
      prismaService.customer.findFirst.mockResolvedValue(mockCustomer);
      prismaService.customer.update.mockResolvedValue({
        ...mockCustomer,
        blacklisted: true,
      });

      await expect(service.blacklist('customer-123', 'tenant-123')).resolves.not.toThrow();

      expect(prismaService.customer.update).toHaveBeenCalledWith({
        where: { id: 'customer-123' },
        data: { blacklisted: true },
      });
    });

    it('should throw NotFoundException when customer not found', async () => {
      prismaService.customer.findFirst.mockResolvedValue(null);

      await expect(service.blacklist('invalid-id', 'tenant-123')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('bulkCreate', () => {
    it('should create multiple customers', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);
      prismaService.customer.findMany.mockResolvedValue([]); // No existing customers with these phones
      prismaService.customer.create.mockResolvedValue(mockCustomer);
      prismaService.$transaction.mockImplementation(async (callback: (tx: unknown) => Promise<unknown>) => {
        // Mock transaction client
        const txClient = {
          customer: {
            create: jest.fn().mockResolvedValue(mockCustomer),
          },
        };
        return callback(txClient);
      });

      const result = await service.bulkCreate('tenant-123', {
        customers: [
          { phone: '+1111111111', name: 'Customer 1' },
          { phone: '+2222222222', name: 'Customer 2' },
        ],
      });

      expect(result.success).toBe(2);
      expect(result.failed).toBe(0);
    });

    it('should throw NotFoundException when tenant not found', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(null);

      await expect(
        service.bulkCreate('tenant-123', {
          customers: [{ phone: '+1111111111', name: 'Customer 1' }],
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('bulkDelete', () => {
    it('should soft delete multiple customers', async () => {
      // Service uses findMany to batch check all customers
      prismaService.customer.findMany.mockResolvedValue([
        { id: 'customer-1' },
        { id: 'customer-2' },
      ]);
      prismaService.$transaction.mockImplementation(async (callback: (tx: unknown) => Promise<unknown>) => {
        const txClient = {
          customer: { update: jest.fn().mockResolvedValue({ ...mockCustomer, deletedAt: new Date() }) },
        };
        return callback(txClient);
      });

      const result = await service.bulkDelete('tenant-123', {
        ids: ['customer-1', 'customer-2'],
      });

      expect(result.success).toBe(2);
      expect(result.failed).toBe(0);
    });

    it('should track failures for non-existent customers', async () => {
      // Return empty array - no customers found
      prismaService.customer.findMany.mockResolvedValue([]);

      const result = await service.bulkDelete('tenant-123', {
        ids: ['invalid-id'],
      });

      expect(result.failed).toBe(1);
      expect(result.errors).toHaveLength(1);
    });
  });

  describe('exportCustomers', () => {
    it('should export customers as JSON', async () => {
      prismaService.customer.findMany.mockResolvedValue([mockCustomer]);

      const result = await service.exportCustomers('tenant-123', 'json');

      expect(result).toBeDefined();
      const parsed = JSON.parse(result);
      expect(Array.isArray(parsed)).toBe(true);
      expect(parsed).toHaveLength(1);
    });

    it('should export customers as CSV', async () => {
      prismaService.customer.findMany.mockResolvedValue([mockCustomer]);

      const result = await service.exportCustomers('tenant-123', 'csv');

      expect(result).toBeDefined();
      expect(result).toContain('id,name,email,phone');
      expect(result).toContain(mockCustomer.id);
    });

    it('should exclude blacklisted customers by default', async () => {
      prismaService.customer.findMany.mockResolvedValue([mockCustomer]);

      await service.exportCustomers('tenant-123', 'json');

      expect(prismaService.customer.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            blacklisted: false,
          }),
        }),
      );
    });

    it('should include blacklisted customers when requested', async () => {
      prismaService.customer.findMany.mockResolvedValue([mockCustomer]);

      await service.exportCustomers('tenant-123', 'json', true);

      expect(prismaService.customer.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.not.objectContaining({
            blacklisted: false,
          }),
        }),
      );
    });
  });
});
