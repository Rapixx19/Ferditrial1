import { Injectable, NotFoundException, ConflictException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service.js';
import {
  CreateCustomerContextDto,
  UpdateCustomerContextDto,
  IncrementStatsDto,
  CustomerContextResponse,
  CustomerContextListResponse,
} from './dto/customer-context.dto.js';

@Injectable()
export class CustomerContextsService {
  private readonly logger = new Logger(CustomerContextsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async create(tenantId: string, dto: CreateCustomerContextDto): Promise<CustomerContextResponse> {
    // Verify customer exists and belongs to tenant
    const customer = await this.prisma.customer.findFirst({
      where: { id: dto.customerId, tenantId },
    });

    if (!customer) {
      throw new NotFoundException('Customer not found');
    }

    // Check if context already exists
    const existing = await this.prisma.customerContext.findUnique({
      where: { customerId: dto.customerId },
    });

    if (existing) {
      throw new ConflictException('Customer context already exists');
    }

    const context = await this.prisma.customerContext.create({
      data: {
        tenantId,
        customerId: dto.customerId,
        activeConversation: dto.activeConversation ?? false,
        currentChannel: dto.currentChannel || null,
        currentIntent: dto.currentIntent || null,
        currentSentiment: dto.currentSentiment || null,
        currentEntities: (dto.currentEntities || {}) as Prisma.InputJsonValue,
        awaitingInput: dto.awaitingInput || null,
        preferredChannel: dto.preferredChannel || null,
        reminderPreferences: (dto.reminderPreferences || {}) as Prisma.InputJsonValue,
        needsFollowUp: dto.needsFollowUp ?? false,
        followUpReason: dto.followUpReason || null,
        followUpDeadline: dto.followUpDeadline ? new Date(dto.followUpDeadline) : null,
      },
    });

    this.logger.log(`CustomerContext created for customer ${dto.customerId}`);
    return this.mapToResponse(context);
  }

  async findAll(
    tenantId: string,
    page = 1,
    limit = 20,
    activeOnly?: boolean,
    needsFollowUp?: boolean,
  ): Promise<CustomerContextListResponse> {
    const skip = (page - 1) * limit;

    const where: Prisma.CustomerContextWhereInput = {
      tenantId,
      ...(activeOnly && { activeConversation: true }),
      ...(needsFollowUp && { needsFollowUp: true }),
    };

    const [contexts, total] = await Promise.all([
      this.prisma.customerContext.findMany({
        where,
        skip,
        take: limit,
        orderBy: { updatedAt: 'desc' },
      }),
      this.prisma.customerContext.count({ where }),
    ]);

    return {
      data: contexts.map(this.mapToResponse),
      total,
      page,
      limit,
    };
  }

  async findOne(id: string, tenantId: string): Promise<CustomerContextResponse> {
    const context = await this.prisma.customerContext.findFirst({
      where: { id, tenantId },
    });

    if (!context) {
      throw new NotFoundException('Customer context not found');
    }

    return this.mapToResponse(context);
  }

  async findByCustomer(customerId: string, tenantId: string): Promise<CustomerContextResponse> {
    const context = await this.prisma.customerContext.findFirst({
      where: { customerId, tenantId },
    });

    if (!context) {
      throw new NotFoundException('Customer context not found');
    }

    return this.mapToResponse(context);
  }

  async getOrCreate(customerId: string, tenantId: string): Promise<CustomerContextResponse> {
    let context = await this.prisma.customerContext.findUnique({
      where: { customerId },
    });

    if (!context) {
      // Verify customer exists
      const customer = await this.prisma.customer.findFirst({
        where: { id: customerId, tenantId },
      });

      if (!customer) {
        throw new NotFoundException('Customer not found');
      }

      context = await this.prisma.customerContext.create({
        data: {
          tenantId,
          customerId,
        },
      });

      this.logger.log(`CustomerContext auto-created for customer ${customerId}`);
    }

    return this.mapToResponse(context);
  }

  async update(
    id: string,
    tenantId: string,
    dto: UpdateCustomerContextDto,
  ): Promise<CustomerContextResponse> {
    const existing = await this.prisma.customerContext.findFirst({
      where: { id, tenantId },
    });

    if (!existing) {
      throw new NotFoundException('Customer context not found');
    }

    const updateData: Prisma.CustomerContextUpdateInput = {
      cacheVersion: { increment: 1 },
      lastSyncedAt: new Date(),
    };

    if (dto.activeConversation !== undefined)
      updateData.activeConversation = dto.activeConversation;
    if (dto.currentChannel !== undefined) updateData.currentChannel = dto.currentChannel;
    if (dto.currentIntent !== undefined) updateData.currentIntent = dto.currentIntent;
    if (dto.currentSentiment !== undefined) updateData.currentSentiment = dto.currentSentiment;
    if (dto.currentEntities !== undefined)
      updateData.currentEntities = dto.currentEntities as Prisma.InputJsonValue;
    if (dto.awaitingInput !== undefined) updateData.awaitingInput = dto.awaitingInput;
    if (dto.preferredChannel !== undefined) updateData.preferredChannel = dto.preferredChannel;
    if (dto.reminderPreferences !== undefined)
      updateData.reminderPreferences = dto.reminderPreferences as Prisma.InputJsonValue;
    if (dto.needsFollowUp !== undefined) updateData.needsFollowUp = dto.needsFollowUp;
    if (dto.followUpReason !== undefined) updateData.followUpReason = dto.followUpReason;
    if (dto.followUpDeadline !== undefined)
      updateData.followUpDeadline = dto.followUpDeadline ? new Date(dto.followUpDeadline) : null;
    if (dto.conversationHistory !== undefined)
      updateData.conversationHistory = dto.conversationHistory as Prisma.InputJsonValue;

    const context = await this.prisma.customerContext.update({
      where: { id },
      data: updateData,
    });

    this.logger.log(`CustomerContext updated: ${id}`);
    return this.mapToResponse(context);
  }

  async startConversation(
    customerId: string,
    tenantId: string,
    channel: string,
  ): Promise<CustomerContextResponse> {
    const context = await this.getOrCreate(customerId, tenantId);

    const updated = await this.prisma.customerContext.update({
      where: { id: context.id },
      data: {
        activeConversation: true,
        currentChannel: channel,
        lastContactAt: new Date(),
        cacheVersion: { increment: 1 },
        lastSyncedAt: new Date(),
      },
    });

    this.logger.log(`Conversation started for customer ${customerId} on ${channel}`);
    return this.mapToResponse(updated);
  }

  async endConversation(
    customerId: string,
    tenantId: string,
    summary?: { intent?: string; sentiment?: string; summary?: string },
  ): Promise<CustomerContextResponse> {
    const context = await this.prisma.customerContext.findFirst({
      where: { customerId, tenantId },
    });

    if (!context) {
      throw new NotFoundException('Customer context not found');
    }

    // Add to conversation history
    const history = (context.conversationHistory as unknown[]) || [];
    if (summary) {
      history.push({
        channel: context.currentChannel,
        intent: summary.intent || context.currentIntent,
        sentiment: summary.sentiment || context.currentSentiment,
        summary: summary.summary,
        endedAt: new Date().toISOString(),
      });
    }

    // Keep only last 10 conversations
    const trimmedHistory = history.slice(-10);

    const updated = await this.prisma.customerContext.update({
      where: { id: context.id },
      data: {
        activeConversation: false,
        currentChannel: null,
        currentIntent: null,
        currentSentiment: null,
        currentEntities: {},
        awaitingInput: null,
        conversationHistory: trimmedHistory as Prisma.InputJsonValue,
        cacheVersion: { increment: 1 },
        lastSyncedAt: new Date(),
      },
    });

    this.logger.log(`Conversation ended for customer ${customerId}`);
    return this.mapToResponse(updated);
  }

  async incrementStats(
    customerId: string,
    tenantId: string,
    dto: IncrementStatsDto,
  ): Promise<CustomerContextResponse> {
    const context = await this.getOrCreate(customerId, tenantId);

    const updateData: Prisma.CustomerContextUpdateInput = {
      lastContactAt: new Date(),
      cacheVersion: { increment: 1 },
      lastSyncedAt: new Date(),
    };

    if (dto.calls) updateData.totalCalls = { increment: dto.calls };
    if (dto.messages) updateData.totalMessages = { increment: dto.messages };
    if (dto.bookings) updateData.totalBookings = { increment: dto.bookings };

    const updated = await this.prisma.customerContext.update({
      where: { id: context.id },
      data: updateData,
    });

    return this.mapToResponse(updated);
  }

  async getActiveConversations(tenantId: string): Promise<CustomerContextResponse[]> {
    const contexts = await this.prisma.customerContext.findMany({
      where: {
        tenantId,
        activeConversation: true,
      },
      orderBy: { lastContactAt: 'desc' },
    });

    return contexts.map(this.mapToResponse);
  }

  async getFollowUps(tenantId: string, page = 1, limit = 20): Promise<CustomerContextListResponse> {
    const skip = (page - 1) * limit;

    const where: Prisma.CustomerContextWhereInput = {
      tenantId,
      needsFollowUp: true,
    };

    const [contexts, total] = await Promise.all([
      this.prisma.customerContext.findMany({
        where,
        skip,
        take: limit,
        orderBy: { followUpDeadline: 'asc' },
      }),
      this.prisma.customerContext.count({ where }),
    ]);

    return {
      data: contexts.map(this.mapToResponse),
      total,
      page,
      limit,
    };
  }

  async remove(id: string, tenantId: string): Promise<void> {
    const existing = await this.prisma.customerContext.findFirst({
      where: { id, tenantId },
    });

    if (!existing) {
      throw new NotFoundException('Customer context not found');
    }

    await this.prisma.customerContext.delete({
      where: { id },
    });

    this.logger.log(`CustomerContext deleted: ${id}`);
  }

  private mapToResponse(context: {
    id: string;
    tenantId: string;
    customerId: string;
    activeConversation: boolean;
    currentChannel: string | null;
    currentIntent: string | null;
    currentSentiment: string | null;
    currentEntities: unknown;
    awaitingInput: string | null;
    totalCalls: number;
    totalMessages: number;
    totalBookings: number;
    lastContactAt: Date | null;
    preferredChannel: string | null;
    conversationHistory: unknown;
    reminderPreferences: unknown;
    needsFollowUp: boolean;
    followUpReason: string | null;
    followUpDeadline: Date | null;
    lastSyncedAt: Date;
    cacheVersion: number;
    createdAt: Date;
    updatedAt: Date;
  }): CustomerContextResponse {
    return {
      id: context.id,
      tenantId: context.tenantId,
      customerId: context.customerId,
      activeConversation: context.activeConversation,
      currentChannel: context.currentChannel,
      currentIntent: context.currentIntent,
      currentSentiment: context.currentSentiment,
      currentEntities: context.currentEntities as Record<string, unknown>,
      awaitingInput: context.awaitingInput,
      totalCalls: context.totalCalls,
      totalMessages: context.totalMessages,
      totalBookings: context.totalBookings,
      lastContactAt: context.lastContactAt,
      preferredChannel: context.preferredChannel,
      conversationHistory: context.conversationHistory as unknown[],
      reminderPreferences: context.reminderPreferences as Record<string, unknown>,
      needsFollowUp: context.needsFollowUp,
      followUpReason: context.followUpReason,
      followUpDeadline: context.followUpDeadline,
      lastSyncedAt: context.lastSyncedAt,
      cacheVersion: context.cacheVersion,
      createdAt: context.createdAt,
      updatedAt: context.updatedAt,
    };
  }
}
