import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service.js';
import {
  CreateInteractionDto,
  UpdateInteractionDto,
  InteractionResponse,
  InteractionDetailResponse,
  InteractionListResponse,
  InteractionStatsResponse,
} from './dto/interaction.dto.js';

@Injectable()
export class InteractionsService {
  private readonly logger = new Logger(InteractionsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async create(tenantId: string, dto: CreateInteractionDto): Promise<InteractionResponse> {
    // Validate customer if provided
    if (dto.customerId) {
      const customer = await this.prisma.customer.findFirst({
        where: { id: dto.customerId, tenantId },
      });
      if (!customer) {
        throw new NotFoundException('Customer not found');
      }
    }

    // Validate escalatedTo staff if provided
    if (dto.escalatedTo) {
      const staff = await this.prisma.staff.findFirst({
        where: { id: dto.escalatedTo, tenantId },
      });
      if (!staff) {
        throw new NotFoundException('Staff member not found');
      }
    }

    const interaction = await this.prisma.interaction.create({
      data: {
        tenantId,
        customerId: dto.customerId || null,
        type: dto.type,
        direction: dto.direction || null,
        status: dto.status || 'active',
        intent: dto.intent || null,
        sentiment: dto.sentiment || null,
        escalated: dto.escalated ?? false,
        escalatedTo: dto.escalatedTo || null,
        summary: dto.summary || null,
        metadata: (dto.metadata || {}) as Prisma.InputJsonValue,
      },
    });

    this.logger.log(`Interaction created: ${interaction.id} type=${dto.type}`);
    return this.mapToResponse(interaction);
  }

  async findAll(
    tenantId: string,
    page = 1,
    limit = 20,
    customerId?: string,
    type?: string,
    status?: string,
    escalated?: boolean,
    startDate?: string,
    endDate?: string,
  ): Promise<InteractionListResponse> {
    const skip = (page - 1) * limit;

    const where: Prisma.InteractionWhereInput = {
      tenantId,
      ...(customerId && { customerId }),
      ...(type && { type }),
      ...(status && { status }),
      ...(escalated !== undefined && { escalated }),
    };

    if (startDate || endDate) {
      where.createdAt = {
        ...(startDate && { gte: new Date(startDate) }),
        ...(endDate && { lte: new Date(endDate) }),
      };
    }

    const [interactions, total] = await Promise.all([
      this.prisma.interaction.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.interaction.count({ where }),
    ]);

    return {
      data: interactions.map(this.mapToResponse),
      total,
      page,
      limit,
    };
  }

  async findOne(id: string, tenantId: string): Promise<InteractionDetailResponse> {
    const interaction = await this.prisma.interaction.findFirst({
      where: { id, tenantId },
      include: {
        calls: {
          select: {
            id: true,
            twilioCallSid: true,
            vapiCallId: true,
            durationSeconds: true,
            outcome: true,
          },
        },
        messages: {
          select: {
            id: true,
            channel: true,
            direction: true,
            content: true,
            status: true,
          },
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!interaction) {
      throw new NotFoundException('Interaction not found');
    }

    return {
      ...this.mapToResponse(interaction),
      calls: interaction.calls,
      messages: interaction.messages,
    };
  }

  async findByCustomer(
    tenantId: string,
    customerId: string,
    page = 1,
    limit = 20,
  ): Promise<InteractionListResponse> {
    const skip = (page - 1) * limit;

    const where: Prisma.InteractionWhereInput = {
      tenantId,
      customerId,
    };

    const [interactions, total] = await Promise.all([
      this.prisma.interaction.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.interaction.count({ where }),
    ]);

    return {
      data: interactions.map(this.mapToResponse),
      total,
      page,
      limit,
    };
  }

  async getEscalated(tenantId: string, page = 1, limit = 20): Promise<InteractionListResponse> {
    const skip = (page - 1) * limit;

    const where: Prisma.InteractionWhereInput = {
      tenantId,
      escalated: true,
      completedAt: null,
    };

    const [interactions, total] = await Promise.all([
      this.prisma.interaction.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.interaction.count({ where }),
    ]);

    return {
      data: interactions.map(this.mapToResponse),
      total,
      page,
      limit,
    };
  }

  async update(
    id: string,
    tenantId: string,
    dto: UpdateInteractionDto,
  ): Promise<InteractionResponse> {
    const existing = await this.prisma.interaction.findFirst({
      where: { id, tenantId },
    });

    if (!existing) {
      throw new NotFoundException('Interaction not found');
    }

    // Validate escalatedTo staff if provided
    if (dto.escalatedTo) {
      const staff = await this.prisma.staff.findFirst({
        where: { id: dto.escalatedTo, tenantId },
      });
      if (!staff) {
        throw new NotFoundException('Staff member not found');
      }
    }

    const updateData: Prisma.InteractionUpdateInput = {};

    if (dto.status !== undefined) updateData.status = dto.status;
    if (dto.intent !== undefined) updateData.intent = dto.intent;
    if (dto.sentiment !== undefined) updateData.sentiment = dto.sentiment;
    if (dto.escalated !== undefined) updateData.escalated = dto.escalated;
    if (dto.escalatedTo !== undefined) {
      updateData.escalatedStaff = dto.escalatedTo
        ? { connect: { id: dto.escalatedTo } }
        : { disconnect: true };
    }
    if (dto.summary !== undefined) updateData.summary = dto.summary;
    if (dto.metadata !== undefined) updateData.metadata = dto.metadata as Prisma.InputJsonValue;
    if (dto.completedAt !== undefined)
      updateData.completedAt = dto.completedAt ? new Date(dto.completedAt) : null;

    const interaction = await this.prisma.interaction.update({
      where: { id },
      data: updateData,
    });

    this.logger.log(`Interaction updated: ${id}`);
    return this.mapToResponse(interaction);
  }

  async escalate(
    id: string,
    tenantId: string,
    staffId: string,
    reason?: string,
  ): Promise<InteractionResponse> {
    const existing = await this.prisma.interaction.findFirst({
      where: { id, tenantId },
    });

    if (!existing) {
      throw new NotFoundException('Interaction not found');
    }

    const staff = await this.prisma.staff.findFirst({
      where: { id: staffId, tenantId, active: true },
    });

    if (!staff) {
      throw new NotFoundException('Staff member not found');
    }

    const metadata = (existing.metadata as Record<string, unknown>) || {};
    metadata.escalationReason = reason;
    metadata.escalatedAt = new Date().toISOString();

    const interaction = await this.prisma.interaction.update({
      where: { id },
      data: {
        escalated: true,
        escalatedTo: staffId,
        status: 'escalated',
        metadata: metadata as Prisma.InputJsonValue,
      },
    });

    this.logger.log(`Interaction ${id} escalated to staff ${staffId}`);
    return this.mapToResponse(interaction);
  }

  async complete(id: string, tenantId: string, summary?: string): Promise<InteractionResponse> {
    const existing = await this.prisma.interaction.findFirst({
      where: { id, tenantId },
    });

    if (!existing) {
      throw new NotFoundException('Interaction not found');
    }

    const interaction = await this.prisma.interaction.update({
      where: { id },
      data: {
        status: 'completed',
        completedAt: new Date(),
        ...(summary && { summary }),
      },
    });

    this.logger.log(`Interaction completed: ${id}`);
    return this.mapToResponse(interaction);
  }

  async getStats(
    tenantId: string,
    startDate?: string,
    endDate?: string,
  ): Promise<InteractionStatsResponse> {
    const where: Prisma.InteractionWhereInput = {
      tenantId,
    };

    if (startDate || endDate) {
      where.createdAt = {
        ...(startDate && { gte: new Date(startDate) }),
        ...(endDate && { lte: new Date(endDate) }),
      };
    }

    const interactions = await this.prisma.interaction.findMany({
      where,
      select: {
        type: true,
        status: true,
        intent: true,
        escalated: true,
        createdAt: true,
        completedAt: true,
      },
    });

    const totalInteractions = interactions.length;

    const byType: Record<string, number> = {};
    const byStatus: Record<string, number> = {};
    const byIntent: Record<string, number> = {};
    let escalatedCount = 0;
    let totalResolutionTime = 0;
    let resolvedCount = 0;

    interactions.forEach((interaction) => {
      byType[interaction.type] = (byType[interaction.type] || 0) + 1;

      if (interaction.status) {
        byStatus[interaction.status] = (byStatus[interaction.status] || 0) + 1;
      }

      if (interaction.intent) {
        byIntent[interaction.intent] = (byIntent[interaction.intent] || 0) + 1;
      }

      if (interaction.escalated) {
        escalatedCount++;
      }

      if (interaction.completedAt) {
        const resolutionTime = interaction.completedAt.getTime() - interaction.createdAt.getTime();
        totalResolutionTime += resolutionTime;
        resolvedCount++;
      }
    });

    return {
      totalInteractions,
      byType,
      byStatus,
      byIntent,
      escalationRate:
        totalInteractions > 0 ? Math.round((escalatedCount / totalInteractions) * 100) / 100 : 0,
      averageResolutionTime:
        resolvedCount > 0 ? Math.round(totalResolutionTime / resolvedCount / 1000) : null, // in seconds
    };
  }

  async remove(id: string, tenantId: string): Promise<void> {
    const existing = await this.prisma.interaction.findFirst({
      where: { id, tenantId },
    });

    if (!existing) {
      throw new NotFoundException('Interaction not found');
    }

    await this.prisma.interaction.delete({
      where: { id },
    });

    this.logger.log(`Interaction deleted: ${id}`);
  }

  private mapToResponse(interaction: {
    id: string;
    tenantId: string;
    customerId: string | null;
    type: string;
    direction: string | null;
    status: string | null;
    intent: string | null;
    sentiment: string | null;
    escalated: boolean;
    escalatedTo: string | null;
    summary: string | null;
    metadata: unknown;
    createdAt: Date;
    completedAt: Date | null;
  }): InteractionResponse {
    return {
      id: interaction.id,
      tenantId: interaction.tenantId,
      customerId: interaction.customerId,
      type: interaction.type,
      direction: interaction.direction,
      status: interaction.status,
      intent: interaction.intent,
      sentiment: interaction.sentiment,
      escalated: interaction.escalated,
      escalatedTo: interaction.escalatedTo,
      summary: interaction.summary,
      metadata: interaction.metadata as Record<string, unknown>,
      createdAt: interaction.createdAt,
      completedAt: interaction.completedAt,
    };
  }
}
