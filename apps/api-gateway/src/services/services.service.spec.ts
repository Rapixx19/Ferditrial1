import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ServicesService } from './services.service.js';
import { PrismaService } from '../database/prisma.service.js';
import {
  MockedPrismaService,
  createMockPrismaService,
} from '../common/testing/mock-prisma.types.js';

// Mock service data matching the actual schema
const mockService = {
  id: 'service-123',
  tenantId: 'tenant-123',
  name: 'Haircut',
  description: 'Professional haircut service',
  durationMinutes: 60,
  price: new Prisma.Decimal(50),
  category: 'Hair',
  requiresStaff: false,
  bufferBeforeMinutes: 0,
  bufferAfterMinutes: 0,
  active: true,
  metadata: {},
  deletedAt: null,
  deletedBy: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe('ServicesService', () => {
  let service: ServicesService;
  let prismaService: MockedPrismaService;

  beforeEach(async () => {
    prismaService = createMockPrismaService();

    const module: TestingModule = await Test.createTestingModule({
      providers: [ServicesService, { provide: PrismaService, useValue: prismaService }],
    }).compile();

    service = module.get<ServicesService>(ServicesService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    const createDto = {
      name: 'Coloring',
      durationMinutes: 120,
      price: 150,
    };

    it('should create a service successfully', async () => {
      prismaService.service.findFirst.mockResolvedValue(null);
      prismaService.service.create.mockResolvedValue({
        ...mockService,
        name: createDto.name,
        durationMinutes: createDto.durationMinutes,
        price: new Prisma.Decimal(createDto.price),
      });

      const result = await service.create('tenant-123', createDto);

      expect(result).toBeDefined();
      expect(result.name).toBe('Coloring');
      expect(prismaService.service.create).toHaveBeenCalled();
    });

    it('should throw ConflictException when service name already exists', async () => {
      prismaService.service.findFirst.mockResolvedValue(mockService);

      await expect(service.create('tenant-123', { ...createDto, name: 'Haircut' })).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('findOne', () => {
    it('should return a service by id', async () => {
      prismaService.service.findFirst.mockResolvedValue(mockService);

      const result = await service.findOne('service-123', 'tenant-123');

      expect(result).toBeDefined();
      expect(result.id).toBe('service-123');
    });

    it('should throw NotFoundException when service not found', async () => {
      prismaService.service.findFirst.mockResolvedValue(null);

      await expect(service.findOne('invalid-id', 'tenant-123')).rejects.toThrow(NotFoundException);
    });
  });

  describe('findAll', () => {
    it('should return paginated services', async () => {
      const services = [mockService];
      prismaService.service.findMany.mockResolvedValue(services);
      prismaService.service.count.mockResolvedValue(1);

      const result = await service.findAll('tenant-123', 1, 20);

      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
    });

    it('should filter by category', async () => {
      prismaService.service.findMany.mockResolvedValue([mockService]);
      prismaService.service.count.mockResolvedValue(1);

      await service.findAll('tenant-123', 1, 20, 'Hair');

      expect(prismaService.service.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            category: 'Hair',
          }),
        }),
      );
    });

    it('should filter by active status', async () => {
      prismaService.service.findMany.mockResolvedValue([mockService]);
      prismaService.service.count.mockResolvedValue(1);

      await service.findAll('tenant-123', 1, 20, undefined, true);

      expect(prismaService.service.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            active: true,
          }),
        }),
      );
    });
  });

  describe('update', () => {
    it('should update a service', async () => {
      prismaService.service.findFirst.mockResolvedValue(mockService);
      prismaService.service.update.mockResolvedValue({
        ...mockService,
        price: new Prisma.Decimal(75),
      });

      const result = await service.update('service-123', 'tenant-123', {
        price: 75,
      });

      expect(result.price).toBe(75);
    });

    it('should throw NotFoundException when service not found', async () => {
      prismaService.service.findFirst.mockResolvedValue(null);

      await expect(service.update('invalid-id', 'tenant-123', { price: 75 })).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw ConflictException when updating to existing name', async () => {
      prismaService.service.findFirst
        .mockResolvedValueOnce(mockService) // First call: find existing
        .mockResolvedValueOnce({ ...mockService, id: 'other-service' }); // Second call: check duplicate

      await expect(
        service.update('service-123', 'tenant-123', { name: 'Existing Service' }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('remove', () => {
    it('should soft delete a service', async () => {
      prismaService.service.findFirst.mockResolvedValue(mockService);
      prismaService.service.update.mockResolvedValue({
        ...mockService,
        deletedAt: new Date(),
      });

      await expect(service.remove('service-123', 'tenant-123')).resolves.not.toThrow();

      expect(prismaService.service.update).toHaveBeenCalledWith({
        where: { id: 'service-123' },
        data: expect.objectContaining({
          deletedAt: expect.any(Date),
        }),
      });
    });

    it('should throw NotFoundException when service not found', async () => {
      prismaService.service.findFirst.mockResolvedValue(null);

      await expect(service.remove('invalid-id', 'tenant-123')).rejects.toThrow(NotFoundException);
    });
  });

  describe('findByCategory', () => {
    it('should return services in category', async () => {
      prismaService.service.findMany.mockResolvedValue([mockService]);

      const result = await service.findByCategory('tenant-123', 'Hair');

      expect(result).toHaveLength(1);
      expect(result[0].category).toBe('Hair');
    });
  });

  describe('restore', () => {
    it('should restore a soft-deleted service', async () => {
      const deletedService = { ...mockService, deletedAt: new Date(), deletedBy: 'user-123' };
      prismaService.service.findFirst.mockResolvedValue(deletedService);
      prismaService.service.update.mockResolvedValue({
        ...mockService,
        deletedAt: null,
        deletedBy: null,
      });

      const result = await service.restore('service-123', 'tenant-123');

      expect(result).toBeDefined();
      expect(result.id).toBe('service-123');
      expect(prismaService.service.update).toHaveBeenCalledWith({
        where: { id: 'service-123' },
        data: {
          deletedAt: null,
          deletedBy: null,
        },
      });
    });

    it('should throw NotFoundException when deleted service not found', async () => {
      prismaService.service.findFirst.mockResolvedValue(null);

      await expect(service.restore('invalid-id', 'tenant-123')).rejects.toThrow(NotFoundException);
    });
  });

  describe('findAllIncludingDeleted', () => {
    it('should return services including soft-deleted ones', async () => {
      const deletedService = { ...mockService, deletedAt: new Date() };
      prismaService.service.findMany.mockResolvedValue([mockService, deletedService]);
      prismaService.service.count.mockResolvedValue(2);

      const result = await service.findAllIncludingDeleted('tenant-123', 1, 20);

      expect(result.data).toHaveLength(2);
      expect(result.total).toBe(2);
    });
  });

  describe('createBulk', () => {
    it('should create multiple services', async () => {
      const dtos = [
        { name: 'Service 1', durationMinutes: 30 },
        { name: 'Service 2', durationMinutes: 45 },
      ];

      prismaService.service.findFirst.mockResolvedValue(null);
      prismaService.service.create
        .mockResolvedValueOnce({ ...mockService, name: 'Service 1', durationMinutes: 30 })
        .mockResolvedValueOnce({
          ...mockService,
          id: 'service-456',
          name: 'Service 2',
          durationMinutes: 45,
        });

      const result = await service.createBulk('tenant-123', dtos);

      expect(result).toHaveLength(2);
      expect(result[0].name).toBe('Service 1');
      expect(result[1].name).toBe('Service 2');
    });
  });

  describe('removeBulk', () => {
    it('should soft delete multiple services', async () => {
      prismaService.service.updateMany.mockResolvedValue({ count: 2 });

      await service.removeBulk(['service-123', 'service-456'], 'tenant-123', 'user-123');

      expect(prismaService.service.updateMany).toHaveBeenCalledWith({
        where: {
          id: { in: ['service-123', 'service-456'] },
          tenantId: 'tenant-123',
          deletedAt: null,
        },
        data: expect.objectContaining({
          deletedAt: expect.any(Date),
          deletedBy: 'user-123',
        }),
      });
    });
  });
});
