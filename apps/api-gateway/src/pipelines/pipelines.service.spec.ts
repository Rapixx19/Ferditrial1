import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { PipelinesService } from './pipelines.service.js';
import { PrismaService } from '../database/prisma.service.js';
import {
  MockedPrismaService,
  createMockPrismaService,
} from '../common/testing/mock-prisma.types.js';

const mockPipeline = {
  id: 'pipeline-123',
  tenantId: 'tenant-123',
  name: 'Sales Pipeline',
  description: 'Main sales pipeline',
  isDefault: true,
  active: true,
  createdAt: new Date(),
  updatedAt: new Date(),
  stages: [
    {
      id: 'stage-1',
      pipelineId: 'pipeline-123',
      name: 'New',
      description: null,
      color: '#blue',
      position: 0,
      probability: 10,
      active: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      id: 'stage-2',
      pipelineId: 'pipeline-123',
      name: 'Contacted',
      description: null,
      color: '#green',
      position: 1,
      probability: 25,
      active: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      id: 'stage-3',
      pipelineId: 'pipeline-123',
      name: 'Qualified',
      description: null,
      color: '#yellow',
      position: 2,
      probability: 50,
      active: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      id: 'stage-4',
      pipelineId: 'pipeline-123',
      name: 'Won',
      description: null,
      color: '#green',
      position: 3,
      probability: 100,
      active: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ],
};

const mockStage = {
  id: 'stage-1',
  pipelineId: 'pipeline-123',
  name: 'New',
  description: 'New leads',
  color: '#blue',
  position: 0,
  probability: 10,
  active: true,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockTenant = {
  id: 'tenant-123',
  name: 'Test Tenant',
  subdomain: 'test',
};

describe('PipelinesService', () => {
  let service: PipelinesService;
  let prismaService: MockedPrismaService;

  beforeEach(async () => {
    prismaService = createMockPrismaService();

    // Configure $transaction to pass through to callbacks
    prismaService.$transaction.mockImplementation((callbackOrArray: unknown) => {
      if (typeof callbackOrArray === 'function') {
        return (callbackOrArray as (tx: MockedPrismaService) => Promise<unknown>)(prismaService);
      }
      return Promise.all(callbackOrArray as Promise<unknown>[]);
    });

    const module: TestingModule = await Test.createTestingModule({
      providers: [PipelinesService, { provide: PrismaService, useValue: prismaService }],
    }).compile();

    service = module.get<PipelinesService>(PipelinesService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    const createDto = {
      tenantId: 'tenant-123',
      name: 'New Pipeline',
      description: 'A new sales pipeline',
    };

    it('should create a pipeline successfully', async () => {
      const createdPipeline = {
        ...mockPipeline,
        id: 'new-pipeline-id',
        name: createDto.name,
        description: createDto.description,
        isDefault: false,
        stages: [],
      };

      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);
      prismaService.pipeline.create.mockResolvedValue(createdPipeline);
      prismaService.pipeline.findUnique.mockResolvedValue(createdPipeline);

      const result = await service.create(createDto);

      expect(result).toBeDefined();
      expect(result.name).toBe('New Pipeline');
    });

    it('should throw NotFoundException when tenant does not exist', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(null);

      await expect(service.create(createDto)).rejects.toThrow(NotFoundException);
    });

    it('should create with stages when specified', async () => {
      const createWithStages = {
        ...createDto,
        stages: [
          { name: 'Lead', position: 0 },
          { name: 'Opportunity', position: 1 },
          { name: 'Closed', position: 2 },
        ],
      };

      const pipelineWithStages = {
        ...mockPipeline,
        id: 'new-pipeline-id',
        name: createWithStages.name,
        description: createWithStages.description,
        isDefault: false,
        stages: createWithStages.stages.map((s, i) => ({
          id: `stage-${i}`,
          pipelineId: 'new-pipeline-id',
          name: s.name,
          description: null,
          color: null,
          position: s.position,
          probability: 0,
          active: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        })),
      };

      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);
      prismaService.pipeline.create.mockResolvedValue(pipelineWithStages);
      prismaService.pipelineStage.createMany.mockResolvedValue({ count: 3 });
      prismaService.pipeline.findUnique.mockResolvedValue(pipelineWithStages);

      const result = await service.create(createWithStages);

      expect(result.stages).toHaveLength(3);
    });

    it('should set as default when isDefault is true', async () => {
      const createDefaultDto = {
        ...createDto,
        isDefault: true,
      };

      const defaultPipeline = {
        ...mockPipeline,
        id: 'new-pipeline-id',
        name: createDefaultDto.name,
        description: createDefaultDto.description,
        isDefault: true,
        stages: [],
      };

      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);
      prismaService.pipeline.updateMany.mockResolvedValue({ count: 1 });
      prismaService.pipeline.create.mockResolvedValue(defaultPipeline);
      prismaService.pipeline.findUnique.mockResolvedValue(defaultPipeline);

      const result = await service.create(createDefaultDto);

      expect(result.isDefault).toBe(true);
      expect(prismaService.pipeline.updateMany).toHaveBeenCalledWith({
        where: { tenantId: 'tenant-123', isDefault: true },
        data: { isDefault: false },
      });
    });
  });

  describe('findOne', () => {
    it('should return a pipeline by id', async () => {
      prismaService.pipeline.findFirst.mockResolvedValue(mockPipeline);

      const result = await service.findOne('pipeline-123', 'tenant-123');

      expect(result).toBeDefined();
      expect(result.id).toBe('pipeline-123');
    });

    it('should include stages', async () => {
      prismaService.pipeline.findFirst.mockResolvedValue(mockPipeline);

      const result = await service.findOne('pipeline-123', 'tenant-123');

      expect(result.stages).toHaveLength(4);
    });

    it('should throw NotFoundException when pipeline not found', async () => {
      prismaService.pipeline.findFirst.mockResolvedValue(null);

      await expect(service.findOne('invalid-id', 'tenant-123')).rejects.toThrow(NotFoundException);
    });
  });

  describe('findAllByTenant', () => {
    it('should return paginated pipelines', async () => {
      const pipelines = [mockPipeline];
      prismaService.pipeline.findMany.mockResolvedValue(pipelines);
      prismaService.pipeline.count.mockResolvedValue(1);

      const result = await service.findAllByTenant('tenant-123', 1, 20);

      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
    });

    it('should filter by active status by default', async () => {
      prismaService.pipeline.findMany.mockResolvedValue([mockPipeline]);
      prismaService.pipeline.count.mockResolvedValue(1);

      await service.findAllByTenant('tenant-123', 1, 20);

      expect(prismaService.pipeline.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenantId: 'tenant-123',
            active: true,
          }),
        }),
      );
    });

    it('should include inactive pipelines when includeInactive is true', async () => {
      prismaService.pipeline.findMany.mockResolvedValue([mockPipeline]);
      prismaService.pipeline.count.mockResolvedValue(1);

      await service.findAllByTenant('tenant-123', 1, 20, true);

      expect(prismaService.pipeline.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenantId: 'tenant-123',
          },
        }),
      );
    });
  });

  describe('findDefault', () => {
    it('should return the default pipeline', async () => {
      prismaService.pipeline.findFirst.mockResolvedValue(mockPipeline);

      const result = await service.findDefault('tenant-123');

      expect(result).toBeDefined();
      expect(result?.isDefault).toBe(true);
    });

    it('should return null when no default pipeline exists', async () => {
      prismaService.pipeline.findFirst.mockResolvedValue(null);

      const result = await service.findDefault('tenant-123');

      expect(result).toBeNull();
    });
  });

  describe('update', () => {
    it('should update a pipeline', async () => {
      prismaService.pipeline.findFirst.mockResolvedValue(mockPipeline);
      prismaService.pipeline.update.mockResolvedValue({
        ...mockPipeline,
        name: 'Updated Pipeline',
      });

      const result = await service.update('pipeline-123', 'tenant-123', {
        name: 'Updated Pipeline',
      });

      expect(result.name).toBe('Updated Pipeline');
    });

    it('should throw NotFoundException when pipeline not found', async () => {
      prismaService.pipeline.findFirst.mockResolvedValue(null);

      await expect(service.update('invalid-id', 'tenant-123', { name: 'Test' })).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should unset other defaults when setting isDefault to true', async () => {
      prismaService.pipeline.findFirst.mockResolvedValue({ ...mockPipeline, isDefault: false });
      prismaService.pipeline.updateMany.mockResolvedValue({ count: 1 });
      prismaService.pipeline.update.mockResolvedValue({
        ...mockPipeline,
        isDefault: true,
      });

      await service.update('pipeline-123', 'tenant-123', { isDefault: true });

      expect(prismaService.pipeline.updateMany).toHaveBeenCalledWith({
        where: { tenantId: 'tenant-123', isDefault: true, NOT: { id: 'pipeline-123' } },
        data: { isDefault: false },
      });
    });
  });

  describe('remove', () => {
    it('should delete a pipeline without leads', async () => {
      prismaService.pipeline.findFirst.mockResolvedValue({
        ...mockPipeline,
        leads: [],
      });
      prismaService.pipeline.delete.mockResolvedValue(mockPipeline);

      await expect(service.remove('pipeline-123', 'tenant-123')).resolves.not.toThrow();
    });

    it('should throw NotFoundException when pipeline not found', async () => {
      prismaService.pipeline.findFirst.mockResolvedValue(null);

      await expect(service.remove('invalid-id', 'tenant-123')).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when pipeline has leads', async () => {
      prismaService.pipeline.findFirst.mockResolvedValue({
        ...mockPipeline,
        leads: [{ id: 'lead-1' }],
      });

      await expect(service.remove('pipeline-123', 'tenant-123')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('setDefault', () => {
    it('should set pipeline as default', async () => {
      prismaService.pipeline.findFirst.mockResolvedValue({ ...mockPipeline, isDefault: false });
      prismaService.pipeline.updateMany.mockResolvedValue({ count: 1 });
      prismaService.pipeline.update.mockResolvedValue({ ...mockPipeline, isDefault: true });

      const result = await service.setDefault('pipeline-123', 'tenant-123');

      expect(result.isDefault).toBe(true);
      expect(prismaService.pipeline.updateMany).toHaveBeenCalledWith({
        where: {
          tenantId: 'tenant-123',
          isDefault: true,
        },
        data: { isDefault: false },
      });
    });

    it('should throw NotFoundException when pipeline not found', async () => {
      prismaService.pipeline.findFirst.mockResolvedValue(null);

      await expect(service.setDefault('invalid-id', 'tenant-123')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('getWithStats', () => {
    it('should return pipeline statistics', async () => {
      const pipelineWithLeads = {
        ...mockPipeline,
        stages: mockPipeline.stages.map((stage) => ({
          ...stage,
          leads: [
            { id: 'lead-1', value: 1000 },
            { id: 'lead-2', value: 2000 },
          ],
        })),
      };

      prismaService.pipeline.findFirst.mockResolvedValue(pipelineWithLeads);

      const result = await service.getWithStats('pipeline-123', 'tenant-123');

      expect(result).toHaveProperty('totalLeads');
      expect(result).toHaveProperty('totalValue');
      expect(result).toHaveProperty('stageStats');
      expect(result.totalLeads).toBe(8); // 2 leads per stage * 4 stages
      expect(result.totalValue).toBe(12000); // 3000 per stage * 4 stages
    });

    it('should throw NotFoundException when pipeline not found', async () => {
      prismaService.pipeline.findFirst.mockResolvedValue(null);

      await expect(service.getWithStats('invalid-id', 'tenant-123')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // Stage management tests
  describe('addStage', () => {
    const createStageDto = {
      name: 'New Stage',
      color: '#purple',
    };

    it('should create a stage successfully', async () => {
      const newStage = {
        ...mockStage,
        id: 'new-stage-id',
        name: 'New Stage',
        color: '#purple',
        position: 4,
      };

      prismaService.pipeline.findFirst.mockResolvedValue(mockPipeline);
      prismaService.pipelineStage.aggregate.mockResolvedValue({ _max: { position: 3 } });
      prismaService.pipelineStage.create.mockResolvedValue(newStage);

      const result = await service.addStage('pipeline-123', 'tenant-123', createStageDto);

      expect(result.name).toBe('New Stage');
      expect(result.position).toBe(4);
    });

    it('should throw NotFoundException when pipeline not found', async () => {
      prismaService.pipeline.findFirst.mockResolvedValue(null);

      await expect(service.addStage('invalid-id', 'tenant-123', createStageDto)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should insert at specific position and shift others', async () => {
      const createAtPosition = {
        ...createStageDto,
        position: 1,
      };

      const newStage = {
        ...mockStage,
        id: 'new-stage-id',
        name: 'New Stage',
        color: '#purple',
        position: 1,
      };

      prismaService.pipeline.findFirst.mockResolvedValue(mockPipeline);
      prismaService.pipelineStage.aggregate.mockResolvedValue({ _max: { position: 3 } });
      prismaService.pipelineStage.updateMany.mockResolvedValue({ count: 3 });
      prismaService.pipelineStage.create.mockResolvedValue(newStage);

      const result = await service.addStage('pipeline-123', 'tenant-123', createAtPosition);

      expect(result.position).toBe(1);
      expect(prismaService.pipelineStage.updateMany).toHaveBeenCalledWith({
        where: {
          pipelineId: 'pipeline-123',
          position: { gte: 1 },
        },
        data: {
          position: { increment: 1 },
        },
      });
    });
  });

  describe('updateStage', () => {
    it('should update a stage', async () => {
      prismaService.pipeline.findFirst.mockResolvedValue(mockPipeline);
      prismaService.pipelineStage.findFirst.mockResolvedValue(mockStage);
      prismaService.pipelineStage.update.mockResolvedValue({
        ...mockStage,
        name: 'Updated Stage',
      });

      const result = await service.updateStage('pipeline-123', 'stage-1', 'tenant-123', {
        name: 'Updated Stage',
      });

      expect(result.name).toBe('Updated Stage');
    });

    it('should throw NotFoundException when pipeline not found', async () => {
      prismaService.pipeline.findFirst.mockResolvedValue(null);

      await expect(
        service.updateStage('invalid-id', 'stage-1', 'tenant-123', { name: 'Test' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException when stage not found', async () => {
      prismaService.pipeline.findFirst.mockResolvedValue(mockPipeline);
      prismaService.pipelineStage.findFirst.mockResolvedValue(null);

      await expect(
        service.updateStage('pipeline-123', 'invalid-stage', 'tenant-123', { name: 'Test' }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('removeStage', () => {
    it('should delete a stage with no leads', async () => {
      prismaService.pipeline.findFirst.mockResolvedValue(mockPipeline);
      prismaService.pipelineStage.findFirst.mockResolvedValue({
        ...mockStage,
        leads: [],
      });
      prismaService.pipelineStage.delete.mockResolvedValue(mockStage);
      prismaService.pipelineStage.updateMany.mockResolvedValue({ count: 3 });

      await expect(
        service.removeStage('pipeline-123', 'stage-1', 'tenant-123'),
      ).resolves.not.toThrow();
    });

    it('should throw NotFoundException when pipeline not found', async () => {
      prismaService.pipeline.findFirst.mockResolvedValue(null);

      await expect(service.removeStage('invalid-id', 'stage-1', 'tenant-123')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw NotFoundException when stage not found', async () => {
      prismaService.pipeline.findFirst.mockResolvedValue(mockPipeline);
      prismaService.pipelineStage.findFirst.mockResolvedValue(null);

      await expect(
        service.removeStage('pipeline-123', 'invalid-stage', 'tenant-123'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when stage has leads', async () => {
      prismaService.pipeline.findFirst.mockResolvedValue(mockPipeline);
      prismaService.pipelineStage.findFirst.mockResolvedValue({
        ...mockStage,
        leads: [{ id: 'lead-1' }],
      });

      await expect(service.removeStage('pipeline-123', 'stage-1', 'tenant-123')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('reorderStages', () => {
    it('should reorder stages', async () => {
      prismaService.pipeline.findFirst.mockResolvedValue(mockPipeline);
      prismaService.pipelineStage.update.mockResolvedValue(mockStage);
      prismaService.pipelineStage.findMany.mockResolvedValue(mockPipeline.stages);

      const reorderDto = { stageIds: ['stage-3', 'stage-1', 'stage-2', 'stage-4'] };

      const result = await service.reorderStages('pipeline-123', 'tenant-123', reorderDto);

      expect(result).toHaveLength(4);
    });

    it('should throw NotFoundException when pipeline not found', async () => {
      prismaService.pipeline.findFirst.mockResolvedValue(null);

      await expect(
        service.reorderStages('invalid-id', 'tenant-123', { stageIds: ['stage-1'] }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when stage does not belong to pipeline', async () => {
      prismaService.pipeline.findFirst.mockResolvedValue(mockPipeline);

      const reorderDto = { stageIds: ['stage-1', 'invalid-stage-id'] };

      await expect(service.reorderStages('pipeline-123', 'tenant-123', reorderDto)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('getLeadsByStage', () => {
    it('should return leads in specific stage', async () => {
      const mockLeads = [
        {
          id: 'lead-1',
          firstName: 'John',
          lastName: 'Doe',
          email: 'john@example.com',
          company: 'Acme',
          value: 1000,
          score: 80,
          createdAt: new Date(),
        },
        {
          id: 'lead-2',
          firstName: 'Jane',
          lastName: 'Smith',
          email: 'jane@example.com',
          company: 'Corp',
          value: 2000,
          score: 90,
          createdAt: new Date(),
        },
      ];

      prismaService.pipeline.findFirst.mockResolvedValue(mockPipeline);
      prismaService.pipelineStage.findFirst.mockResolvedValue(mockStage);
      prismaService.lead.findMany.mockResolvedValue(mockLeads);
      prismaService.lead.count.mockResolvedValue(2);

      const result = await service.getLeadsByStage('pipeline-123', 'stage-1', 'tenant-123', 1, 20);

      expect(result.leads).toHaveLength(2);
      expect(result.total).toBe(2);
      expect(result.stage).toBeDefined();
      expect(result.stage.id).toBe('stage-1');
    });

    it('should throw NotFoundException when pipeline not found', async () => {
      prismaService.pipeline.findFirst.mockResolvedValue(null);

      await expect(
        service.getLeadsByStage('invalid-id', 'stage-1', 'tenant-123', 1, 20),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException when stage not found', async () => {
      prismaService.pipeline.findFirst.mockResolvedValue(mockPipeline);
      prismaService.pipelineStage.findFirst.mockResolvedValue(null);

      await expect(
        service.getLeadsByStage('pipeline-123', 'invalid-stage', 'tenant-123', 1, 20),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
