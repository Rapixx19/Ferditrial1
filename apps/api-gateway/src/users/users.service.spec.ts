import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import {
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { UsersService } from './users.service.js';
import { PrismaService } from '../database/prisma.service.js';
import { USER_ROLES } from './dto/user.dto.js';

// ============================================================================
// MOCK DATA
// ============================================================================

const mockTenantId = 'tenant-123';

const mockUser = {
  id: 'user-123',
  email: 'test@example.com',
  passwordHash: bcrypt.hashSync('password123', 12),
  role: 'business_owner',
  tenantId: mockTenantId,
  name: 'Test User',
  active: true,
  lastLogin: new Date(),
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockUser2 = {
  id: 'user-456',
  email: 'staff@example.com',
  passwordHash: bcrypt.hashSync('password456', 12),
  role: 'business_staff',
  tenantId: mockTenantId,
  name: 'Staff User',
  active: true,
  lastLogin: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

// ============================================================================
// TEST SUITE
// ============================================================================

describe('UsersService', () => {
  let service: UsersService;
  let prisma: {
    user: {
      findUnique: jest.Mock;
      findFirst: jest.Mock;
      findMany: jest.Mock;
      count: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
    };
    staff: {
      findFirst: jest.Mock;
      update: jest.Mock;
    };
  };

  beforeEach(async () => {
    const mockPrismaService = {
      user: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      staff: {
        findFirst: jest.fn(),
        update: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
    prisma = module.get(PrismaService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ==========================================================================
  // CREATE
  // ==========================================================================

  describe('create', () => {
    it('should create a new user with hashed password', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockResolvedValue(mockUser);

      const result = await service.create(mockTenantId, {
        email: 'test@example.com',
        password: 'password123',
        role: 'business_owner',
        name: 'Test User',
      });

      expect(result.id).toBe('user-123');
      expect(result.email).toBe('test@example.com');
      expect(prisma.user.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          email: 'test@example.com',
          passwordHash: expect.any(String),
          role: 'business_owner',
          tenantId: mockTenantId,
        }),
      });
    });

    it('should throw BadRequestException for invalid role', async () => {
      await expect(
        service.create(mockTenantId, {
          email: 'test@example.com',
          password: 'Password123!',
          role: 'invalid_role',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw ConflictException for duplicate email', async () => {
      prisma.user.findUnique.mockResolvedValue(mockUser);

      await expect(
        service.create(mockTenantId, {
          email: 'test@example.com',
          password: 'Password123!',
          role: 'business_owner',
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('should hash password with bcrypt', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockResolvedValue(mockUser);

      await service.create(mockTenantId, {
        email: 'new@example.com',
        password: 'MyPassword123!',
        role: 'business_staff',
      });

      const createCall = prisma.user.create.mock.calls[0][0];
      const isHashed = createCall.data.passwordHash.startsWith('$2');
      expect(isHashed).toBe(true);
    });

    it('should default active to true', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockResolvedValue(mockUser);

      await service.create(mockTenantId, {
        email: 'new@example.com',
        password: 'Password123!',
        role: 'business_staff',
      });

      expect(prisma.user.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          active: true,
        }),
      });
    });
  });

  // ==========================================================================
  // FIND ALL
  // ==========================================================================

  describe('findAll', () => {
    it('should return paginated users', async () => {
      prisma.user.findMany.mockResolvedValue([mockUser, mockUser2]);
      prisma.user.count.mockResolvedValue(2);

      const result = await service.findAll(mockTenantId);

      expect(result.data).toHaveLength(2);
      expect(result.total).toBe(2);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
    });

    it('should filter by role', async () => {
      prisma.user.findMany.mockResolvedValue([mockUser2]);
      prisma.user.count.mockResolvedValue(1);

      await service.findAll(mockTenantId, 1, 20, 'business_staff');

      expect(prisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenantId: mockTenantId,
            role: 'business_staff',
          }),
        }),
      );
    });

    it('should filter active users only when requested', async () => {
      prisma.user.findMany.mockResolvedValue([mockUser]);
      prisma.user.count.mockResolvedValue(1);

      await service.findAll(mockTenantId, 1, 20, undefined, true);

      expect(prisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            active: true,
          }),
        }),
      );
    });

    it('should handle pagination correctly', async () => {
      prisma.user.findMany.mockResolvedValue([mockUser2]);
      prisma.user.count.mockResolvedValue(2);

      const result = await service.findAll(mockTenantId, 2, 1);

      expect(prisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 1,
          take: 1,
        }),
      );
      expect(result.page).toBe(2);
    });
  });

  // ==========================================================================
  // FIND ONE
  // ==========================================================================

  describe('findOne', () => {
    it('should return a user by ID within tenant', async () => {
      prisma.user.findFirst.mockResolvedValue(mockUser);

      const result = await service.findOne('user-123', mockTenantId);

      expect(result.id).toBe('user-123');
      expect(prisma.user.findFirst).toHaveBeenCalledWith({
        where: { id: 'user-123', tenantId: mockTenantId },
      });
    });

    it('should throw NotFoundException for non-existent user', async () => {
      prisma.user.findFirst.mockResolvedValue(null);

      await expect(service.findOne('non-existent', mockTenantId)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should not return user from different tenant', async () => {
      prisma.user.findFirst.mockResolvedValue(null);

      await expect(service.findOne('user-123', 'different-tenant')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ==========================================================================
  // FIND BY EMAIL
  // ==========================================================================

  describe('findByEmail', () => {
    it('should return a user by email', async () => {
      prisma.user.findUnique.mockResolvedValue(mockUser);

      const result = await service.findByEmail('test@example.com');

      expect(result?.email).toBe('test@example.com');
    });

    it('should return null for non-existent email', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      const result = await service.findByEmail('nonexistent@example.com');

      expect(result).toBeNull();
    });
  });

  // ==========================================================================
  // UPDATE
  // ==========================================================================

  describe('update', () => {
    it('should update a user', async () => {
      prisma.user.findFirst.mockResolvedValue(mockUser);
      prisma.user.update.mockResolvedValue({
        ...mockUser,
        name: 'Updated Name',
      });

      const result = await service.update('user-123', mockTenantId, {
        name: 'Updated Name',
      });

      expect(result.name).toBe('Updated Name');
    });

    it('should throw NotFoundException for non-existent user', async () => {
      prisma.user.findFirst.mockResolvedValue(null);

      await expect(
        service.update('non-existent', mockTenantId, { name: 'New' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException for invalid role', async () => {
      prisma.user.findFirst.mockResolvedValue(mockUser);

      await expect(
        service.update('user-123', mockTenantId, { role: 'invalid_role' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw ConflictException when changing to existing email', async () => {
      prisma.user.findFirst.mockResolvedValue(mockUser);
      prisma.user.findUnique.mockResolvedValue(mockUser2);

      await expect(
        service.update('user-123', mockTenantId, { email: 'staff@example.com' }),
      ).rejects.toThrow(ConflictException);
    });

    it('should hash new password when provided', async () => {
      prisma.user.findFirst.mockResolvedValue(mockUser);
      prisma.user.update.mockResolvedValue(mockUser);

      await service.update('user-123', mockTenantId, { password: 'newpassword' });

      const updateCall = prisma.user.update.mock.calls[0][0];
      const isHashed = updateCall.data.passwordHash.startsWith('$2');
      expect(isHashed).toBe(true);
    });
  });

  // ==========================================================================
  // UPDATE LAST LOGIN
  // ==========================================================================

  describe('updateLastLogin', () => {
    it('should update last login timestamp', async () => {
      prisma.user.update.mockResolvedValue(mockUser);

      await service.updateLastLogin('user-123');

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'user-123' },
        data: { lastLogin: expect.any(Date) },
      });
    });
  });

  // ==========================================================================
  // DEACTIVATE / ACTIVATE
  // ==========================================================================

  describe('deactivate', () => {
    it('should deactivate a user', async () => {
      prisma.user.findFirst.mockResolvedValue(mockUser);
      prisma.user.update.mockResolvedValue({ ...mockUser, active: false });

      const result = await service.deactivate('user-123', mockTenantId);

      expect(result.active).toBe(false);
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'user-123' },
        data: { active: false },
      });
    });

    it('should throw NotFoundException for non-existent user', async () => {
      prisma.user.findFirst.mockResolvedValue(null);

      await expect(service.deactivate('non-existent', mockTenantId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('activate', () => {
    it('should activate a user', async () => {
      const inactiveUser = { ...mockUser, active: false };
      prisma.user.findFirst.mockResolvedValue(inactiveUser);
      prisma.user.update.mockResolvedValue({ ...mockUser, active: true });

      const result = await service.activate('user-123', mockTenantId);

      expect(result.active).toBe(true);
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'user-123' },
        data: { active: true },
      });
    });

    it('should throw NotFoundException for non-existent user', async () => {
      prisma.user.findFirst.mockResolvedValue(null);

      await expect(service.activate('non-existent', mockTenantId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ==========================================================================
  // REMOVE
  // ==========================================================================

  describe('remove', () => {
    it('should delete a user', async () => {
      prisma.user.findFirst.mockResolvedValue(mockUser);
      prisma.staff.findFirst.mockResolvedValue(null);
      prisma.user.delete.mockResolvedValue(mockUser);

      await service.remove('user-123', mockTenantId);

      expect(prisma.user.delete).toHaveBeenCalledWith({
        where: { id: 'user-123' },
      });
    });

    it('should unlink staff before deleting user', async () => {
      const linkedStaff = { id: 'staff-123', userId: 'user-123' };
      prisma.user.findFirst.mockResolvedValue(mockUser);
      prisma.staff.findFirst.mockResolvedValue(linkedStaff);
      prisma.staff.update.mockResolvedValue({ ...linkedStaff, userId: null });
      prisma.user.delete.mockResolvedValue(mockUser);

      await service.remove('user-123', mockTenantId);

      expect(prisma.staff.update).toHaveBeenCalledWith({
        where: { id: 'staff-123' },
        data: { userId: null },
      });
      expect(prisma.user.delete).toHaveBeenCalled();
    });

    it('should throw NotFoundException for non-existent user', async () => {
      prisma.user.findFirst.mockResolvedValue(null);

      await expect(service.remove('non-existent', mockTenantId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ==========================================================================
  // GET AVAILABLE ROLES
  // ==========================================================================

  describe('getAvailableRoles', () => {
    it('should return all available roles grouped by type', async () => {
      const roles = await service.getAvailableRoles();

      expect(roles).toHaveProperty('platformRoles');
      expect(roles).toHaveProperty('tenantRoles');
      expect(roles).toHaveProperty('allRoles');
      expect(roles.allRoles).toEqual(USER_ROLES);
      expect(roles.allRoles).toContain('platform_owner');
      expect(roles.allRoles).toContain('business_owner');
      expect(roles.allRoles).toContain('staff_receptionist');
    });
  });

  // ==========================================================================
  // RESPONSE MAPPING
  // ==========================================================================

  describe('response mapping', () => {
    it('should not expose passwordHash in response', async () => {
      prisma.user.findFirst.mockResolvedValue(mockUser);

      const result = await service.findOne('user-123', mockTenantId);

      expect((result as any).passwordHash).toBeUndefined();
      expect(result.email).toBeDefined();
    });

    it('should map user to response format correctly', async () => {
      prisma.user.findFirst.mockResolvedValue(mockUser);

      const result = await service.findOne('user-123', mockTenantId);

      expect(result).toEqual({
        id: 'user-123',
        email: 'test@example.com',
        role: 'business_owner',
        tenantId: mockTenantId,
        name: 'Test User',
        active: true,
        lastLogin: expect.any(Date),
        createdAt: expect.any(Date),
        updatedAt: expect.any(Date),
      });
    });
  });
});
