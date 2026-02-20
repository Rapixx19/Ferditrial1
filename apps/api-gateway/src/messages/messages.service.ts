import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service.js';
import { MessageResponse, MessageListResponse, MessageStatsResponse } from './dto/message.dto.js';

@Injectable()
export class MessagesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(
    tenantId: string,
    page = 1,
    limit = 20,
    customerId?: string,
    channel?: string,
    direction?: string,
    startDate?: string,
    endDate?: string,
  ): Promise<MessageListResponse> {
    const skip = (page - 1) * limit;

    const where: Prisma.MessageWhereInput = {
      tenantId,
      ...(customerId && { customerId }),
      ...(channel && { channel }),
      ...(direction && { direction }),
    };

    // Build date filter
    if (startDate || endDate) {
      where.createdAt = {
        ...(startDate && { gte: new Date(startDate) }),
        ...(endDate && { lte: new Date(endDate) }),
      };
    }

    const [messages, total] = await Promise.all([
      this.prisma.message.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.message.count({ where }),
    ]);

    return {
      data: messages.map(this.mapToResponse),
      total,
      page,
      limit,
    };
  }

  async findOne(id: string, tenantId: string): Promise<MessageResponse> {
    const message = await this.prisma.message.findFirst({
      where: { id, tenantId },
    });

    if (!message) {
      throw new NotFoundException('Message not found');
    }

    return this.mapToResponse(message);
  }

  async findByCustomer(
    tenantId: string,
    customerId: string,
    page = 1,
    limit = 20,
    channel?: string,
  ): Promise<MessageListResponse> {
    const skip = (page - 1) * limit;

    const where: Prisma.MessageWhereInput = {
      tenantId,
      customerId,
      ...(channel && { channel }),
    };

    const [messages, total] = await Promise.all([
      this.prisma.message.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.message.count({ where }),
    ]);

    return {
      data: messages.map(this.mapToResponse),
      total,
      page,
      limit,
    };
  }

  async getConversationThread(
    tenantId: string,
    customerId: string,
    channel: string,
    limit = 50,
  ): Promise<MessageResponse[]> {
    const messages = await this.prisma.message.findMany({
      where: {
        tenantId,
        customerId,
        channel,
      },
      take: limit,
      orderBy: { createdAt: 'asc' },
    });

    return messages.map(this.mapToResponse);
  }

  async getStats(
    tenantId: string,
    startDate?: string,
    endDate?: string,
  ): Promise<MessageStatsResponse> {
    const where: Prisma.MessageWhereInput = {
      tenantId,
    };

    if (startDate || endDate) {
      where.createdAt = {
        ...(startDate && { gte: new Date(startDate) }),
        ...(endDate && { lte: new Date(endDate) }),
      };
    }

    const [messages, totalMessages] = await Promise.all([
      this.prisma.message.findMany({
        where,
        select: {
          channel: true,
          direction: true,
          status: true,
        },
      }),
      this.prisma.message.count({ where }),
    ]);

    const messagesByChannel = {
      whatsapp: messages.filter((m) => m.channel === 'whatsapp').length,
      sms: messages.filter((m) => m.channel === 'sms').length,
      email: messages.filter((m) => m.channel === 'email').length,
    };

    const messagesByDirection = {
      inbound: messages.filter((m) => m.direction === 'inbound').length,
      outbound: messages.filter((m) => m.direction === 'outbound').length,
    };

    const messagesByStatus: Record<string, number> = {};
    messages.forEach((msg) => {
      if (msg.status) {
        messagesByStatus[msg.status] = (messagesByStatus[msg.status] || 0) + 1;
      }
    });

    return {
      totalMessages,
      messagesByChannel,
      messagesByDirection,
      messagesByStatus,
    };
  }

  private mapToResponse(message: {
    id: string;
    tenantId: string;
    customerId: string | null;
    interactionId: string | null;
    channel: string | null;
    direction: string | null;
    content: string | null;
    status: string | null;
    externalMessageId: string | null;
    metadata: unknown;
    createdAt: Date;
  }): MessageResponse {
    return {
      id: message.id,
      tenantId: message.tenantId,
      customerId: message.customerId,
      interactionId: message.interactionId,
      channel: message.channel,
      direction: message.direction,
      content: message.content,
      status: message.status,
      externalMessageId: message.externalMessageId,
      metadata: message.metadata as Record<string, unknown>,
      createdAt: message.createdAt,
    };
  }
}
