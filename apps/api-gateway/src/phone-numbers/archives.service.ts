import 'reflect-metadata';
import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service.js';
import {
  ArchivedConversationResponse,
  ArchivedConversationListResponse,
  ArchivedMessage,
} from './dto/phone-number.dto.js';

@Injectable()
export class ArchivesService {
  private readonly logger = new Logger(ArchivesService.name);
  private readonly retentionDays: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {
    this.retentionDays = this.configService.get<number>('ARCHIVE_RETENTION_DAYS', 365);
  }

  /**
   * Archive conversations when a phone number is released from a tenant
   * This preserves the conversation history for compliance purposes
   */
  async archiveConversationsForNumber(
    phoneNumber: string,
    tenantId: string,
    reason: string,
  ): Promise<number> {
    // Get tenant info
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
    });

    if (!tenant) {
      throw new NotFoundException(`Tenant ${tenantId} not found`);
    }

    // Get all messages associated with this phone number and tenant
    const messages = await this.prisma.message.findMany({
      where: {
        tenantId,
      },
      include: {
        customer: true,
      },
      orderBy: { createdAt: 'asc' },
    });

    // Group messages by customer phone
    const conversationsByCustomer = new Map<
      string,
      {
        customerPhone: string;
        customerName: string | null;
        messages: ArchivedMessage[];
        firstMessageAt: Date;
        lastMessageAt: Date;
      }
    >();

    for (const message of messages) {
      const customerPhone = message.customer?.phone;
      if (!customerPhone) continue;

      const existingConversation = conversationsByCustomer.get(customerPhone);

      const archivedMessage: ArchivedMessage = {
        id: message.id,
        direction: message.direction || 'unknown',
        content: message.content || '',
        timestamp: message.createdAt.toISOString(),
        channel: message.channel || 'unknown',
      };

      if (existingConversation) {
        existingConversation.messages.push(archivedMessage);
        if (message.createdAt < existingConversation.firstMessageAt) {
          existingConversation.firstMessageAt = message.createdAt;
        }
        if (message.createdAt > existingConversation.lastMessageAt) {
          existingConversation.lastMessageAt = message.createdAt;
        }
      } else {
        conversationsByCustomer.set(customerPhone, {
          customerPhone,
          customerName: message.customer?.name || null,
          messages: [archivedMessage],
          firstMessageAt: message.createdAt,
          lastMessageAt: message.createdAt,
        });
      }
    }

    // Calculate retention date
    const retentionUntil = new Date();
    retentionUntil.setDate(retentionUntil.getDate() + this.retentionDays);

    // Create archived conversation records
    let archivedCount = 0;
    for (const conversation of conversationsByCustomer.values()) {
      await this.prisma.archivedConversation.create({
        data: {
          originalTenantId: tenantId,
          originalTenantName: tenant.name,
          phoneNumber,
          customerPhone: conversation.customerPhone,
          customerName: conversation.customerName,
          messages: conversation.messages as unknown as Prisma.InputJsonValue,
          messageCount: conversation.messages.length,
          firstMessageAt: conversation.firstMessageAt,
          lastMessageAt: conversation.lastMessageAt,
          archivedReason: reason,
          retentionUntil,
        },
      });
      archivedCount++;
    }

    this.logger.log(
      `Archived ${archivedCount} conversations for phone number ${phoneNumber} from tenant ${tenant.name}`,
    );

    return archivedCount;
  }

  /**
   * Get archived conversations by phone number
   */
  async getArchivedConversationsByPhone(
    phoneNumber: string,
    page = 1,
    limit = 20,
  ): Promise<ArchivedConversationListResponse> {
    const skip = (page - 1) * limit;

    const [conversations, total] = await Promise.all([
      this.prisma.archivedConversation.findMany({
        where: { phoneNumber },
        skip,
        take: limit,
        orderBy: { archivedAt: 'desc' },
      }),
      this.prisma.archivedConversation.count({
        where: { phoneNumber },
      }),
    ]);

    return {
      data: conversations.map((c) => this.mapToResponse(c)),
      total,
      page,
      limit,
    };
  }

  /**
   * Get archived conversations by original tenant
   */
  async getArchivedConversationsByTenant(
    tenantId: string,
    page = 1,
    limit = 20,
  ): Promise<ArchivedConversationListResponse> {
    const skip = (page - 1) * limit;

    const [conversations, total] = await Promise.all([
      this.prisma.archivedConversation.findMany({
        where: { originalTenantId: tenantId },
        skip,
        take: limit,
        orderBy: { archivedAt: 'desc' },
      }),
      this.prisma.archivedConversation.count({
        where: { originalTenantId: tenantId },
      }),
    ]);

    return {
      data: conversations.map((c) => this.mapToResponse(c)),
      total,
      page,
      limit,
    };
  }

  /**
   * Get a specific archived conversation by ID
   */
  async getArchivedConversation(id: string): Promise<{
    conversation: ArchivedConversationResponse;
    messages: ArchivedMessage[];
  }> {
    const conversation = await this.prisma.archivedConversation.findUnique({
      where: { id },
    });

    if (!conversation) {
      throw new NotFoundException(`Archived conversation ${id} not found`);
    }

    return {
      conversation: this.mapToResponse(conversation),
      messages: (conversation.messages as unknown as ArchivedMessage[]) || [],
    };
  }

  /**
   * Clean up expired archived conversations
   * This is called by the scheduler
   */
  async cleanupExpiredArchives(): Promise<number> {
    const now = new Date();

    const result = await this.prisma.archivedConversation.deleteMany({
      where: {
        retentionUntil: {
          lte: now,
        },
      },
    });

    if (result.count > 0) {
      this.logger.log(`Deleted ${result.count} expired archived conversation(s)`);
    }

    return result.count;
  }

  /**
   * Map database entity to response type
   */
  private mapToResponse(conversation: {
    id: string;
    originalTenantId: string;
    originalTenantName: string;
    phoneNumber: string;
    customerPhone: string;
    customerName: string | null;
    messageCount: number;
    firstMessageAt: Date;
    lastMessageAt: Date;
    archivedAt: Date;
    archivedReason: string;
    retentionUntil: Date;
  }): ArchivedConversationResponse {
    return {
      id: conversation.id,
      originalTenantId: conversation.originalTenantId,
      originalTenantName: conversation.originalTenantName,
      phoneNumber: conversation.phoneNumber,
      customerPhone: conversation.customerPhone,
      customerName: conversation.customerName,
      messageCount: conversation.messageCount,
      firstMessageAt: conversation.firstMessageAt,
      lastMessageAt: conversation.lastMessageAt,
      archivedAt: conversation.archivedAt,
      archivedReason: conversation.archivedReason,
      retentionUntil: conversation.retentionUntil,
    };
  }
}
