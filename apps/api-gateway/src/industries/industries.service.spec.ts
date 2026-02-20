import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ConflictException } from '@nestjs/common';
import { IndustriesService } from './industries.service.js';
import { PrismaService } from '../database/prisma.service.js';
import {
  MockedPrismaService,
  createMockPrismaService,
} from '../common/testing/mock-prisma.types.js';

const mockIndustry = {
  id: 'industry-1',
  name: 'Healthcare',
  code: 'healthcare',
  defaultSettings: { appointmentDuration: 30 },
  callFlowConfig: { greeting: 'Welcome' },
  complianceRules: { hipaa: true },
  terminology: { customer: 'patient' },
  active: true,
  createdAt: new Date('2025-01-01T00:00:00Z'),
  updatedAt: new Date('2025-01-01T00:00:00Z'),
};

const mockIndustry2 = {
  id: 'industry-2',
  name: 'Salon & Beauty',
  code: 'salon',
  defaultSettings: {},
  callFlowConfig: {},
  complianceRules: {},
  terminology: {},
  active: true,
  createdAt: new Date('2025-01-02T00:00:00Z'),
  updatedAt: new Date('2025-01-02T00:00:00Z'),
};

describe('IndustriesService', () => {
  let service: IndustriesService;
  let prismaService: MockedPrismaService;

  beforeEach(async () => {
    prismaService = createMockPrismaService();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        IndustriesService,
        { provide: PrismaService, useValue: prismaService },
      ],
    }).compile();

    service = module.get<IndustriesService>(IndustriesService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('should create an industry when code is unique', async () => {
      prismaService.industry.findUnique.mockResolvedValue(null);
      prismaService.industry.create.mockResolvedValue(mockIndustry);

      const result = await service.create({
        name: 'Healthcare',
        code: 'healthcare',
      });

      expect(result.id).toBe('industry-1');
      expect(result.name).toBe('Healthcare');
      expect(result.code).toBe('healthcare');
      expect(prismaService.industry.create).toHaveBeenCalled();
    });

    it('should throw ConflictException when code already exists', async () => {
      prismaService.industry.findUnique.mockResolvedValue(mockIndustry);

      await expect(
        service.create({ name: 'Healthcare', code: 'healthcare' }),
      ).rejects.toThrow(ConflictException);
    });

    it('should set default values for optional fields', async () => {
      prismaService.industry.findUnique.mockResolvedValue(null);
      prismaService.industry.create.mockResolvedValue(mockIndustry);

      await service.create({ name: 'Healthcare', code: 'healthcare' });

      expect(prismaService.industry.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            defaultSettings: {},
            callFlowConfig: {},
            complianceRules: {},
            terminology: {},
            active: true,
          }),
        }),
      );
    });
  });

  describe('findAll', () => {
    it('should return paginated list of active industries', async () => {
      prismaService.industry.findMany.mockResolvedValue([mockIndustry, mockIndustry2]);
      prismaService.industry.count.mockResolvedValue(2);

      const result = await service.findAll(1, 20, true);

      expect(result.data).toHaveLength(2);
      expect(result.total).toBe(2);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
    });

    it('should apply pagination correctly', async () => {
      prismaService.industry.findMany.mockResolvedValue([mockIndustry2]);
      prismaService.industry.count.mockResolvedValue(2);

      await service.findAll(2, 1, true);

      expect(prismaService.industry.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 1,
          take: 1,
        }),
      );
    });

    it('should filter active-only by default', async () => {
      prismaService.industry.findMany.mockResolvedValue([]);
      prismaService.industry.count.mockResolvedValue(0);

      await service.findAll();

      expect(prismaService.industry.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ active: true }),
        }),
      );
    });

    it('should include inactive when activeOnly is false', async () => {
      prismaService.industry.findMany.mockResolvedValue([]);
      prismaService.industry.count.mockResolvedValue(0);

      await service.findAll(1, 20, false);

      expect(prismaService.industry.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {},
        }),
      );
    });
  });

  describe('findOne', () => {
    it('should return industry by id', async () => {
      prismaService.industry.findUnique.mockResolvedValue(mockIndustry);

      const result = await service.findOne('industry-1');

      expect(result.id).toBe('industry-1');
      expect(result.name).toBe('Healthcare');
    });

    it('should throw NotFoundException when not found', async () => {
      prismaService.industry.findUnique.mockResolvedValue(null);

      await expect(service.findOne('nonexistent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('findByCode', () => {
    it('should return industry by code', async () => {
      prismaService.industry.findUnique.mockResolvedValue(mockIndustry);

      const result = await service.findByCode('healthcare');

      expect(result.code).toBe('healthcare');
    });

    it('should throw NotFoundException when code not found', async () => {
      prismaService.industry.findUnique.mockResolvedValue(null);

      await expect(service.findByCode('nonexistent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('update', () => {
    it('should update an existing industry', async () => {
      prismaService.industry.findUnique.mockResolvedValue(mockIndustry);
      prismaService.industry.update.mockResolvedValue({
        ...mockIndustry,
        name: 'Healthcare Updated',
      });

      const result = await service.update('industry-1', {
        name: 'Healthcare Updated',
      });

      expect(result.name).toBe('Healthcare Updated');
    });

    it('should throw NotFoundException when industry does not exist', async () => {
      prismaService.industry.findUnique.mockResolvedValue(null);

      await expect(
        service.update('nonexistent', { name: 'Updated' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ConflictException when updating to duplicate code', async () => {
      prismaService.industry.findUnique
        .mockResolvedValueOnce(mockIndustry) // existing industry
        .mockResolvedValueOnce(mockIndustry2); // duplicate found

      await expect(
        service.update('industry-1', { code: 'salon' }),
      ).rejects.toThrow(ConflictException);
    });

    it('should allow keeping the same code', async () => {
      prismaService.industry.findUnique.mockResolvedValue(mockIndustry);
      prismaService.industry.update.mockResolvedValue(mockIndustry);

      await service.update('industry-1', { code: 'healthcare' });

      // Should not check for duplicates since code is unchanged
      expect(prismaService.industry.update).toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('should throw NotFoundException when industry does not exist', async () => {
      prismaService.industry.findUnique.mockResolvedValue(null);

      await expect(service.remove('nonexistent')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should soft delete (deactivate) when industry has tenants', async () => {
      prismaService.industry.findUnique.mockResolvedValue(mockIndustry);
      prismaService.tenant.count.mockResolvedValue(3);
      prismaService.industry.update.mockResolvedValue({
        ...mockIndustry,
        active: false,
      });

      await service.remove('industry-1');

      expect(prismaService.industry.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'industry-1' },
          data: { active: false },
        }),
      );
      expect(prismaService.industry.delete).not.toHaveBeenCalled();
    });

    it('should hard delete when industry has no tenants', async () => {
      prismaService.industry.findUnique.mockResolvedValue(mockIndustry);
      prismaService.tenant.count.mockResolvedValue(0);
      prismaService.industry.delete.mockResolvedValue(mockIndustry);

      await service.remove('industry-1');

      expect(prismaService.industry.delete).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'industry-1' },
        }),
      );
    });
  });

  describe('response mapping', () => {
    it('should map all fields to response format', async () => {
      prismaService.industry.findUnique.mockResolvedValue(mockIndustry);

      const result = await service.findOne('industry-1');

      expect(result).toEqual({
        id: 'industry-1',
        name: 'Healthcare',
        code: 'healthcare',
        defaultSettings: { appointmentDuration: 30 },
        callFlowConfig: { greeting: 'Welcome' },
        complianceRules: { hipaa: true },
        terminology: { customer: 'patient' },
        active: true,
        createdAt: expect.any(Date),
        updatedAt: expect.any(Date),
      });
    });
  });
});
