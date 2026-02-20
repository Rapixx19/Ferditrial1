import 'reflect-metadata';
import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service.js';
import { WebhooksOutboundService } from '../webhooks-outbound/webhooks-outbound.service.js';
import {
  CreateLeadDto,
  UpdateLeadDto,
  CreateLeadActivityDto,
  MoveLeadToStageDto,
  AssignLeadDto,
  ConvertLeadDto,
  BulkUpdateLeadsDto,
  BulkDeleteLeadsDto,
  LeadFilterDto,
  LeadResponse,
  LeadListResponse,
  LeadActivityResponse,
  LeadStatsResponse,
  BulkOperationResponse,
  LeadStatus,
  ActivityType,
} from './dto/lead.dto.js';

@Injectable()
export class LeadsService {
  private readonly logger = new Logger(LeadsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly webhooksOutbound: WebhooksOutboundService,
  ) {}

  // ==================== CRUD OPERATIONS ====================

  async create(dto: CreateLeadDto & { tenantId: string }): Promise<LeadResponse> {
    const { tenantId, ...leadData } = dto;

    // Build parallel verification queries to reduce round trips
    const verificationPromises: Promise<unknown>[] = [];
    const verificationKeys: string[] = [];

    // Always verify tenant exists
    verificationPromises.push(
      this.prisma.tenant.findUnique({ where: { id: tenantId } }),
    );
    verificationKeys.push('tenant');

    // If pipelineId provided, verify it exists and belongs to tenant
    if (leadData.pipelineId) {
      verificationPromises.push(
        this.prisma.pipeline.findFirst({
          where: { id: leadData.pipelineId, tenantId },
        }),
      );
      verificationKeys.push('pipeline');
    }

    // If stageId provided, verify it exists
    if (leadData.stageId) {
      verificationPromises.push(
        this.prisma.pipelineStage.findFirst({
          where: {
            id: leadData.stageId,
            ...(leadData.pipelineId ? { pipelineId: leadData.pipelineId } : {}),
          },
        }),
      );
      verificationKeys.push('stage');
    }

    // If assignedStaffId provided, verify staff exists
    if (leadData.assignedStaffId) {
      verificationPromises.push(
        this.prisma.staff.findFirst({
          where: { id: leadData.assignedStaffId, tenantId },
        }),
      );
      verificationKeys.push('staff');
    }

    // Execute all verification queries in parallel
    const results = await Promise.all(verificationPromises);

    // Check results
    for (let i = 0; i < verificationKeys.length; i++) {
      const key = verificationKeys[i];
      const result = results[i];

      if (key === 'tenant' && !result) {
        throw new NotFoundException('Tenant not found');
      }
      if (key === 'pipeline' && !result) {
        throw new NotFoundException('Pipeline not found');
      }
      if (key === 'stage') {
        if (!result) {
          throw new NotFoundException('Pipeline stage not found');
        }
        // Auto-assign pipeline if not provided
        if (!leadData.pipelineId) {
          leadData.pipelineId = (result as { pipelineId: string }).pipelineId;
        }
      }
      if (key === 'staff' && !result) {
        throw new NotFoundException('Staff member not found');
      }
    }

    const lead = await this.prisma.lead.create({
      data: {
        tenantId,
        pipelineId: leadData.pipelineId || null,
        stageId: leadData.stageId || null,
        assignedStaffId: leadData.assignedStaffId || null,
        firstName: leadData.firstName || null,
        lastName: leadData.lastName || null,
        email: leadData.email || null,
        phone: leadData.phone || null,
        company: leadData.company || null,
        jobTitle: leadData.jobTitle || null,
        source: leadData.source || null,
        status: leadData.status || 'new',
        score: leadData.score || 0,
        value: leadData.value ? new Prisma.Decimal(leadData.value) : null,
        tags: leadData.tags || [],
        notes: leadData.notes || null,
        nextFollowUpAt: leadData.nextFollowUpAt ? new Date(leadData.nextFollowUpAt) : null,
      },
      include: {
        pipeline: { select: { id: true, name: true } },
        stage: { select: { id: true, name: true, color: true, position: true, probability: true } },
        assignedTo: { select: { id: true, name: true } },
      },
    });

    this.logger.log(`Lead created: ${lead.firstName} ${lead.lastName} (${lead.id})`);

    // Fire webhook event for lead created
    this.webhooksOutbound.onLeadCreated(tenantId, {
      leadId: lead.id,
      firstName: lead.firstName || undefined,
      lastName: lead.lastName || undefined,
      email: lead.email || undefined,
      phone: lead.phone || undefined,
      company: lead.company || undefined,
      source: lead.source || undefined,
      status: lead.status,
      pipelineId: lead.pipelineId || undefined,
      stageId: lead.stageId || undefined,
      stageName: lead.stage?.name || undefined,
    });

    return this.mapToResponse(lead);
  }

  async findAllByTenant(
    tenantId: string,
    page = 1,
    limit = 20,
    filters?: LeadFilterDto,
  ): Promise<LeadListResponse> {
    const skip = (page - 1) * limit;

    const where: Prisma.LeadWhereInput = {
      tenantId,
      ...(filters?.pipelineId && { pipelineId: filters.pipelineId }),
      ...(filters?.stageId && { stageId: filters.stageId }),
      ...(filters?.assignedStaffId && { assignedStaffId: filters.assignedStaffId }),
      ...(filters?.status && { status: filters.status }),
      ...(filters?.source && { source: filters.source }),
      ...(filters?.tag && { tags: { has: filters.tag } }),
      ...(filters?.minScore !== undefined && { score: { gte: filters.minScore } }),
      ...(filters?.maxScore !== undefined && { score: { lte: filters.maxScore } }),
      ...(filters?.createdAfter && { createdAt: { gte: new Date(filters.createdAfter) } }),
      ...(filters?.createdBefore && { createdAt: { lte: new Date(filters.createdBefore) } }),
      ...(filters?.search && {
        OR: [
          { firstName: { contains: filters.search, mode: 'insensitive' } },
          { lastName: { contains: filters.search, mode: 'insensitive' } },
          { email: { contains: filters.search, mode: 'insensitive' } },
          { phone: { contains: filters.search } },
          { company: { contains: filters.search, mode: 'insensitive' } },
        ],
      }),
    };

    const orderBy: Prisma.LeadOrderByWithRelationInput = {};
    const sortBy = filters?.sortBy || 'createdAt';
    const sortOrder = filters?.sortOrder || 'desc';
    orderBy[sortBy] = sortOrder;

    const [leads, total] = await Promise.all([
      this.prisma.lead.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: {
          pipeline: { select: { id: true, name: true } },
          stage: {
            select: { id: true, name: true, color: true, position: true, probability: true },
          },
          assignedTo: { select: { id: true, name: true } },
        },
      }),
      this.prisma.lead.count({ where }),
    ]);

    return {
      data: leads.map((lead) => this.mapToResponse(lead)),
      total,
      page,
      limit,
    };
  }

  async findOne(id: string, tenantId: string): Promise<LeadResponse> {
    const lead = await this.prisma.lead.findFirst({
      where: { id, tenantId },
      include: {
        pipeline: { select: { id: true, name: true } },
        stage: { select: { id: true, name: true, color: true, position: true, probability: true } },
        assignedTo: { select: { id: true, name: true } },
      },
    });

    if (!lead) {
      throw new NotFoundException('Lead not found');
    }

    return this.mapToResponse(lead);
  }

  async update(id: string, tenantId: string, dto: UpdateLeadDto): Promise<LeadResponse> {
    // Build parallel verification queries to reduce round trips
    const verificationPromises: Promise<unknown>[] = [];
    const verificationKeys: string[] = [];

    // Always verify lead exists
    verificationPromises.push(
      this.prisma.lead.findFirst({ where: { id, tenantId } }),
    );
    verificationKeys.push('lead');

    // If pipelineId provided, verify it exists and belongs to tenant
    if (dto.pipelineId) {
      verificationPromises.push(
        this.prisma.pipeline.findFirst({
          where: { id: dto.pipelineId, tenantId },
        }),
      );
      verificationKeys.push('pipeline');
    }

    // If assignedStaffId provided, verify staff exists
    if (dto.assignedStaffId) {
      verificationPromises.push(
        this.prisma.staff.findFirst({
          where: { id: dto.assignedStaffId, tenantId },
        }),
      );
      verificationKeys.push('staff');
    }

    // Execute all verification queries in parallel
    const results = await Promise.all(verificationPromises);

    // Extract existing lead for stage verification
    const leadIndex = verificationKeys.indexOf('lead');
    const existing = results[leadIndex] as {
      id: string;
      pipelineId: string | null;
    } | null;

    if (!existing) {
      throw new NotFoundException('Lead not found');
    }

    // Check other results
    for (let i = 0; i < verificationKeys.length; i++) {
      const key = verificationKeys[i];
      const result = results[i];

      if (key === 'pipeline' && !result) {
        throw new NotFoundException('Pipeline not found');
      }
      if (key === 'staff' && !result) {
        throw new NotFoundException('Staff member not found');
      }
    }

    // Verify stage separately since it depends on the existing lead's pipelineId
    if (dto.stageId) {
      const stage = await this.prisma.pipelineStage.findFirst({
        where: {
          id: dto.stageId,
          pipelineId: dto.pipelineId || existing.pipelineId || undefined,
        },
      });
      if (!stage) {
        throw new NotFoundException('Pipeline stage not found');
      }
    }

    const updateData: Prisma.LeadUpdateInput = {};

    if (dto.pipelineId !== undefined)
      updateData.pipeline = dto.pipelineId
        ? { connect: { id: dto.pipelineId } }
        : { disconnect: true };
    if (dto.stageId !== undefined)
      updateData.stage = dto.stageId ? { connect: { id: dto.stageId } } : { disconnect: true };
    if (dto.assignedStaffId !== undefined)
      updateData.assignedTo = dto.assignedStaffId
        ? { connect: { id: dto.assignedStaffId } }
        : { disconnect: true };
    if (dto.firstName !== undefined) updateData.firstName = dto.firstName;
    if (dto.lastName !== undefined) updateData.lastName = dto.lastName;
    if (dto.email !== undefined) updateData.email = dto.email;
    if (dto.phone !== undefined) updateData.phone = dto.phone;
    if (dto.company !== undefined) updateData.company = dto.company;
    if (dto.jobTitle !== undefined) updateData.jobTitle = dto.jobTitle;
    if (dto.source !== undefined) updateData.source = dto.source;
    if (dto.status !== undefined) updateData.status = dto.status;
    if (dto.score !== undefined) updateData.score = dto.score;
    if (dto.value !== undefined) updateData.value = new Prisma.Decimal(dto.value);
    if (dto.tags !== undefined) updateData.tags = dto.tags;
    if (dto.notes !== undefined) updateData.notes = dto.notes;
    if (dto.lostReason !== undefined) updateData.lostReason = dto.lostReason;
    if (dto.nextFollowUpAt !== undefined) updateData.nextFollowUpAt = new Date(dto.nextFollowUpAt);

    const lead = await this.prisma.lead.update({
      where: { id },
      data: updateData,
      include: {
        pipeline: { select: { id: true, name: true } },
        stage: { select: { id: true, name: true, color: true, position: true, probability: true } },
        assignedTo: { select: { id: true, name: true } },
      },
    });

    this.logger.log(`Lead updated: ${lead.firstName} ${lead.lastName} (${lead.id})`);

    // Fire webhook event for lead updated
    this.webhooksOutbound.onLeadUpdated(tenantId, {
      leadId: lead.id,
      firstName: lead.firstName || undefined,
      lastName: lead.lastName || undefined,
      email: lead.email || undefined,
      phone: lead.phone || undefined,
      company: lead.company || undefined,
      status: lead.status,
    });

    return this.mapToResponse(lead);
  }

  async remove(id: string, tenantId: string): Promise<void> {
    const existing = await this.prisma.lead.findFirst({
      where: { id, tenantId },
    });

    if (!existing) {
      throw new NotFoundException('Lead not found');
    }

    await this.prisma.lead.delete({
      where: { id },
    });

    this.logger.log(`Lead deleted: ${existing.firstName} ${existing.lastName} (${id})`);
  }

  // ==================== STAGE MOVEMENT ====================

  async moveToStage(
    id: string,
    tenantId: string,
    dto: MoveLeadToStageDto,
    staffId?: string,
  ): Promise<LeadResponse> {
    const lead = await this.prisma.lead.findFirst({
      where: { id, tenantId },
      include: { stage: true },
    });

    if (!lead) {
      throw new NotFoundException('Lead not found');
    }

    const newStage = await this.prisma.pipelineStage.findUnique({
      where: { id: dto.stageId },
    });

    if (!newStage) {
      throw new NotFoundException('Stage not found');
    }

    // Verify stage belongs to the same pipeline (or update pipeline)
    if (lead.pipelineId && newStage.pipelineId !== lead.pipelineId) {
      throw new BadRequestException("Stage does not belong to the lead's pipeline");
    }

    const fromStageId = lead.stageId;

    // Update lead stage
    const updatedLead = await this.prisma.lead.update({
      where: { id },
      data: {
        stageId: dto.stageId,
        pipelineId: newStage.pipelineId,
      },
      include: {
        pipeline: { select: { id: true, name: true } },
        stage: { select: { id: true, name: true, color: true, position: true, probability: true } },
        assignedTo: { select: { id: true, name: true } },
      },
    });

    // Log stage change activity
    await this.prisma.leadActivity.create({
      data: {
        leadId: id,
        staffId: staffId || null,
        type: ActivityType.STAGE_CHANGE,
        title: `Moved to ${newStage.name}`,
        content: dto.notes || null,
        fromStageId,
        toStageId: dto.stageId,
      },
    });

    this.logger.log(`Lead ${id} moved from stage ${fromStageId} to ${dto.stageId}`);

    // Fire webhook event for lead stage changed
    this.webhooksOutbound.onLeadStageChanged(tenantId, {
      leadId: id,
      firstName: updatedLead.firstName || undefined,
      lastName: updatedLead.lastName || undefined,
      fromStageId: fromStageId || undefined,
      fromStageName: lead.stage?.name || undefined,
      toStageId: dto.stageId,
      toStageName: newStage.name,
      pipelineId: updatedLead.pipelineId || undefined,
      pipelineName: updatedLead.pipeline?.name || undefined,
    });

    return this.mapToResponse(updatedLead);
  }

  // ==================== ASSIGNMENT ====================

  async assignToStaff(
    id: string,
    tenantId: string,
    dto: AssignLeadDto,
    assignedByStaffId?: string,
  ): Promise<LeadResponse> {
    const lead = await this.prisma.lead.findFirst({
      where: { id, tenantId },
    });

    if (!lead) {
      throw new NotFoundException('Lead not found');
    }

    const staff = await this.prisma.staff.findFirst({
      where: { id: dto.staffId, tenantId },
    });

    if (!staff) {
      throw new NotFoundException('Staff member not found');
    }

    const updatedLead = await this.prisma.lead.update({
      where: { id },
      data: { assignedStaffId: dto.staffId },
      include: {
        pipeline: { select: { id: true, name: true } },
        stage: { select: { id: true, name: true, color: true, position: true, probability: true } },
        assignedTo: { select: { id: true, name: true } },
      },
    });

    // Log assignment activity
    await this.prisma.leadActivity.create({
      data: {
        leadId: id,
        staffId: assignedByStaffId || null,
        type: ActivityType.NOTE,
        title: `Assigned to ${staff.name}`,
        content: dto.notes || null,
      },
    });

    this.logger.log(`Lead ${id} assigned to ${staff.name} (${dto.staffId})`);

    return this.mapToResponse(updatedLead);
  }

  // ==================== CONVERSION ====================

  async convertToCustomer(
    id: string,
    tenantId: string,
    dto: ConvertLeadDto,
  ): Promise<{ lead: LeadResponse; customerId?: string }> {
    const lead = await this.prisma.lead.findFirst({
      where: { id, tenantId },
    });

    if (!lead) {
      throw new NotFoundException('Lead not found');
    }

    if (lead.customerId) {
      throw new BadRequestException('Lead has already been converted');
    }

    let customerId: string | undefined;

    // Create customer if requested
    if (dto.createCustomer) {
      // Check for existing customer with same email or phone
      if (lead.email || lead.phone) {
        const existingCustomer = await this.prisma.customer.findFirst({
          where: {
            tenantId,
            OR: [
              ...(lead.email ? [{ email: lead.email }] : []),
              ...(lead.phone ? [{ phone: lead.phone }] : []),
            ],
          },
        });

        if (existingCustomer) {
          customerId = existingCustomer.id;
        }
      }

      if (!customerId) {
        const customer = await this.prisma.customer.create({
          data: {
            tenantId,
            name: `${lead.firstName || ''} ${lead.lastName || ''}`.trim() || null,
            email: lead.email,
            phone: lead.phone,
            tags: lead.tags,
          },
        });
        customerId = customer.id;
        this.logger.log(`Customer created from lead: ${customer.id}`);
      }
    }

    // Update lead status and mark as converted
    const updatedLead = await this.prisma.lead.update({
      where: { id },
      data: {
        status: LeadStatus.WON,
        customerId: customerId || null,
        convertedAt: new Date(),
      },
      include: {
        pipeline: { select: { id: true, name: true } },
        stage: { select: { id: true, name: true, color: true, position: true, probability: true } },
        assignedTo: { select: { id: true, name: true } },
      },
    });

    // Log conversion activity
    await this.prisma.leadActivity.create({
      data: {
        leadId: id,
        type: ActivityType.NOTE,
        title: 'Lead converted to customer',
        content: dto.notes || (customerId ? `Customer ID: ${customerId}` : null),
      },
    });

    this.logger.log(`Lead ${id} converted to customer ${customerId || '(no customer created)'}`);

    return { lead: this.mapToResponse(updatedLead), customerId };
  }

  // ==================== ACTIVITIES ====================

  async getActivities(
    leadId: string,
    tenantId: string,
    page = 1,
    limit = 20,
  ): Promise<{ data: LeadActivityResponse[]; total: number; page: number; limit: number }> {
    // Verify lead exists and belongs to tenant
    const lead = await this.prisma.lead.findFirst({
      where: { id: leadId, tenantId },
    });

    if (!lead) {
      throw new NotFoundException('Lead not found');
    }

    const skip = (page - 1) * limit;

    const [activities, total] = await Promise.all([
      this.prisma.leadActivity.findMany({
        where: { leadId },
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.leadActivity.count({ where: { leadId } }),
    ]);

    return {
      data: activities.map((a) => this.mapActivityToResponse(a)),
      total,
      page,
      limit,
    };
  }

  async addActivity(
    leadId: string,
    tenantId: string,
    dto: CreateLeadActivityDto,
    staffId?: string,
  ): Promise<LeadActivityResponse> {
    // Verify lead exists and belongs to tenant
    const lead = await this.prisma.lead.findFirst({
      where: { id: leadId, tenantId },
    });

    if (!lead) {
      throw new NotFoundException('Lead not found');
    }

    const activity = await this.prisma.leadActivity.create({
      data: {
        leadId,
        staffId: staffId || null,
        type: dto.type,
        title: dto.title || null,
        content: dto.content || null,
      },
    });

    // Update last contacted at if relevant activity type
    if (
      [ActivityType.CALL, ActivityType.EMAIL, ActivityType.MEETING].includes(
        dto.type as ActivityType,
      )
    ) {
      await this.prisma.lead.update({
        where: { id: leadId },
        data: { lastContactedAt: new Date() },
      });
    }

    this.logger.log(`Activity added to lead ${leadId}: ${dto.type}`);

    return this.mapActivityToResponse(activity);
  }

  // ==================== SCORING ====================

  async updateScore(id: string, tenantId: string, score: number): Promise<LeadResponse> {
    if (score < 0 || score > 100) {
      throw new BadRequestException('Score must be between 0 and 100');
    }

    const lead = await this.prisma.lead.findFirst({
      where: { id, tenantId },
    });

    if (!lead) {
      throw new NotFoundException('Lead not found');
    }

    const updatedLead = await this.prisma.lead.update({
      where: { id },
      data: { score },
      include: {
        pipeline: { select: { id: true, name: true } },
        stage: { select: { id: true, name: true, color: true, position: true, probability: true } },
        assignedTo: { select: { id: true, name: true } },
      },
    });

    this.logger.log(`Lead ${id} score updated to ${score}`);

    return this.mapToResponse(updatedLead);
  }

  // ==================== BULK OPERATIONS ====================

  /**
   * Bulk update leads with transaction support.
   * If any lead fails validation, the entire batch is rolled back.
   * Returns detailed results showing which items would have succeeded/failed.
   */
  async bulkUpdate(tenantId: string, dto: BulkUpdateLeadsDto): Promise<BulkOperationResponse> {
    const result: BulkOperationResponse = {
      success: 0,
      failed: 0,
      errors: [],
    };

    // Pre-validate: Check all leads exist and validate foreign keys before starting transaction
    const validationErrors: Array<{ id: string; error: string }> = [];
    const existingLeads: Array<{ id: string; tags: string[] }> = [];

    // Build parallel verification queries for foreign keys and all leads
    const verificationPromises: Promise<unknown>[] = [];
    const verificationKeys: string[] = [];

    // Validate stageId if provided
    if (dto.stageId !== undefined) {
      verificationPromises.push(
        this.prisma.pipelineStage.findUnique({ where: { id: dto.stageId } }),
      );
      verificationKeys.push('stage');
    }

    // Validate assignedStaffId if provided
    if (dto.assignedStaffId !== undefined) {
      verificationPromises.push(
        this.prisma.staff.findFirst({ where: { id: dto.assignedStaffId, tenantId } }),
      );
      verificationKeys.push('staff');
    }

    // Batch fetch all leads in one query instead of N individual queries
    verificationPromises.push(
      this.prisma.lead.findMany({
        where: {
          id: { in: dto.ids },
          tenantId,
        },
        select: { id: true, tags: true },
      }),
    );
    verificationKeys.push('leads');

    // Execute all verification queries in parallel
    const verificationResults = await Promise.all(verificationPromises);

    // Check foreign key results
    for (let i = 0; i < verificationKeys.length; i++) {
      const key = verificationKeys[i];
      const verificationResult = verificationResults[i];

      if (key === 'stage' && !verificationResult) {
        result.failed = dto.ids.length;
        result.errors.push({
          id: dto.ids[0],
          error: 'Pipeline stage not found',
        });
        this.logger.warn(`Bulk update validation failed: Stage ${dto.stageId} not found`);
        return result;
      }
      if (key === 'staff' && !verificationResult) {
        result.failed = dto.ids.length;
        result.errors.push({
          id: dto.ids[0],
          error: 'Staff member not found',
        });
        this.logger.warn(`Bulk update validation failed: Staff ${dto.assignedStaffId} not found`);
        return result;
      }
    }

    // Extract leads from batch query result
    const leadsIndex = verificationKeys.indexOf('leads');
    existingLeads.push(
      ...(verificationResults[leadsIndex] as Array<{ id: string; tags: string[] }>),
    );

    // Create a set for quick lookup and identify missing IDs
    const leadMap = new Map(existingLeads.map((l) => [l.id, l]));

    for (const id of dto.ids) {
      if (!leadMap.has(id)) {
        validationErrors.push({ id, error: 'Lead not found' });
      }
    }

    // If any validation errors, fail the entire batch
    if (validationErrors.length > 0) {
      result.failed = dto.ids.length;
      result.errors = validationErrors;
      this.logger.warn(`Bulk update validation failed: ${validationErrors.length} leads not found`);
      return result;
    }

    // Execute all updates in a single transaction
    try {
      await this.prisma.$transaction(async (tx) => {
        for (const existing of existingLeads) {
          let tags = existing.tags;

          if (dto.addTags && dto.addTags.length > 0) {
            tags = [...new Set([...tags, ...dto.addTags])];
          }

          if (dto.removeTags && dto.removeTags.length > 0) {
            tags = tags.filter((t) => !dto.removeTags!.includes(t));
          }

          const updateData: Prisma.LeadUpdateInput = { tags };

          if (dto.stageId !== undefined) updateData.stage = { connect: { id: dto.stageId } };
          if (dto.assignedStaffId !== undefined)
            updateData.assignedTo = { connect: { id: dto.assignedStaffId } };
          if (dto.status !== undefined) updateData.status = dto.status;

          await tx.lead.update({
            where: { id: existing.id },
            data: updateData,
          });
        }
      });

      result.success = existingLeads.length;
      this.logger.log(`Bulk update: ${result.success} leads updated successfully`);
    } catch (error) {
      // Transaction failed - all operations rolled back
      result.failed = dto.ids.length;
      result.errors.push({
        id: dto.ids[0],
        error: `Transaction failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      });
      this.logger.error(`Bulk update transaction failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

    return result;
  }

  /**
   * Bulk delete leads with transaction support.
   * If any lead fails validation, the entire batch is rolled back.
   * Returns detailed results showing which items would have succeeded/failed.
   */
  async bulkDelete(tenantId: string, dto: BulkDeleteLeadsDto): Promise<BulkOperationResponse> {
    const result: BulkOperationResponse = {
      success: 0,
      failed: 0,
      errors: [],
    };

    // Batch fetch all leads in one query instead of N individual queries
    const existingLeads = await this.prisma.lead.findMany({
      where: {
        id: { in: dto.ids },
        tenantId,
      },
      select: { id: true },
    });

    // Create a set for quick lookup and identify missing IDs
    const existingIds = new Set(existingLeads.map((l) => l.id));
    const existingLeadIds = Array.from(existingIds);
    const validationErrors: Array<{ id: string; error: string }> = [];

    for (const id of dto.ids) {
      if (!existingIds.has(id)) {
        validationErrors.push({ id, error: 'Lead not found' });
      }
    }

    // If any validation errors, fail the entire batch
    if (validationErrors.length > 0) {
      result.failed = dto.ids.length;
      result.errors = validationErrors;
      this.logger.warn(`Bulk delete validation failed: ${validationErrors.length} leads not found`);
      return result;
    }

    // Execute all deletes in a single transaction
    try {
      await this.prisma.$transaction(async (tx) => {
        for (const id of existingLeadIds) {
          // First delete related activities to avoid foreign key constraints
          await tx.leadActivity.deleteMany({
            where: { leadId: id },
          });

          await tx.lead.delete({
            where: { id },
          });
        }
      });

      result.success = existingLeadIds.length;
      this.logger.log(`Bulk delete: ${result.success} leads deleted successfully`);
    } catch (error) {
      // Transaction failed - all operations rolled back
      result.failed = dto.ids.length;
      result.errors.push({
        id: dto.ids[0],
        error: `Transaction failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      });
      this.logger.error(`Bulk delete transaction failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

    return result;
  }

  // ==================== STATISTICS ====================

  async getStats(tenantId: string, pipelineId?: string): Promise<LeadStatsResponse> {
    const where: Prisma.LeadWhereInput = {
      tenantId,
      ...(pipelineId && { pipelineId }),
    };

    // Get total count
    const total = await this.prisma.lead.count({ where });

    // Get leads for aggregation
    const leads = await this.prisma.lead.findMany({
      where,
      select: {
        status: true,
        stageId: true,
        source: true,
        score: true,
        value: true,
        stage: { select: { id: true, name: true } },
      },
    });

    // Calculate by status
    const byStatus: Record<string, number> = {};
    leads.forEach((lead) => {
      byStatus[lead.status] = (byStatus[lead.status] || 0) + 1;
    });

    // Calculate by stage
    const stageMap = new Map<string, { name: string; count: number; value: number }>();
    leads.forEach((lead) => {
      if (lead.stageId && lead.stage) {
        const existing = stageMap.get(lead.stageId) || {
          name: lead.stage.name,
          count: 0,
          value: 0,
        };
        existing.count++;
        existing.value += lead.value ? Number(lead.value) : 0;
        stageMap.set(lead.stageId, existing);
      }
    });
    const byStage = Array.from(stageMap.entries()).map(([stageId, data]) => ({
      stageId,
      stageName: data.name,
      count: data.count,
      value: data.value,
    }));

    // Calculate by source
    const bySource: Record<string, number> = {};
    leads.forEach((lead) => {
      if (lead.source) {
        bySource[lead.source] = (bySource[lead.source] || 0) + 1;
      }
    });

    // Calculate averages and totals
    const avgScore =
      leads.length > 0 ? leads.reduce((sum, l) => sum + l.score, 0) / leads.length : 0;

    const totalValue = leads.reduce((sum, l) => sum + (l.value ? Number(l.value) : 0), 0);

    const wonLeads = leads.filter((l) => l.status === LeadStatus.WON);
    const wonValue = wonLeads.reduce((sum, l) => sum + (l.value ? Number(l.value) : 0), 0);

    const lostLeads = leads.filter((l) => l.status === LeadStatus.LOST);
    const lostValue = lostLeads.reduce((sum, l) => sum + (l.value ? Number(l.value) : 0), 0);

    const closedLeads = wonLeads.length + lostLeads.length;
    const conversionRate = closedLeads > 0 ? (wonLeads.length / closedLeads) * 100 : 0;

    return {
      total,
      byStatus,
      byStage,
      bySource,
      avgScore: Math.round(avgScore * 100) / 100,
      totalValue,
      wonValue,
      lostValue,
      conversionRate: Math.round(conversionRate * 100) / 100,
    };
  }

  // ==================== HELPER METHODS ====================

  private mapToResponse(lead: {
    id: string;
    tenantId: string;
    pipelineId: string | null;
    stageId: string | null;
    assignedStaffId: string | null;
    customerId: string | null;
    firstName: string | null;
    lastName: string | null;
    email: string | null;
    phone: string | null;
    company: string | null;
    jobTitle: string | null;
    source: string | null;
    status: string;
    score: number;
    value: Prisma.Decimal | null;
    tags: string[];
    notes: string | null;
    lostReason: string | null;
    convertedAt: Date | null;
    lastContactedAt: Date | null;
    nextFollowUpAt: Date | null;
    metadata: Prisma.JsonValue;
    createdAt: Date;
    updatedAt: Date;
    pipeline?: { id: string; name: string } | null;
    stage?: {
      id: string;
      name: string;
      color: string | null;
      position: number;
      probability: number;
    } | null;
    assignedTo?: { id: string; name: string } | null;
  }): LeadResponse {
    return {
      id: lead.id,
      tenantId: lead.tenantId,
      pipelineId: lead.pipelineId,
      stageId: lead.stageId,
      assignedStaffId: lead.assignedStaffId,
      customerId: lead.customerId,
      firstName: lead.firstName,
      lastName: lead.lastName,
      email: lead.email,
      phone: lead.phone,
      company: lead.company,
      jobTitle: lead.jobTitle,
      source: lead.source,
      status: lead.status,
      score: lead.score,
      value: lead.value ? Number(lead.value) : null,
      tags: lead.tags,
      notes: lead.notes,
      lostReason: lead.lostReason,
      convertedAt: lead.convertedAt,
      lastContactedAt: lead.lastContactedAt,
      nextFollowUpAt: lead.nextFollowUpAt,
      metadata: lead.metadata as Record<string, unknown>,
      createdAt: lead.createdAt,
      updatedAt: lead.updatedAt,
      pipeline: lead.pipeline || null,
      stage: lead.stage || null,
      assignedTo: lead.assignedTo || null,
    };
  }

  private mapActivityToResponse(activity: {
    id: string;
    leadId: string;
    staffId: string | null;
    type: string;
    title: string | null;
    content: string | null;
    fromStageId: string | null;
    toStageId: string | null;
    metadata: Prisma.JsonValue;
    createdAt: Date;
  }): LeadActivityResponse {
    return {
      id: activity.id,
      leadId: activity.leadId,
      staffId: activity.staffId,
      type: activity.type,
      title: activity.title,
      content: activity.content,
      fromStageId: activity.fromStageId,
      toStageId: activity.toStageId,
      metadata: activity.metadata as Record<string, unknown>,
      createdAt: activity.createdAt,
    };
  }
}
