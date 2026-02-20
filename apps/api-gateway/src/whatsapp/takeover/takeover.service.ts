import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service.js';
import { TwilioService } from '../../integrations/twilio.service.js';
import { RealtimeService } from '../../realtime/realtime.service.js';
import {
  TakeoverResponse,
  ActiveTakeoverListResponse,
  MessageSentResponse,
  MessageHistoryResponse,
} from './dto/takeover.dto.js';

@Injectable()
export class TakeoverService {
  private readonly logger = new Logger(TakeoverService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly twilioService: TwilioService,
    private readonly realtimeService: RealtimeService,
  ) {}

  /**
   * Initiate human takeover for a customer conversation
   */
  async initiateHumanTakeover(
    customerId: string,
    agentUserId: string,
    reason?: string,
  ): Promise<TakeoverResponse> {
    // Verify customer exists
    const customer = await this.prisma.customer.findUnique({
      where: { id: customerId },
    });
    if (!customer) {
      throw new NotFoundException('Customer not found');
    }

    // Get agent user info
    const agent = await this.prisma.user.findUnique({
      where: { id: agentUserId },
    });
    if (!agent) {
      throw new NotFoundException('Agent user not found');
    }

    // Verify agent belongs to the same tenant
    if (agent.tenantId !== customer.tenantId) {
      throw new BadRequestException('Agent does not belong to the same tenant as customer');
    }

    // Upsert customer context with human mode enabled
    const context = await this.prisma.customerContext.upsert({
      where: { customerId },
      update: {
        humanMode: true,
        humanTakeoverAt: new Date(),
        humanAgentId: agentUserId,
        humanAgentName: agent.name,
        takeoverReason: reason || null,
        activeConversation: true,
        currentChannel: 'whatsapp',
      },
      create: {
        tenantId: customer.tenantId,
        customerId,
        humanMode: true,
        humanTakeoverAt: new Date(),
        humanAgentId: agentUserId,
        humanAgentName: agent.name,
        takeoverReason: reason || null,
        activeConversation: true,
        currentChannel: 'whatsapp',
      },
    });

    this.logger.log(
      `Human takeover initiated for customer ${customerId} by agent ${agent.name} (${agentUserId})`,
    );

    // Emit real-time event to notify dashboard
    this.realtimeService.emitHumanTakeoverInitiated(customer.tenantId, {
      customerId,
      customerName: customer.name,
      customerPhone: customer.phone,
      agentId: agentUserId,
      agentName: agent.name,
      reason: reason || null,
    });

    return {
      customerId: context.customerId,
      humanMode: context.humanMode,
      humanTakeoverAt: context.humanTakeoverAt,
      humanAgentId: context.humanAgentId,
      humanAgentName: context.humanAgentName,
      takeoverReason: context.takeoverReason,
      customer: {
        id: customer.id,
        name: customer.name,
        phone: customer.phone,
      },
    };
  }

  /**
   * Release customer conversation back to AI
   */
  async releaseToAI(customerId: string): Promise<TakeoverResponse> {
    // Verify customer exists
    const customer = await this.prisma.customer.findUnique({
      where: { id: customerId },
    });
    if (!customer) {
      throw new NotFoundException('Customer not found');
    }

    // Check if customer context exists
    const existingContext = await this.prisma.customerContext.findUnique({
      where: { customerId },
    });
    if (!existingContext) {
      throw new BadRequestException('No active conversation context for this customer');
    }

    if (!existingContext.humanMode) {
      throw new BadRequestException('Customer is not in human mode');
    }

    // Update context to disable human mode
    const context = await this.prisma.customerContext.update({
      where: { customerId },
      data: {
        humanMode: false,
        humanTakeoverAt: null,
        humanAgentId: null,
        humanAgentName: null,
        takeoverReason: null,
      },
    });

    this.logger.log(`Human takeover released for customer ${customerId}, back to AI`);

    // Emit real-time event to notify dashboard
    this.realtimeService.emitHumanTakeoverReleased(customer.tenantId, customerId);

    return {
      customerId: context.customerId,
      humanMode: context.humanMode,
      humanTakeoverAt: context.humanTakeoverAt,
      humanAgentId: context.humanAgentId,
      humanAgentName: context.humanAgentName,
      takeoverReason: context.takeoverReason,
      customer: {
        id: customer.id,
        name: customer.name,
        phone: customer.phone,
      },
    };
  }

  /**
   * Send a message from human agent to customer via WhatsApp
   */
  async sendHumanMessage(
    customerId: string,
    agentUserId: string,
    message: string,
  ): Promise<MessageSentResponse> {
    // Verify customer exists
    const customer = await this.prisma.customer.findUnique({
      where: { id: customerId },
      include: { tenant: true },
    });
    if (!customer) {
      throw new NotFoundException('Customer not found');
    }

    if (!customer.phone) {
      throw new BadRequestException('Customer does not have a phone number');
    }

    // Verify human mode is active
    const context = await this.prisma.customerContext.findUnique({
      where: { customerId },
    });
    if (!context?.humanMode) {
      throw new BadRequestException('Customer is not in human takeover mode');
    }

    // Verify the agent sending the message is the one who took over
    if (context.humanAgentId !== agentUserId) {
      throw new BadRequestException('Only the agent who initiated takeover can send messages');
    }

    // Get tenant Twilio settings
    const tenantSettings = customer.tenant.settings as Record<string, unknown> | null;
    const twilioSettings = tenantSettings
      ? {
          twilioAccountSid: tenantSettings.twilioAccountSid as string | undefined,
          twilioAuthToken: tenantSettings.twilioAuthToken as string | undefined,
          twilioPhoneNumber: tenantSettings.twilioPhoneNumber as string | undefined,
          twilioWhatsAppNumber: tenantSettings.twilioWhatsAppNumber as string | undefined,
        }
      : undefined;

    // Send WhatsApp message
    const result = await this.twilioService.sendWhatsApp(
      customer.phone,
      message,
      customer.tenant.whatsappNumber || undefined,
      twilioSettings,
    );

    // Store the outbound message in the database
    await this.prisma.message.create({
      data: {
        tenantId: customer.tenantId,
        customerId: customer.id,
        channel: 'whatsapp',
        direction: 'outbound',
        content: message,
        status: result.success ? 'sent' : 'failed',
        externalMessageId: result.messageSid,
        metadata: {
          humanAgent: true,
          agentUserId,
          agentName: context.humanAgentName,
        } as Prisma.InputJsonValue,
      },
    });

    this.logger.log(
      `Human agent message sent to customer ${customerId}: ${message.substring(0, 50)}...`,
    );

    // Emit real-time event for outbound message
    this.realtimeService.emitHumanMessageReceived(customer.tenantId, {
      customerId,
      customerName: customer.name,
      message,
      direction: 'outbound',
      channel: 'whatsapp',
      timestamp: new Date().toISOString(),
      messageId: result.messageSid || undefined,
    });

    return {
      success: result.success,
      messageSid: result.messageSid,
      customerId,
      message,
      sentAt: new Date(),
    };
  }

  /**
   * Get all active human takeover conversations for a tenant
   */
  async getActiveHumanConversations(tenantId: string): Promise<ActiveTakeoverListResponse> {
    const contexts = await this.prisma.customerContext.findMany({
      where: {
        tenantId,
        humanMode: true,
      },
      include: {
        customer: {
          select: {
            id: true,
            name: true,
            phone: true,
          },
        },
      },
      orderBy: {
        humanTakeoverAt: 'desc',
      },
    });

    const data: TakeoverResponse[] = contexts.map((context) => ({
      customerId: context.customerId,
      humanMode: context.humanMode,
      humanTakeoverAt: context.humanTakeoverAt,
      humanAgentId: context.humanAgentId,
      humanAgentName: context.humanAgentName,
      takeoverReason: context.takeoverReason,
      customer: {
        id: context.customer.id,
        name: context.customer.name,
        phone: context.customer.phone,
      },
    }));

    return {
      data,
      total: data.length,
    };
  }

  /**
   * Check if a customer is in human mode
   */
  async isHumanMode(customerId: string): Promise<boolean> {
    const context = await this.prisma.customerContext.findUnique({
      where: { customerId },
      select: { humanMode: true },
    });
    return context?.humanMode ?? false;
  }

  /**
   * Get conversation history for a customer during human takeover
   */
  async getConversationHistory(
    tenantId: string,
    customerId: string,
    limit = 50,
  ): Promise<MessageHistoryResponse> {
    // Verify customer exists and belongs to tenant
    const customer = await this.prisma.customer.findUnique({
      where: { id: customerId },
    });
    if (!customer) {
      throw new NotFoundException('Customer not found');
    }
    if (customer.tenantId !== tenantId) {
      throw new BadRequestException('Customer does not belong to this tenant');
    }

    // Get recent messages for this customer
    const messages = await this.prisma.message.findMany({
      where: {
        tenantId,
        customerId,
        channel: 'whatsapp',
      },
      orderBy: {
        createdAt: 'desc',
      },
      take: limit,
      select: {
        id: true,
        direction: true,
        content: true,
        status: true,
        createdAt: true,
        metadata: true,
      },
    });

    // Reverse to get chronological order (oldest first)
    const chronologicalMessages = messages.reverse();

    return {
      customerId,
      messages: chronologicalMessages.map((m) => ({
        id: m.id,
        direction: m.direction,
        content: m.content,
        status: m.status,
        createdAt: m.createdAt,
        isHumanAgent: (m.metadata as Record<string, unknown>)?.humanAgent === true,
      })),
      total: messages.length,
    };
  }
}
