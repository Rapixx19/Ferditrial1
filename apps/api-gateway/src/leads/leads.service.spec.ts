import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { LeadsService } from './leads.service.js';
import { PrismaService } from '../database/prisma.service.js';
import { WebhooksOutboundService } from '../webhooks-outbound/webhooks-outbound.service.js';
import { ActivityType } from './dto/lead.dto.js';
import { Prisma } from '@prisma/client';
import {
  MockedPrismaService,
  createMockPrismaService,
} from '../common/testing/mock-prisma.types.js';

const mockLead = {
  id: 'lead-123',
  tenantId: 'tenant-123',
  firstName: 'John',
  lastName: 'Prospect',
  email: 'john@prospect.com',
  phone: '+1234567890',
  company: 'Prospect Corp',
  jobTitle: 'CEO',
  source: 'website',
  status: 'new',
  pipelineId: 'pipeline-123',
  stageId: 'stage-123',
  assignedStaffId: 'staff-123',
  customerId: null,
  score: 50,
  value: new Prisma.Decimal(5000),
  tags: ['hot'],
  notes: null,
  lostReason: null,
  convertedAt: null,
  lastContactedAt: null,
  nextFollowUpAt: null,
  metadata: {},
  createdAt: new Date(),
  updatedAt: new Date(),
  pipeline: { id: 'pipeline-123', name: 'Sales Pipeline' },
  stage: { id: 'stage-123', name: 'New Leads', color: '#blue', position: 1, probability: 10 },
  assignedTo: { id: 'staff-123', name: 'Sales Rep' },
};

const mockPipeline = {
  id: 'pipeline-123',
  tenantId: 'tenant-123',
  name: 'Sales Pipeline',
};

const mockStage = {
  id: 'stage-123',
  pipelineId: 'pipeline-123',
  name: 'New Leads',
  color: '#blue',
  position: 1,
  probability: 10,
};

const mockStaff = {
  id: 'staff-123',
  tenantId: 'tenant-123',
  name: 'Sales Rep',
};

const mockTenant = {
  id: 'tenant-123',
  name: 'Test Tenant',
  subdomain: 'test',
};

const mockActivity = {
  id: 'activity-1',
  leadId: 'lead-123',
  staffId: null,
  type: ActivityType.NOTE,
  title: 'Test Activity',
  content: 'Test content',
  fromStageId: null,
  toStageId: null,
  metadata: {},
  createdAt: new Date(),
};

const mockWebhooksOutboundService = {
  onLeadCreated: jest.fn().mockResolvedValue(undefined),
  onLeadUpdated: jest.fn().mockResolvedValue(undefined),
  onLeadStageChanged: jest.fn().mockResolvedValue(undefined),
};

describe('LeadsService', () => {
  let service: LeadsService;
  let prismaService: MockedPrismaService;

  beforeEach(async () => {
    prismaService = createMockPrismaService();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LeadsService,
        { provide: PrismaService, useValue: prismaService },
        { provide: WebhooksOutboundService, useValue: mockWebhooksOutboundService },
      ],
    }).compile();

    service = module.get<LeadsService>(LeadsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    const createDto = {
      tenantId: 'tenant-123',
      firstName: 'Jane',
      lastName: 'Lead',
      email: 'jane@lead.com',
      source: 'referral',
    };

    it('should create a lead successfully', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);
      prismaService.lead.create.mockResolvedValue({ ...mockLead, ...createDto });

      const result = await service.create(createDto);

      expect(result).toBeDefined();
      expect(result.firstName).toBe('Jane');
    });

    it('should throw NotFoundException when tenant does not exist', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(null);

      await expect(service.create(createDto)).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException when pipelineId provided but not found', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);
      prismaService.pipeline.findFirst.mockResolvedValue(null);

      await expect(
        service.create({ ...createDto, pipelineId: 'invalid-pipeline' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException when stageId provided but not found', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);
      prismaService.pipelineStage.findFirst.mockResolvedValue(null);

      await expect(service.create({ ...createDto, stageId: 'invalid-stage' })).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should create lead with pipeline and stage when provided', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);
      prismaService.pipeline.findFirst.mockResolvedValue(mockPipeline);
      prismaService.pipelineStage.findFirst.mockResolvedValue(mockStage);
      prismaService.lead.create.mockResolvedValue({
        ...mockLead,
        pipelineId: 'pipeline-123',
        stageId: 'stage-123',
      });

      const result = await service.create({
        ...createDto,
        pipelineId: 'pipeline-123',
        stageId: 'stage-123',
      });

      expect(result.pipelineId).toBe('pipeline-123');
      expect(result.stageId).toBe('stage-123');
    });
  });

  describe('findOne', () => {
    it('should return a lead by id', async () => {
      prismaService.lead.findFirst.mockResolvedValue(mockLead);

      const result = await service.findOne('lead-123', 'tenant-123');

      expect(result).toBeDefined();
      expect(result.id).toBe('lead-123');
    });

    it('should include pipeline and stage info', async () => {
      prismaService.lead.findFirst.mockResolvedValue(mockLead);

      await service.findOne('lead-123', 'tenant-123');

      expect(prismaService.lead.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          include: expect.objectContaining({
            pipeline: expect.any(Object),
            stage: expect.any(Object),
          }),
        }),
      );
    });

    it('should throw NotFoundException when lead not found', async () => {
      prismaService.lead.findFirst.mockResolvedValue(null);

      await expect(service.findOne('invalid-id', 'tenant-123')).rejects.toThrow(NotFoundException);
    });
  });

  describe('findAllByTenant', () => {
    it('should return paginated leads', async () => {
      const leads = [mockLead];
      prismaService.lead.findMany.mockResolvedValue(leads);
      prismaService.lead.count.mockResolvedValue(1);

      const result = await service.findAllByTenant('tenant-123', 1, 20);

      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
    });

    it('should filter by status', async () => {
      prismaService.lead.findMany.mockResolvedValue([mockLead]);
      prismaService.lead.count.mockResolvedValue(1);

      await service.findAllByTenant('tenant-123', 1, 20, { status: 'new' as any });

      expect(prismaService.lead.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: 'new',
          }),
        }),
      );
    });

    it('should filter by pipeline', async () => {
      prismaService.lead.findMany.mockResolvedValue([mockLead]);
      prismaService.lead.count.mockResolvedValue(1);

      await service.findAllByTenant('tenant-123', 1, 20, { pipelineId: 'pipeline-123' });

      expect(prismaService.lead.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            pipelineId: 'pipeline-123',
          }),
        }),
      );
    });

    it('should filter by assigned staff', async () => {
      prismaService.lead.findMany.mockResolvedValue([mockLead]);
      prismaService.lead.count.mockResolvedValue(1);

      await service.findAllByTenant('tenant-123', 1, 20, { assignedStaffId: 'staff-123' });

      expect(prismaService.lead.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            assignedStaffId: 'staff-123',
          }),
        }),
      );
    });
  });

  describe('update', () => {
    it('should update a lead', async () => {
      prismaService.lead.findFirst.mockResolvedValue(mockLead);
      prismaService.lead.update.mockResolvedValue({
        ...mockLead,
        status: 'contacted',
      });

      const result = await service.update('lead-123', 'tenant-123', {
        status: 'contacted' as any,
      });

      expect(result.status).toBe('contacted');
    });

    it('should throw NotFoundException when lead not found', async () => {
      prismaService.lead.findFirst.mockResolvedValue(null);

      await expect(
        service.update('invalid-id', 'tenant-123', { status: 'contacted' as any }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('moveToStage', () => {
    it('should move lead to new stage', async () => {
      const newStage = {
        id: 'stage-2',
        pipelineId: 'pipeline-123',
        name: 'Contacted',
        color: '#green',
        position: 2,
        probability: 20,
      };
      prismaService.lead.findFirst.mockResolvedValue({ ...mockLead, stage: mockStage });
      prismaService.pipelineStage.findUnique.mockResolvedValue(newStage);
      prismaService.lead.update.mockResolvedValue({
        ...mockLead,
        stageId: 'stage-2',
        stage: newStage,
      });
      prismaService.leadActivity.create.mockResolvedValue(mockActivity);

      const result = await service.moveToStage('lead-123', 'tenant-123', { stageId: 'stage-2' });

      expect(result.stageId).toBe('stage-2');
    });

    it('should record activity when moving stages', async () => {
      const newStage = {
        id: 'stage-2',
        pipelineId: 'pipeline-123',
        name: 'Contacted',
        color: '#green',
        position: 2,
        probability: 20,
      };
      prismaService.lead.findFirst.mockResolvedValue({ ...mockLead, stage: mockStage });
      prismaService.pipelineStage.findUnique.mockResolvedValue(newStage);
      prismaService.lead.update.mockResolvedValue({
        ...mockLead,
        stageId: 'stage-2',
        stage: newStage,
      });
      prismaService.leadActivity.create.mockResolvedValue(mockActivity);

      await service.moveToStage('lead-123', 'tenant-123', { stageId: 'stage-2' });

      expect(prismaService.leadActivity.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            type: ActivityType.STAGE_CHANGE,
          }),
        }),
      );
    });

    it('should throw NotFoundException when stage not found', async () => {
      prismaService.lead.findFirst.mockResolvedValue(mockLead);
      prismaService.pipelineStage.findUnique.mockResolvedValue(null);

      await expect(
        service.moveToStage('lead-123', 'tenant-123', { stageId: 'invalid-stage' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when stage does not belong to pipeline', async () => {
      const differentPipelineStage = {
        id: 'stage-other',
        pipelineId: 'other-pipeline',
        name: 'Other',
        color: '#red',
        position: 1,
        probability: 5,
      };
      prismaService.lead.findFirst.mockResolvedValue({ ...mockLead, stage: mockStage });
      prismaService.pipelineStage.findUnique.mockResolvedValue(differentPipelineStage);

      await expect(
        service.moveToStage('lead-123', 'tenant-123', { stageId: 'stage-other' }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('assignToStaff', () => {
    it('should assign lead to staff', async () => {
      prismaService.lead.findFirst.mockResolvedValue(mockLead);
      prismaService.staff.findFirst.mockResolvedValue(mockStaff);
      prismaService.lead.update.mockResolvedValue({
        ...mockLead,
        assignedStaffId: 'staff-456',
        assignedTo: { id: 'staff-456', name: 'New Staff' },
      });
      prismaService.leadActivity.create.mockResolvedValue(mockActivity);

      const result = await service.assignToStaff('lead-123', 'tenant-123', {
        staffId: 'staff-456',
      });

      expect(result.assignedStaffId).toBe('staff-456');
    });

    it('should throw NotFoundException when lead not found', async () => {
      prismaService.lead.findFirst.mockResolvedValue(null);

      await expect(
        service.assignToStaff('invalid-id', 'tenant-123', { staffId: 'staff-456' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException when staff not found', async () => {
      prismaService.lead.findFirst.mockResolvedValue(mockLead);
      prismaService.staff.findFirst.mockResolvedValue(null);

      await expect(
        service.assignToStaff('lead-123', 'tenant-123', { staffId: 'invalid-staff' }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('convertToCustomer', () => {
    it('should convert lead to customer', async () => {
      prismaService.lead.findFirst.mockResolvedValue(mockLead);
      prismaService.customer.findFirst.mockResolvedValue(null);
      prismaService.customer.create.mockResolvedValue({
        id: 'customer-new',
        tenantId: 'tenant-123',
        name: 'John Prospect',
        email: 'john@prospect.com',
        phone: '+1234567890',
        tags: ['hot'],
      });
      prismaService.lead.update.mockResolvedValue({
        ...mockLead,
        status: 'won',
        convertedAt: new Date(),
        customerId: 'customer-new',
      });
      prismaService.leadActivity.create.mockResolvedValue(mockActivity);

      const result = await service.convertToCustomer('lead-123', 'tenant-123', {
        createCustomer: true,
      });

      expect(result.customerId).toBe('customer-new');
      expect(result.lead.status).toBe('won');
    });

    it('should throw BadRequestException if already converted', async () => {
      prismaService.lead.findFirst.mockResolvedValue({
        ...mockLead,
        customerId: 'existing-customer',
      });

      await expect(
        service.convertToCustomer('lead-123', 'tenant-123', { createCustomer: true }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should convert without creating customer when createCustomer is false', async () => {
      prismaService.lead.findFirst.mockResolvedValue(mockLead);
      prismaService.lead.update.mockResolvedValue({
        ...mockLead,
        status: 'won',
        convertedAt: new Date(),
        customerId: null,
      });
      prismaService.leadActivity.create.mockResolvedValue(mockActivity);

      const result = await service.convertToCustomer('lead-123', 'tenant-123', {
        createCustomer: false,
      });

      expect(result.customerId).toBeUndefined();
      expect(result.lead.status).toBe('won');
    });
  });

  describe('addActivity', () => {
    it('should add activity to lead', async () => {
      prismaService.lead.findFirst.mockResolvedValue(mockLead);
      prismaService.leadActivity.create.mockResolvedValue({
        ...mockActivity,
        type: ActivityType.NOTE,
        title: 'Called prospect',
        content: 'Follow up call',
      });

      const result = await service.addActivity('lead-123', 'tenant-123', {
        type: ActivityType.NOTE,
        title: 'Called prospect',
        content: 'Follow up call',
      });

      expect(result.type).toBe(ActivityType.NOTE);
    });

    it('should throw NotFoundException when lead not found', async () => {
      prismaService.lead.findFirst.mockResolvedValue(null);

      await expect(
        service.addActivity('invalid-id', 'tenant-123', { type: ActivityType.NOTE }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should update lastContactedAt for call activities', async () => {
      prismaService.lead.findFirst.mockResolvedValue(mockLead);
      prismaService.leadActivity.create.mockResolvedValue({
        ...mockActivity,
        type: ActivityType.CALL,
      });
      prismaService.lead.update.mockResolvedValue(mockLead);

      await service.addActivity('lead-123', 'tenant-123', {
        type: ActivityType.CALL,
        title: 'Phone call',
      });

      expect(prismaService.lead.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'lead-123' },
          data: expect.objectContaining({
            lastContactedAt: expect.any(Date),
          }),
        }),
      );
    });
  });

  describe('getActivities', () => {
    it('should return lead activities', async () => {
      prismaService.lead.findFirst.mockResolvedValue(mockLead);
      prismaService.leadActivity.findMany.mockResolvedValue([mockActivity]);
      prismaService.leadActivity.count.mockResolvedValue(1);

      const result = await service.getActivities('lead-123', 'tenant-123');

      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
    });

    it('should throw NotFoundException when lead not found', async () => {
      prismaService.lead.findFirst.mockResolvedValue(null);

      await expect(service.getActivities('invalid-id', 'tenant-123')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('getStats', () => {
    it('should return lead statistics', async () => {
      prismaService.lead.count.mockResolvedValue(100);
      prismaService.lead.findMany.mockResolvedValue([
        { ...mockLead, status: 'new', value: new Prisma.Decimal(1000) },
        { ...mockLead, status: 'won', value: new Prisma.Decimal(2000) },
        { ...mockLead, status: 'lost', value: new Prisma.Decimal(500) },
      ]);

      const result = await service.getStats('tenant-123');

      expect(result).toHaveProperty('total');
      expect(result).toHaveProperty('byStatus');
      expect(result).toHaveProperty('totalValue');
      expect(result).toHaveProperty('conversionRate');
    });
  });

  describe('updateScore', () => {
    it('should update lead score', async () => {
      prismaService.lead.findFirst.mockResolvedValue(mockLead);
      prismaService.lead.update.mockResolvedValue({
        ...mockLead,
        score: 75,
      });

      const result = await service.updateScore('lead-123', 'tenant-123', 75);

      expect(result.score).toBe(75);
    });

    it('should throw BadRequestException for invalid score', async () => {
      await expect(service.updateScore('lead-123', 'tenant-123', 150)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw NotFoundException when lead not found', async () => {
      prismaService.lead.findFirst.mockResolvedValue(null);

      await expect(service.updateScore('invalid-id', 'tenant-123', 50)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('remove', () => {
    it('should delete a lead', async () => {
      prismaService.lead.findFirst.mockResolvedValue(mockLead);
      prismaService.lead.delete.mockResolvedValue(mockLead);

      await expect(service.remove('lead-123', 'tenant-123')).resolves.not.toThrow();
      expect(prismaService.lead.delete).toHaveBeenCalledWith({
        where: { id: 'lead-123' },
      });
    });

    it('should throw NotFoundException when lead not found', async () => {
      prismaService.lead.findFirst.mockResolvedValue(null);

      await expect(service.remove('invalid-id', 'tenant-123')).rejects.toThrow(NotFoundException);
    });
  });

  describe('bulkUpdate', () => {
    it('should bulk update leads', async () => {
      // Service uses findMany to batch check all leads
      prismaService.lead.findMany.mockResolvedValue([
        { id: 'lead-123', tags: [] },
        { id: 'lead-456', tags: [] },
      ]);
      prismaService.$transaction.mockImplementation(async (callback: (tx: unknown) => Promise<unknown>) => {
        const txClient = {
          lead: { update: jest.fn().mockResolvedValue(mockLead) },
          leadActivity: { create: jest.fn().mockResolvedValue({}) },
        };
        return callback(txClient);
      });

      const result = await service.bulkUpdate('tenant-123', {
        ids: ['lead-123', 'lead-456'],
        status: 'contacted' as any,
      });

      expect(result.success).toBeGreaterThanOrEqual(0);
      expect(result).toHaveProperty('failed');
      expect(result).toHaveProperty('errors');
    });

    it('should handle not found leads in bulk update', async () => {
      // Return empty array - no leads found
      prismaService.lead.findMany.mockResolvedValue([]);

      const result = await service.bulkUpdate('tenant-123', {
        ids: ['invalid-1', 'invalid-2'],
        status: 'contacted' as any,
      });

      expect(result.failed).toBe(2);
      expect(result.errors).toHaveLength(2);
    });
  });

  describe('bulkDelete', () => {
    it('should bulk delete leads', async () => {
      // Service uses findMany to batch check all leads
      prismaService.lead.findMany.mockResolvedValue([
        { id: 'lead-123' },
        { id: 'lead-456' },
      ]);
      prismaService.$transaction.mockImplementation(async (callback: (tx: unknown) => Promise<unknown>) => {
        const txClient = {
          lead: { delete: jest.fn().mockResolvedValue(mockLead) },
          leadActivity: { deleteMany: jest.fn().mockResolvedValue({ count: 0 }) },
        };
        return callback(txClient);
      });

      const result = await service.bulkDelete('tenant-123', {
        ids: ['lead-123', 'lead-456'],
      });

      expect(result.success).toBeGreaterThanOrEqual(0);
      expect(result).toHaveProperty('failed');
      expect(result).toHaveProperty('errors');
    });

    it('should handle not found leads in bulk delete', async () => {
      // Return empty array - no leads found
      prismaService.lead.findMany.mockResolvedValue([]);

      const result = await service.bulkDelete('tenant-123', {
        ids: ['invalid-1', 'invalid-2'],
      });

      expect(result.failed).toBe(2);
      expect(result.errors).toHaveLength(2);
    });
  });
});
