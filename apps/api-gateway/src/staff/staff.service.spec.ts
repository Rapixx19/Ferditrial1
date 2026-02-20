import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ConflictException } from '@nestjs/common';
import { StaffService } from './staff.service.js';
import { PrismaService } from '../database/prisma.service.js';
import {
  MockedPrismaService,
  createMockPrismaService,
} from '../common/testing/mock-prisma.types.js';

const mockStaff = {
  id: 'staff-123',
  tenantId: 'tenant-123',
  locationId: 'location-123',
  userId: 'user-123',
  name: 'Jane Doe',
  role: 'Senior Stylist',
  email: 'jane@example.com',
  phone: '+1234567890',
  specialties: ['color', 'cuts'],
  availabilityRules: {
    monday: { start: '09:00', end: '17:00' },
    tuesday: { start: '09:00', end: '17:00' },
    wednesday: { start: '09:00', end: '17:00' },
    thursday: { start: '09:00', end: '17:00' },
    friday: { start: '09:00', end: '17:00' },
  },
  active: true,
  deletedAt: null,
  deletedBy: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe('StaffService', () => {
  let service: StaffService;
  let prismaService: MockedPrismaService;

  beforeEach(async () => {
    prismaService = createMockPrismaService();

    const module: TestingModule = await Test.createTestingModule({
      providers: [StaffService, { provide: PrismaService, useValue: prismaService }],
    }).compile();

    service = module.get<StaffService>(StaffService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    const createDto = {
      name: 'John Smith',
      email: 'john@example.com',
      role: 'Barber',
    };

    it('should create a staff member successfully', async () => {
      prismaService.staff.findFirst.mockResolvedValue(null);
      prismaService.staff.create.mockResolvedValue({ ...mockStaff, ...createDto });

      const result = await service.create('tenant-123', createDto);

      expect(result).toBeDefined();
      expect(result.name).toBe('John Smith');
      expect(prismaService.staff.create).toHaveBeenCalled();
    });

    it('should throw ConflictException when email already exists', async () => {
      prismaService.staff.findFirst.mockResolvedValue(mockStaff);

      await expect(
        service.create('tenant-123', { ...createDto, email: 'jane@example.com' }),
      ).rejects.toThrow(ConflictException);
    });

    it('should throw NotFoundException when location does not exist', async () => {
      prismaService.staff.findFirst.mockResolvedValue(null); // No duplicate email
      prismaService.location.findFirst.mockResolvedValue(null); // Location not found

      await expect(
        service.create('tenant-123', { ...createDto, locationId: 'invalid-location' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException when user does not exist', async () => {
      prismaService.staff.findFirst.mockResolvedValue(null); // No duplicate email
      prismaService.user.findFirst.mockResolvedValue(null); // User not found

      await expect(
        service.create('tenant-123', { ...createDto, userId: 'invalid-user' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ConflictException when user is already linked to another staff', async () => {
      prismaService.staff.findFirst
        .mockResolvedValueOnce(null) // No duplicate email
        .mockResolvedValueOnce(mockStaff); // User already linked
      prismaService.user.findFirst.mockResolvedValue({ id: 'user-456', tenantId: 'tenant-123' });

      await expect(
        service.create('tenant-123', { ...createDto, userId: 'user-456' }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('findOne', () => {
    it('should return a staff member by id', async () => {
      prismaService.staff.findFirst.mockResolvedValue(mockStaff);

      const result = await service.findOne('staff-123', 'tenant-123');

      expect(result).toBeDefined();
      expect(result.id).toBe('staff-123');
    });

    it('should throw NotFoundException when staff not found', async () => {
      prismaService.staff.findFirst.mockResolvedValue(null);

      await expect(service.findOne('invalid-id', 'tenant-123')).rejects.toThrow(NotFoundException);
    });
  });

  describe('findAll', () => {
    it('should return paginated staff', async () => {
      const staffList = [mockStaff];
      prismaService.staff.findMany.mockResolvedValue(staffList);
      prismaService.staff.count.mockResolvedValue(1);

      const result = await service.findAll('tenant-123', 1, 20);

      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
    });

    it('should filter by active status by default', async () => {
      prismaService.staff.findMany.mockResolvedValue([mockStaff]);
      prismaService.staff.count.mockResolvedValue(1);

      await service.findAll('tenant-123', 1, 20);

      expect(prismaService.staff.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenantId: 'tenant-123',
            active: true,
            deletedAt: null,
          }),
        }),
      );
    });

    it('should filter by locationId when provided', async () => {
      prismaService.staff.findMany.mockResolvedValue([mockStaff]);
      prismaService.staff.count.mockResolvedValue(1);

      await service.findAll('tenant-123', 1, 20, 'location-123');

      expect(prismaService.staff.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenantId: 'tenant-123',
            locationId: 'location-123',
          }),
        }),
      );
    });
  });

  describe('findBySpecialty', () => {
    it('should return staff with the specified specialty', async () => {
      prismaService.staff.findMany.mockResolvedValue([mockStaff]);

      const result = await service.findBySpecialty('tenant-123', 'color');

      expect(result).toHaveLength(1);
      expect(prismaService.staff.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenantId: 'tenant-123',
            active: true,
            specialties: { has: 'color' },
          }),
        }),
      );
    });
  });

  describe('update', () => {
    it('should update a staff member', async () => {
      prismaService.staff.findFirst.mockResolvedValue(mockStaff);
      prismaService.staff.update.mockResolvedValue({
        ...mockStaff,
        role: 'Lead Stylist',
      });

      const result = await service.update('staff-123', 'tenant-123', {
        role: 'Lead Stylist',
      });

      expect(result.role).toBe('Lead Stylist');
    });

    it('should throw NotFoundException when staff not found', async () => {
      prismaService.staff.findFirst.mockResolvedValue(null);

      await expect(service.update('invalid-id', 'tenant-123', { role: 'Test' })).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw ConflictException when updating to duplicate email', async () => {
      prismaService.staff.findFirst
        .mockResolvedValueOnce(mockStaff) // Found staff to update
        .mockResolvedValueOnce({ ...mockStaff, id: 'staff-456' }); // Duplicate email found

      await expect(
        service.update('staff-123', 'tenant-123', { email: 'duplicate@example.com' }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('remove', () => {
    it('should soft delete a staff member', async () => {
      prismaService.staff.findFirst.mockResolvedValue(mockStaff);
      prismaService.staff.update.mockResolvedValue({
        ...mockStaff,
        deletedAt: new Date(),
      });

      await expect(service.remove('staff-123', 'tenant-123')).resolves.not.toThrow();

      expect(prismaService.staff.update).toHaveBeenCalledWith({
        where: { id: 'staff-123' },
        data: expect.objectContaining({
          deletedAt: expect.any(Date),
          deletedBy: null,
        }),
      });
    });

    it('should throw NotFoundException when staff not found', async () => {
      prismaService.staff.findFirst.mockResolvedValue(null);

      await expect(service.remove('invalid-id', 'tenant-123')).rejects.toThrow(NotFoundException);
    });

    it('should include deletedBy when provided', async () => {
      prismaService.staff.findFirst.mockResolvedValue(mockStaff);
      prismaService.staff.update.mockResolvedValue({
        ...mockStaff,
        deletedAt: new Date(),
        deletedBy: 'admin-user',
      });

      await service.remove('staff-123', 'tenant-123', 'admin-user');

      expect(prismaService.staff.update).toHaveBeenCalledWith({
        where: { id: 'staff-123' },
        data: expect.objectContaining({
          deletedAt: expect.any(Date),
          deletedBy: 'admin-user',
        }),
      });
    });
  });

  describe('restore', () => {
    it('should restore a soft-deleted staff member', async () => {
      const deletedStaff = { ...mockStaff, deletedAt: new Date() };
      prismaService.staff.findFirst.mockResolvedValue(deletedStaff);
      prismaService.staff.update.mockResolvedValue({
        ...mockStaff,
        deletedAt: null,
        deletedBy: null,
      });

      const result = await service.restore('staff-123', 'tenant-123');

      expect(result).toBeDefined();
      expect(prismaService.staff.update).toHaveBeenCalledWith({
        where: { id: 'staff-123' },
        data: {
          deletedAt: null,
          deletedBy: null,
        },
      });
    });

    it('should throw NotFoundException when deleted staff not found', async () => {
      prismaService.staff.findFirst.mockResolvedValue(null);

      await expect(service.restore('invalid-id', 'tenant-123')).rejects.toThrow(NotFoundException);
    });
  });

  describe('getAvailability', () => {
    it('should return staff availability for a date with working hours', async () => {
      prismaService.staff.findFirst.mockResolvedValue(mockStaff);
      prismaService.appointment.findMany.mockResolvedValue([]);

      // Use a Monday date for testing (January 20, 2025 is a Monday)
      const result = await service.getAvailability('staff-123', 'tenant-123', '2025-01-20');

      expect(result).toHaveProperty('available');
      expect(result).toHaveProperty('slots');
      expect(Array.isArray(result.slots)).toBe(true);
      // Monday should have availability based on working hours
      expect(result.available).toBe(true);
      expect(result.slots.length).toBeGreaterThan(0);
    });

    it('should return not available for non-working day', async () => {
      prismaService.staff.findFirst.mockResolvedValue(mockStaff);
      prismaService.appointment.findMany.mockResolvedValue([]);

      // Sunday - not in working hours (January 19, 2025 is a Sunday)
      const result = await service.getAvailability('staff-123', 'tenant-123', '2025-01-19');

      expect(result.available).toBe(false);
      expect(result.slots).toHaveLength(0);
    });

    it('should throw NotFoundException when staff not found', async () => {
      prismaService.staff.findFirst.mockResolvedValue(null);

      await expect(
        service.getAvailability('invalid-id', 'tenant-123', '2025-01-20'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('findAllIncludingDeleted', () => {
    it('should return staff including deleted ones', async () => {
      const staffList = [mockStaff, { ...mockStaff, id: 'staff-456', deletedAt: new Date() }];
      prismaService.staff.findMany.mockResolvedValue(staffList);
      prismaService.staff.count.mockResolvedValue(2);

      const result = await service.findAllIncludingDeleted('tenant-123', 1, 20);

      expect(result.data).toHaveLength(2);
      expect(result.total).toBe(2);
    });
  });

  describe('createBulk', () => {
    it('should create multiple staff members', async () => {
      const dtos = [
        { name: 'Staff 1', email: 'staff1@example.com' },
        { name: 'Staff 2', email: 'staff2@example.com' },
      ];

      prismaService.staff.findFirst.mockResolvedValue(null);
      prismaService.staff.create
        .mockResolvedValueOnce({
          ...mockStaff,
          id: 'staff-1',
          name: 'Staff 1',
          email: 'staff1@example.com',
        })
        .mockResolvedValueOnce({
          ...mockStaff,
          id: 'staff-2',
          name: 'Staff 2',
          email: 'staff2@example.com',
        });

      const result = await service.createBulk('tenant-123', dtos);

      expect(result).toHaveLength(2);
      expect(prismaService.staff.create).toHaveBeenCalledTimes(2);
    });
  });

  describe('removeBulk', () => {
    it('should soft delete multiple staff members', async () => {
      prismaService.staff.updateMany.mockResolvedValue({ count: 3 });

      await service.removeBulk(['staff-1', 'staff-2', 'staff-3'], 'tenant-123');

      expect(prismaService.staff.updateMany).toHaveBeenCalledWith({
        where: {
          id: { in: ['staff-1', 'staff-2', 'staff-3'] },
          tenantId: 'tenant-123',
          deletedAt: null,
        },
        data: expect.objectContaining({
          deletedAt: expect.any(Date),
          deletedBy: null,
        }),
      });
    });

    it('should include deletedBy when provided', async () => {
      prismaService.staff.updateMany.mockResolvedValue({ count: 2 });

      await service.removeBulk(['staff-1', 'staff-2'], 'tenant-123', 'admin-user');

      expect(prismaService.staff.updateMany).toHaveBeenCalledWith({
        where: expect.any(Object),
        data: expect.objectContaining({
          deletedBy: 'admin-user',
        }),
      });
    });
  });
});
