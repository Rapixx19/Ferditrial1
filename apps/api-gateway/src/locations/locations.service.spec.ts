import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ConflictException } from '@nestjs/common';
import { LocationsService } from './locations.service.js';
import { PrismaService } from '../database/prisma.service.js';
import {
  MockedPrismaService,
  createMockPrismaService,
} from '../common/testing/mock-prisma.types.js';

const mockLocation = {
  id: 'location-123',
  tenantId: 'tenant-123',
  name: 'Main Office',
  address: '123 Main St, New York, NY 10001',
  phoneNumber: '+1234567890',
  timezone: 'America/New_York',
  settings: {},
  active: true,
  deletedAt: null,
  deletedBy: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe('LocationsService', () => {
  let service: LocationsService;
  let prismaService: MockedPrismaService;

  beforeEach(async () => {
    prismaService = createMockPrismaService();

    const module: TestingModule = await Test.createTestingModule({
      providers: [LocationsService, { provide: PrismaService, useValue: prismaService }],
    }).compile();

    service = module.get<LocationsService>(LocationsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    const createDto = {
      name: 'Branch Office',
      address: '456 Oak Ave, Los Angeles, CA 90001',
      phoneNumber: '+1987654321',
      timezone: 'America/Los_Angeles',
    };

    it('should create a location successfully', async () => {
      prismaService.location.findFirst.mockResolvedValue(null); // No duplicate phone in tenant
      prismaService.location.create.mockResolvedValue({
        ...mockLocation,
        ...createDto,
        id: 'new-location-123',
      });

      const result = await service.create('tenant-123', createDto);

      expect(result).toBeDefined();
      expect(result.name).toBe('Branch Office');
      expect(prismaService.location.create).toHaveBeenCalledWith({
        data: {
          tenantId: 'tenant-123',
          name: createDto.name,
          address: createDto.address,
          phoneNumber: createDto.phoneNumber,
          timezone: createDto.timezone,
          settings: {},
          active: true,
        },
      });
    });

    it('should throw ConflictException when phone number already exists in same tenant', async () => {
      prismaService.location.findFirst.mockResolvedValue(mockLocation);

      await expect(service.create('tenant-123', createDto)).rejects.toThrow(ConflictException);
      expect(prismaService.location.findFirst).toHaveBeenCalledWith({
        where: { tenantId: 'tenant-123', phoneNumber: createDto.phoneNumber },
      });
    });

    it('should allow same phone number in different tenants', async () => {
      // First call for phone duplicate check returns null (no duplicate in tenant-456)
      prismaService.location.findFirst.mockResolvedValue(null);
      prismaService.location.create.mockResolvedValue({
        ...mockLocation,
        tenantId: 'tenant-456',
        phoneNumber: '+1234567890', // Same phone as mockLocation but different tenant
      });

      // Creating location with same phone number but different tenant should succeed
      const result = await service.create('tenant-456', {
        name: 'Other Tenant Location',
        phoneNumber: '+1234567890',
      });

      expect(result).toBeDefined();
      expect(prismaService.location.findFirst).toHaveBeenCalledWith({
        where: { tenantId: 'tenant-456', phoneNumber: '+1234567890' },
      });
    });

    it('should create location without optional fields', async () => {
      const minimalDto = { name: 'Minimal Location' };
      // No findFirst call expected when phoneNumber is not provided
      prismaService.location.create.mockResolvedValue({
        ...mockLocation,
        name: 'Minimal Location',
        address: null,
        phoneNumber: null,
        timezone: null,
      });

      const result = await service.create('tenant-123', minimalDto);

      expect(result).toBeDefined();
      expect(result.name).toBe('Minimal Location');
    });
  });

  describe('findOne', () => {
    it('should return a location by id', async () => {
      prismaService.location.findFirst.mockResolvedValue(mockLocation);

      const result = await service.findOne('location-123', 'tenant-123');

      expect(result).toBeDefined();
      expect(result.id).toBe('location-123');
      expect(prismaService.location.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'location-123',
          tenantId: 'tenant-123',
          deletedAt: null,
        },
      });
    });

    it('should throw NotFoundException when location not found', async () => {
      prismaService.location.findFirst.mockResolvedValue(null);

      await expect(service.findOne('invalid-id', 'tenant-123')).rejects.toThrow(NotFoundException);
    });

    it('should include deleted locations when includeDeleted is true', async () => {
      prismaService.location.findFirst.mockResolvedValue({
        ...mockLocation,
        deletedAt: new Date(),
      });

      const result = await service.findOne('location-123', 'tenant-123', true);

      expect(result).toBeDefined();
      expect(prismaService.location.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'location-123',
          tenantId: 'tenant-123',
        },
      });
    });
  });

  describe('findAll', () => {
    it('should return paginated locations', async () => {
      const locations = [mockLocation];
      prismaService.location.findMany.mockResolvedValue(locations);
      prismaService.location.count.mockResolvedValue(1);

      const result = await service.findAll('tenant-123', 1, 20);

      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
    });

    it('should filter by active status when activeOnly is true', async () => {
      prismaService.location.findMany.mockResolvedValue([mockLocation]);
      prismaService.location.count.mockResolvedValue(1);

      await service.findAll('tenant-123', 1, 20, true);

      expect(prismaService.location.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            active: true,
          }),
        }),
      );
    });

    it('should not filter by active status when activeOnly is false', async () => {
      prismaService.location.findMany.mockResolvedValue([mockLocation]);
      prismaService.location.count.mockResolvedValue(1);

      await service.findAll('tenant-123', 1, 20, false);

      expect(prismaService.location.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.not.objectContaining({
            active: true,
          }),
        }),
      );
    });

    it('should include deleted locations when includeDeleted is true', async () => {
      prismaService.location.findMany.mockResolvedValue([mockLocation]);
      prismaService.location.count.mockResolvedValue(1);

      await service.findAll('tenant-123', 1, 20, false, true);

      expect(prismaService.location.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.not.objectContaining({
            deletedAt: null,
          }),
        }),
      );
    });
  });

  describe('findByPhone', () => {
    it('should return a location by phone number', async () => {
      prismaService.location.findFirst.mockResolvedValue(mockLocation);

      const result = await service.findByPhone('+1234567890');

      expect(result).toBeDefined();
      expect(result?.phoneNumber).toBe('+1234567890');
      expect(prismaService.location.findFirst).toHaveBeenCalledWith({
        where: { phoneNumber: '+1234567890' },
      });
    });

    it('should return null when location not found', async () => {
      prismaService.location.findFirst.mockResolvedValue(null);

      const result = await service.findByPhone('+0000000000');

      expect(result).toBeNull();
    });
  });

  describe('update', () => {
    it('should update a location', async () => {
      prismaService.location.findFirst.mockResolvedValue(mockLocation);
      prismaService.location.update.mockResolvedValue({
        ...mockLocation,
        name: 'Updated Office',
      });

      const result = await service.update('location-123', 'tenant-123', {
        name: 'Updated Office',
      });

      expect(result.name).toBe('Updated Office');
    });

    it('should throw NotFoundException when location not found', async () => {
      prismaService.location.findFirst.mockResolvedValue(null);

      await expect(service.update('invalid-id', 'tenant-123', { name: 'Test' })).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw ConflictException when updating to duplicate phone number in same tenant', async () => {
      // First call: find the location being updated
      // Second call: check for duplicate phone number
      prismaService.location.findFirst
        .mockResolvedValueOnce(mockLocation) // Location being updated
        .mockResolvedValueOnce({
          ...mockLocation,
          id: 'other-location',
          phoneNumber: '+9999999999',
        }); // Existing location with same phone

      await expect(
        service.update('location-123', 'tenant-123', { phoneNumber: '+9999999999' }),
      ).rejects.toThrow(ConflictException);

      // Verify tenant-scoped phone check
      expect(prismaService.location.findFirst).toHaveBeenLastCalledWith({
        where: { tenantId: 'tenant-123', phoneNumber: '+9999999999' },
      });
    });

    it('should allow updating phone number to same value', async () => {
      prismaService.location.findFirst.mockResolvedValue(mockLocation);
      prismaService.location.update.mockResolvedValue(mockLocation);

      const result = await service.update('location-123', 'tenant-123', {
        phoneNumber: '+1234567890', // Same as existing
      });

      expect(result).toBeDefined();
    });

    it('should allow phone number that exists in different tenant', async () => {
      // First call: find the location being updated
      // Second call: check for duplicate - returns null (phone exists but in different tenant)
      prismaService.location.findFirst
        .mockResolvedValueOnce(mockLocation)
        .mockResolvedValueOnce(null); // No duplicate in this tenant
      prismaService.location.update.mockResolvedValue({
        ...mockLocation,
        phoneNumber: '+5555555555',
      });

      const result = await service.update('location-123', 'tenant-123', {
        phoneNumber: '+5555555555',
      });

      expect(result).toBeDefined();
      expect(result.phoneNumber).toBe('+5555555555');
    });
  });

  describe('remove', () => {
    it('should soft delete a location', async () => {
      prismaService.location.findFirst.mockResolvedValue(mockLocation);
      prismaService.location.update.mockResolvedValue({
        ...mockLocation,
        deletedAt: new Date(),
      });

      await expect(service.remove('location-123', 'tenant-123')).resolves.not.toThrow();

      expect(prismaService.location.update).toHaveBeenCalledWith({
        where: { id: 'location-123' },
        data: {
          deletedAt: expect.any(Date),
          deletedBy: null,
        },
      });
    });

    it('should soft delete a location with deletedBy', async () => {
      prismaService.location.findFirst.mockResolvedValue(mockLocation);
      prismaService.location.update.mockResolvedValue({
        ...mockLocation,
        deletedAt: new Date(),
        deletedBy: 'user-123',
      });

      await service.remove('location-123', 'tenant-123', 'user-123');

      expect(prismaService.location.update).toHaveBeenCalledWith({
        where: { id: 'location-123' },
        data: {
          deletedAt: expect.any(Date),
          deletedBy: 'user-123',
        },
      });
    });

    it('should throw NotFoundException when location not found', async () => {
      prismaService.location.findFirst.mockResolvedValue(null);

      await expect(service.remove('invalid-id', 'tenant-123')).rejects.toThrow(NotFoundException);
    });
  });

  describe('restore', () => {
    it('should restore a soft-deleted location', async () => {
      const deletedLocation = {
        ...mockLocation,
        deletedAt: new Date(),
        deletedBy: 'user-123',
      };
      prismaService.location.findFirst.mockResolvedValue(deletedLocation);
      prismaService.location.update.mockResolvedValue({
        ...mockLocation,
        deletedAt: null,
        deletedBy: null,
      });

      const result = await service.restore('location-123', 'tenant-123');

      expect(result).toBeDefined();
      expect(prismaService.location.update).toHaveBeenCalledWith({
        where: { id: 'location-123' },
        data: {
          deletedAt: null,
          deletedBy: null,
        },
      });
    });

    it('should throw NotFoundException when deleted location not found', async () => {
      prismaService.location.findFirst.mockResolvedValue(null);

      await expect(service.restore('invalid-id', 'tenant-123')).rejects.toThrow(NotFoundException);
    });
  });

  describe('findAllIncludingDeleted', () => {
    it('should return all locations including deleted ones', async () => {
      const locations = [
        mockLocation,
        { ...mockLocation, id: 'location-456', deletedAt: new Date() },
      ];
      prismaService.location.findMany.mockResolvedValue(locations);
      prismaService.location.count.mockResolvedValue(2);

      const result = await service.findAllIncludingDeleted('tenant-123', 1, 20);

      expect(result.data).toHaveLength(2);
      expect(result.total).toBe(2);
    });
  });
});
