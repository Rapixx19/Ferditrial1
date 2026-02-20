import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ConflictException } from '@nestjs/common';
import { TenantsService } from './tenants.service.js';
import { PrismaService } from '../database/prisma.service.js';

// ============================================================================
// MOCK DATA
// ============================================================================

const mockTenant = {
  id: 'tenant-123',
  name: 'Test Business',
  subdomain: 'test-business',
  industryId: 'industry-123',
  phoneNumber: '+1234567890',
  whatsappNumber: '+0987654321',
  settings: { timezone: 'America/New_York' },
  active: true,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockTenant2 = {
  id: 'tenant-456',
  name: 'Another Business',
  subdomain: 'another-business',
  industryId: null,
  phoneNumber: null,
  whatsappNumber: null,
  settings: {},
  active: true,
  createdAt: new Date(),
  updatedAt: new Date(),
};

// ============================================================================
// TEST SUITE
// ============================================================================

describe('TenantsService', () => {
  let service: TenantsService;
  let prisma: {
    tenant: {
      findUnique: jest.Mock;
      findMany: jest.Mock;
      count: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
    };
  };

  beforeEach(async () => {
    const mockPrismaService = {
      tenant: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TenantsService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<TenantsService>(TenantsService);
    prisma = module.get(PrismaService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ==========================================================================
  // CREATE
  // ==========================================================================

  describe('create', () => {
    it('should create a new tenant', async () => {
      prisma.tenant.findUnique.mockResolvedValue(null);
      prisma.tenant.create.mockResolvedValue(mockTenant);

      const result = await service.create({
        name: 'Test Business',
        subdomain: 'test-business',
        industryId: 'industry-123',
        phoneNumber: '+1234567890',
        whatsappNumber: '+0987654321',
        settings: { timezone: 'America/New_York' },
      });

      expect(result.id).toBe('tenant-123');
      expect(result.name).toBe('Test Business');
      expect(prisma.tenant.create).toHaveBeenCalled();
    });

    it('should throw ConflictException for duplicate subdomain', async () => {
      prisma.tenant.findUnique.mockResolvedValue(mockTenant);

      await expect(
        service.create({
          name: 'New Business',
          subdomain: 'test-business',
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('should throw ConflictException for duplicate phone number', async () => {
      // When phone is provided but not subdomain, only phone check is made
      prisma.tenant.findUnique.mockResolvedValueOnce(mockTenant); // phone check finds duplicate

      await expect(
        service.create({
          name: 'New Business',
          phoneNumber: '+1234567890',
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('should throw ConflictException for duplicate WhatsApp number', async () => {
      // When whatsapp is provided but not subdomain/phone, only whatsapp check is made
      prisma.tenant.findUnique.mockResolvedValueOnce(mockTenant); // whatsapp check finds duplicate

      await expect(
        service.create({
          name: 'New Business',
          whatsappNumber: '+0987654321',
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('should create tenant with minimal data', async () => {
      const minimalTenant = {
        ...mockTenant,
        subdomain: null,
        industryId: null,
        phoneNumber: null,
        whatsappNumber: null,
        settings: {},
      };
      prisma.tenant.findUnique.mockResolvedValue(null);
      prisma.tenant.create.mockResolvedValue(minimalTenant);

      const result = await service.create({ name: 'Minimal Business' });

      expect(result.name).toBe('Test Business');
      expect(prisma.tenant.create).toHaveBeenCalled();
    });
  });

  // ==========================================================================
  // FIND ALL
  // ==========================================================================

  describe('findAll', () => {
    it('should return paginated tenants', async () => {
      prisma.tenant.findMany.mockResolvedValue([mockTenant, mockTenant2]);
      prisma.tenant.count.mockResolvedValue(2);

      const result = await service.findAll(1, 20);

      expect(result.data).toHaveLength(2);
      expect(result.total).toBe(2);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
    });

    it('should filter active tenants only by default', async () => {
      prisma.tenant.findMany.mockResolvedValue([mockTenant]);
      prisma.tenant.count.mockResolvedValue(1);

      await service.findAll(1, 20, true);

      expect(prisma.tenant.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { active: true },
        }),
      );
    });

    it('should return all tenants when activeOnly is false', async () => {
      prisma.tenant.findMany.mockResolvedValue([mockTenant, mockTenant2]);
      prisma.tenant.count.mockResolvedValue(2);

      await service.findAll(1, 20, false);

      expect(prisma.tenant.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {},
        }),
      );
    });

    it('should handle pagination correctly', async () => {
      prisma.tenant.findMany.mockResolvedValue([mockTenant2]);
      prisma.tenant.count.mockResolvedValue(2);

      const result = await service.findAll(2, 1);

      expect(prisma.tenant.findMany).toHaveBeenCalledWith(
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
    it('should return a tenant by ID', async () => {
      prisma.tenant.findUnique.mockResolvedValue(mockTenant);

      const result = await service.findOne('tenant-123');

      expect(result.id).toBe('tenant-123');
      expect(result.name).toBe('Test Business');
    });

    it('should throw NotFoundException for non-existent tenant', async () => {
      prisma.tenant.findUnique.mockResolvedValue(null);

      await expect(service.findOne('non-existent')).rejects.toThrow(NotFoundException);
    });
  });

  // ==========================================================================
  // FIND BY SUBDOMAIN
  // ==========================================================================

  describe('findBySubdomain', () => {
    it('should return a tenant by subdomain', async () => {
      prisma.tenant.findUnique.mockResolvedValue(mockTenant);

      const result = await service.findBySubdomain('test-business');

      expect(result.subdomain).toBe('test-business');
    });

    it('should throw NotFoundException for non-existent subdomain', async () => {
      prisma.tenant.findUnique.mockResolvedValue(null);

      await expect(service.findBySubdomain('non-existent')).rejects.toThrow(NotFoundException);
    });
  });

  // ==========================================================================
  // FIND BY PHONE NUMBER
  // ==========================================================================

  describe('findByPhoneNumber', () => {
    it('should return a tenant by phone number', async () => {
      prisma.tenant.findUnique.mockResolvedValue(mockTenant);

      const result = await service.findByPhoneNumber('+1234567890');

      expect(result.phoneNumber).toBe('+1234567890');
    });

    it('should throw NotFoundException for non-existent phone', async () => {
      prisma.tenant.findUnique.mockResolvedValue(null);

      await expect(service.findByPhoneNumber('+9999999999')).rejects.toThrow(NotFoundException);
    });
  });

  // ==========================================================================
  // UPDATE
  // ==========================================================================

  describe('update', () => {
    it('should update a tenant', async () => {
      prisma.tenant.findUnique.mockResolvedValue(mockTenant);
      prisma.tenant.update.mockResolvedValue({
        ...mockTenant,
        name: 'Updated Business',
      });

      const result = await service.update('tenant-123', { name: 'Updated Business' });

      expect(result.name).toBe('Updated Business');
      expect(prisma.tenant.update).toHaveBeenCalled();
    });

    it('should throw NotFoundException for non-existent tenant', async () => {
      prisma.tenant.findUnique.mockResolvedValue(null);

      await expect(
        service.update('non-existent', { name: 'Updated' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ConflictException when changing to existing subdomain', async () => {
      prisma.tenant.findUnique
        .mockResolvedValueOnce(mockTenant) // existing tenant
        .mockResolvedValueOnce(mockTenant2); // duplicate check

      await expect(
        service.update('tenant-123', { subdomain: 'another-business' }),
      ).rejects.toThrow(ConflictException);
    });

    it('should throw ConflictException when changing to existing phone', async () => {
      const tenantWithPhone = { ...mockTenant2, phoneNumber: '+5555555555' };
      prisma.tenant.findUnique
        .mockResolvedValueOnce(mockTenant)
        .mockResolvedValueOnce(tenantWithPhone);

      await expect(
        service.update('tenant-123', { phoneNumber: '+5555555555' }),
      ).rejects.toThrow(ConflictException);
    });

    it('should allow updating to same subdomain', async () => {
      prisma.tenant.findUnique.mockResolvedValue(mockTenant);
      prisma.tenant.update.mockResolvedValue(mockTenant);

      const result = await service.update('tenant-123', {
        subdomain: 'test-business',
      });

      expect(result.subdomain).toBe('test-business');
    });
  });

  // ==========================================================================
  // REMOVE (SOFT DELETE)
  // ==========================================================================

  describe('remove', () => {
    it('should soft delete (deactivate) a tenant', async () => {
      prisma.tenant.findUnique.mockResolvedValue(mockTenant);
      prisma.tenant.update.mockResolvedValue({ ...mockTenant, active: false });

      await service.remove('tenant-123');

      expect(prisma.tenant.update).toHaveBeenCalledWith({
        where: { id: 'tenant-123' },
        data: { active: false },
      });
    });

    it('should throw NotFoundException for non-existent tenant', async () => {
      prisma.tenant.findUnique.mockResolvedValue(null);

      await expect(service.remove('non-existent')).rejects.toThrow(NotFoundException);
    });
  });

  // ==========================================================================
  // HARD DELETE
  // ==========================================================================

  describe('hardDelete', () => {
    it('should permanently delete a tenant', async () => {
      prisma.tenant.findUnique.mockResolvedValue(mockTenant);
      prisma.tenant.delete.mockResolvedValue(mockTenant);

      await service.hardDelete('tenant-123');

      expect(prisma.tenant.delete).toHaveBeenCalledWith({
        where: { id: 'tenant-123' },
      });
    });

    it('should throw NotFoundException for non-existent tenant', async () => {
      prisma.tenant.findUnique.mockResolvedValue(null);

      await expect(service.hardDelete('non-existent')).rejects.toThrow(NotFoundException);
    });
  });

  // ==========================================================================
  // RESPONSE MAPPING
  // ==========================================================================

  describe('response mapping', () => {
    it('should map tenant to response format correctly', async () => {
      prisma.tenant.findUnique.mockResolvedValue(mockTenant);

      const result = await service.findOne('tenant-123');

      expect(result).toEqual({
        id: 'tenant-123',
        name: 'Test Business',
        subdomain: 'test-business',
        industryId: 'industry-123',
        phoneNumber: '+1234567890',
        whatsappNumber: '+0987654321',
        settings: { timezone: 'America/New_York' },
        active: true,
        createdAt: expect.any(Date),
        updatedAt: expect.any(Date),
      });
    });
  });
});
