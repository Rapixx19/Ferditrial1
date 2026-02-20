import 'reflect-metadata';
import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service.js';
import {
  CreatePipelineDto,
  UpdatePipelineDto,
  CreateStageDto,
  UpdateStageDto,
  ReorderStagesDto,
  PipelineResponse,
  PipelineListResponse,
  StageResponse,
  PipelineWithStatsResponse,
  StageLeadsResponse,
} from './dto/pipeline.dto.js';

@Injectable()
export class PipelinesService {
  private readonly logger = new Logger(PipelinesService.name);

  constructor(private readonly prisma: PrismaService) {}

  // ==================== PIPELINE CRUD ====================

  async create(dto: CreatePipelineDto & { tenantId: string }): Promise<PipelineResponse> {
    const { tenantId, stages, ...pipelineData } = dto;

    // Verify tenant exists
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
    });
    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    // If setting as default, unset any existing default
    if (pipelineData.isDefault) {
      await this.prisma.pipeline.updateMany({
        where: { tenantId, isDefault: true },
        data: { isDefault: false },
      });
    }

    // Create pipeline with stages in a transaction
    const pipeline = await this.prisma.$transaction(async (tx) => {
      const newPipeline = await tx.pipeline.create({
        data: {
          tenantId,
          name: pipelineData.name,
          description: pipelineData.description || null,
          isDefault: pipelineData.isDefault || false,
        },
      });

      // Create stages if provided
      if (stages && stages.length > 0) {
        const stageData = stages.map((stage, index) => ({
          pipelineId: newPipeline.id,
          name: stage.name,
          description: stage.description || null,
          color: stage.color || null,
          position: stage.position ?? index,
          probability: stage.probability ?? 0,
        }));

        await tx.pipelineStage.createMany({
          data: stageData,
        });
      }

      // Fetch the complete pipeline with stages
      return tx.pipeline.findUnique({
        where: { id: newPipeline.id },
        include: {
          stages: {
            orderBy: { position: 'asc' },
          },
        },
      });
    });

    if (!pipeline) {
      throw new Error('Failed to create pipeline');
    }

    this.logger.log(`Pipeline created: ${pipeline.name} (${pipeline.id})`);

    return this.mapToResponse(pipeline);
  }

  async findAllByTenant(
    tenantId: string,
    page = 1,
    limit = 20,
    includeInactive = false,
  ): Promise<PipelineListResponse> {
    const skip = (page - 1) * limit;

    const where: Prisma.PipelineWhereInput = {
      tenantId,
      ...(includeInactive ? {} : { active: true }),
    };

    const [pipelines, total] = await Promise.all([
      this.prisma.pipeline.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
        include: {
          stages: {
            where: { active: true },
            orderBy: { position: 'asc' },
          },
        },
      }),
      this.prisma.pipeline.count({ where }),
    ]);

    return {
      data: pipelines.map((p) => this.mapToResponse(p)),
      total,
      page,
      limit,
    };
  }

  async findOne(id: string, tenantId: string): Promise<PipelineResponse> {
    const pipeline = await this.prisma.pipeline.findFirst({
      where: { id, tenantId },
      include: {
        stages: {
          orderBy: { position: 'asc' },
        },
      },
    });

    if (!pipeline) {
      throw new NotFoundException('Pipeline not found');
    }

    return this.mapToResponse(pipeline);
  }

  async findDefault(tenantId: string): Promise<PipelineResponse | null> {
    const pipeline = await this.prisma.pipeline.findFirst({
      where: { tenantId, isDefault: true, active: true },
      include: {
        stages: {
          where: { active: true },
          orderBy: { position: 'asc' },
        },
      },
    });

    return pipeline ? this.mapToResponse(pipeline) : null;
  }

  async update(id: string, tenantId: string, dto: UpdatePipelineDto): Promise<PipelineResponse> {
    const existing = await this.prisma.pipeline.findFirst({
      where: { id, tenantId },
    });

    if (!existing) {
      throw new NotFoundException('Pipeline not found');
    }

    // If setting as default, unset any existing default
    if (dto.isDefault) {
      await this.prisma.pipeline.updateMany({
        where: { tenantId, isDefault: true, NOT: { id } },
        data: { isDefault: false },
      });
    }

    const updateData: Prisma.PipelineUpdateInput = {};

    if (dto.name !== undefined) updateData.name = dto.name;
    if (dto.description !== undefined) updateData.description = dto.description;
    if (dto.isDefault !== undefined) updateData.isDefault = dto.isDefault;
    if (dto.active !== undefined) updateData.active = dto.active;

    const pipeline = await this.prisma.pipeline.update({
      where: { id },
      data: updateData,
      include: {
        stages: {
          orderBy: { position: 'asc' },
        },
      },
    });

    this.logger.log(`Pipeline updated: ${pipeline.name} (${pipeline.id})`);

    return this.mapToResponse(pipeline);
  }

  async remove(id: string, tenantId: string): Promise<void> {
    const existing = await this.prisma.pipeline.findFirst({
      where: { id, tenantId },
      include: {
        leads: { select: { id: true }, take: 1 },
      },
    });

    if (!existing) {
      throw new NotFoundException('Pipeline not found');
    }

    // Prevent deletion if pipeline has leads
    if (existing.leads.length > 0) {
      throw new BadRequestException(
        'Cannot delete pipeline with existing leads. Move or delete leads first.',
      );
    }

    await this.prisma.pipeline.delete({
      where: { id },
    });

    this.logger.log(`Pipeline deleted: ${existing.name} (${id})`);
  }

  async getWithStats(id: string, tenantId: string): Promise<PipelineWithStatsResponse> {
    const pipeline = await this.prisma.pipeline.findFirst({
      where: { id, tenantId },
      include: {
        stages: {
          where: { active: true },
          orderBy: { position: 'asc' },
          include: {
            leads: {
              select: {
                id: true,
                value: true,
              },
            },
          },
        },
      },
    });

    if (!pipeline) {
      throw new NotFoundException('Pipeline not found');
    }

    // Calculate stats
    let totalLeads = 0;
    let totalValue = 0;
    const stageStats = pipeline.stages.map((stage) => {
      const leadCount = stage.leads.length;
      const stageValue = stage.leads.reduce(
        (sum, lead) => sum + (lead.value ? Number(lead.value) : 0),
        0,
      );

      totalLeads += leadCount;
      totalValue += stageValue;

      return {
        stageId: stage.id,
        stageName: stage.name,
        leadCount,
        totalValue: stageValue,
      };
    });

    return {
      ...this.mapToResponse(pipeline),
      totalLeads,
      totalValue,
      stageStats,
    };
  }

  // ==================== STAGE CRUD ====================

  async addStage(
    pipelineId: string,
    tenantId: string,
    dto: CreateStageDto,
  ): Promise<StageResponse> {
    const pipeline = await this.prisma.pipeline.findFirst({
      where: { id: pipelineId, tenantId },
    });

    if (!pipeline) {
      throw new NotFoundException('Pipeline not found');
    }

    // Get the highest position in the pipeline
    const maxPosition = await this.prisma.pipelineStage.aggregate({
      where: { pipelineId },
      _max: { position: true },
    });

    const position = dto.position ?? (maxPosition._max.position ?? -1) + 1;

    // Shift positions if inserting in the middle
    if (dto.position !== undefined) {
      await this.prisma.pipelineStage.updateMany({
        where: {
          pipelineId,
          position: { gte: position },
        },
        data: {
          position: { increment: 1 },
        },
      });
    }

    const stage = await this.prisma.pipelineStage.create({
      data: {
        pipelineId,
        name: dto.name,
        description: dto.description || null,
        color: dto.color || null,
        position,
        probability: dto.probability ?? 0,
      },
    });

    this.logger.log(`Stage added to pipeline ${pipelineId}: ${stage.name} (${stage.id})`);

    return this.mapStageToResponse(stage);
  }

  async updateStage(
    pipelineId: string,
    stageId: string,
    tenantId: string,
    dto: UpdateStageDto,
  ): Promise<StageResponse> {
    // Verify pipeline belongs to tenant
    const pipeline = await this.prisma.pipeline.findFirst({
      where: { id: pipelineId, tenantId },
    });

    if (!pipeline) {
      throw new NotFoundException('Pipeline not found');
    }

    const existing = await this.prisma.pipelineStage.findFirst({
      where: { id: stageId, pipelineId },
    });

    if (!existing) {
      throw new NotFoundException('Stage not found');
    }

    const updateData: Prisma.PipelineStageUpdateInput = {};

    if (dto.name !== undefined) updateData.name = dto.name;
    if (dto.description !== undefined) updateData.description = dto.description;
    if (dto.color !== undefined) updateData.color = dto.color;
    if (dto.probability !== undefined) updateData.probability = dto.probability;
    if (dto.active !== undefined) updateData.active = dto.active;

    const stage = await this.prisma.pipelineStage.update({
      where: { id: stageId },
      data: updateData,
    });

    this.logger.log(`Stage updated: ${stage.name} (${stage.id})`);

    return this.mapStageToResponse(stage);
  }

  async removeStage(pipelineId: string, stageId: string, tenantId: string): Promise<void> {
    // Verify pipeline belongs to tenant
    const pipeline = await this.prisma.pipeline.findFirst({
      where: { id: pipelineId, tenantId },
    });

    if (!pipeline) {
      throw new NotFoundException('Pipeline not found');
    }

    const stage = await this.prisma.pipelineStage.findFirst({
      where: { id: stageId, pipelineId },
      include: {
        leads: { select: { id: true }, take: 1 },
      },
    });

    if (!stage) {
      throw new NotFoundException('Stage not found');
    }

    // Prevent deletion if stage has leads
    if (stage.leads.length > 0) {
      throw new BadRequestException('Cannot delete stage with existing leads. Move leads first.');
    }

    await this.prisma.$transaction(async (tx) => {
      // Delete the stage
      await tx.pipelineStage.delete({
        where: { id: stageId },
      });

      // Reorder remaining stages
      await tx.pipelineStage.updateMany({
        where: {
          pipelineId,
          position: { gt: stage.position },
        },
        data: {
          position: { decrement: 1 },
        },
      });
    });

    this.logger.log(`Stage deleted from pipeline ${pipelineId}: ${stage.name} (${stageId})`);
  }

  async reorderStages(
    pipelineId: string,
    tenantId: string,
    dto: ReorderStagesDto,
  ): Promise<StageResponse[]> {
    // Verify pipeline belongs to tenant
    const pipeline = await this.prisma.pipeline.findFirst({
      where: { id: pipelineId, tenantId },
      include: {
        stages: true,
      },
    });

    if (!pipeline) {
      throw new NotFoundException('Pipeline not found');
    }

    // Verify all stage IDs belong to the pipeline
    const stageIds = new Set(pipeline.stages.map((s) => s.id));
    for (const stageId of dto.stageIds) {
      if (!stageIds.has(stageId)) {
        throw new BadRequestException(`Stage ${stageId} does not belong to this pipeline`);
      }
    }

    // Update positions in a transaction
    await this.prisma.$transaction(
      dto.stageIds.map((stageId, index) =>
        this.prisma.pipelineStage.update({
          where: { id: stageId },
          data: { position: index },
        }),
      ),
    );

    // Fetch updated stages
    const stages = await this.prisma.pipelineStage.findMany({
      where: { pipelineId },
      orderBy: { position: 'asc' },
    });

    this.logger.log(`Stages reordered for pipeline ${pipelineId}`);

    return stages.map((s) => this.mapStageToResponse(s));
  }

  // ==================== LEADS BY STAGE ====================

  async getLeadsByStage(
    pipelineId: string,
    stageId: string,
    tenantId: string,
    page = 1,
    limit = 20,
  ): Promise<StageLeadsResponse> {
    // Verify pipeline belongs to tenant
    const pipeline = await this.prisma.pipeline.findFirst({
      where: { id: pipelineId, tenantId },
    });

    if (!pipeline) {
      throw new NotFoundException('Pipeline not found');
    }

    const stage = await this.prisma.pipelineStage.findFirst({
      where: { id: stageId, pipelineId },
    });

    if (!stage) {
      throw new NotFoundException('Stage not found');
    }

    const skip = (page - 1) * limit;

    const [leads, total] = await Promise.all([
      this.prisma.lead.findMany({
        where: { stageId, tenantId },
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          company: true,
          value: true,
          score: true,
          createdAt: true,
        },
      }),
      this.prisma.lead.count({ where: { stageId, tenantId } }),
    ]);

    return {
      stage: this.mapStageToResponse(stage),
      leads: leads.map((lead) => ({
        id: lead.id,
        firstName: lead.firstName,
        lastName: lead.lastName,
        email: lead.email,
        company: lead.company,
        value: lead.value ? Number(lead.value) : null,
        score: lead.score,
        createdAt: lead.createdAt,
      })),
      total,
      page,
      limit,
    };
  }

  // ==================== DEFAULT PIPELINE ====================

  async setDefault(id: string, tenantId: string): Promise<PipelineResponse> {
    const existing = await this.prisma.pipeline.findFirst({
      where: { id, tenantId },
    });

    if (!existing) {
      throw new NotFoundException('Pipeline not found');
    }

    // Unset any existing default
    await this.prisma.pipeline.updateMany({
      where: { tenantId, isDefault: true },
      data: { isDefault: false },
    });

    // Set this pipeline as default
    const pipeline = await this.prisma.pipeline.update({
      where: { id },
      data: { isDefault: true },
      include: {
        stages: {
          orderBy: { position: 'asc' },
        },
      },
    });

    this.logger.log(`Pipeline ${id} set as default for tenant ${tenantId}`);

    return this.mapToResponse(pipeline);
  }

  // ==================== HELPER METHODS ====================

  private mapToResponse(pipeline: {
    id: string;
    tenantId: string;
    name: string;
    description: string | null;
    isDefault: boolean;
    active: boolean;
    createdAt: Date;
    updatedAt: Date;
    stages?: Array<{
      id: string;
      pipelineId: string;
      name: string;
      description: string | null;
      color: string | null;
      position: number;
      probability: number;
      active: boolean;
      createdAt: Date;
      updatedAt: Date;
    }>;
  }): PipelineResponse {
    return {
      id: pipeline.id,
      tenantId: pipeline.tenantId,
      name: pipeline.name,
      description: pipeline.description,
      isDefault: pipeline.isDefault,
      active: pipeline.active,
      createdAt: pipeline.createdAt,
      updatedAt: pipeline.updatedAt,
      stages: pipeline.stages?.map((s) => this.mapStageToResponse(s)),
    };
  }

  private mapStageToResponse(stage: {
    id: string;
    pipelineId: string;
    name: string;
    description: string | null;
    color: string | null;
    position: number;
    probability: number;
    active: boolean;
    createdAt: Date;
    updatedAt: Date;
  }): StageResponse {
    return {
      id: stage.id,
      pipelineId: stage.pipelineId,
      name: stage.name,
      description: stage.description,
      color: stage.color,
      position: stage.position,
      probability: stage.probability,
      active: stage.active,
      createdAt: stage.createdAt,
      updatedAt: stage.updatedAt,
    };
  }
}
