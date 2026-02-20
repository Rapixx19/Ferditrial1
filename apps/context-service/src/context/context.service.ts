import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from './prisma.service';
import { CacheService } from './cache.service';
import { EventService } from './event.service';
import {
  CustomerContext,
  ConversationState,
  ConversationHistoryEntry,
  ReminderPreferences,
  Channel,
  Intent,
  Sentiment,
} from '@vecterai/shared-types';

/** Database record type for CustomerContext */
type DbCustomerContext = {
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
  cacheVersion: number;
  lastSyncedAt: Date;
  createdAt: Date;
  updatedAt: Date;
  customer?: { vip: boolean; blacklisted: boolean };
};

/**
 * Context Service - Core business logic for unified customer context
 *
 * Architecture:
 * - In-memory cache as primary cache (24h TTL)
 * - PostgreSQL as persistent storage
 * - Lazy reconstruction from DB on cache miss
 * - Event publishing for analytics
 * - Multi-tenant isolation enforced on all operations
 */
@Injectable()
export class ContextService {
  private readonly logger = new Logger(ContextService.name);
  private readonly MAX_CONVERSATION_HISTORY = 10;

  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
    private readonly events: EventService,
  ) {}

  /**
   * Get or create customer context
   * Implements lazy reconstruction from PostgreSQL on cache miss
   *
   * @param tenantId - Tenant identifier (required for multi-tenant isolation)
   * @param customerId - Customer identifier
   * @returns Customer context object
   */
  async getOrCreateContext(tenantId: string, customerId: string): Promise<CustomerContext> {
    // 1. Try cache first
    let context = await this.cache.getContext(tenantId, customerId);
    if (context) {
      this.logger.debug(`Context retrieved from cache for customer ${customerId}`);
      return context;
    }

    // 2. Cache miss - load from PostgreSQL
    this.logger.debug(`Cache miss for customer ${customerId}, loading from DB`);
    const dbContext = await this.prisma.customerContext.findUnique({
      where: { customerId },
      include: { customer: true },
    });

    if (dbContext) {
      // Validate tenant ownership
      if (dbContext.customer.tenantId !== tenantId) {
        throw new BadRequestException('Customer does not belong to this tenant');
      }

      // Reconstruct context from DB
      context = this.mapDbToContext(dbContext);

      // Populate cache
      await this.cache.setContext(context);
      this.logger.debug(`Context reconstructed from DB for customer ${customerId}`);
      return context;
    }

    // 3. Context doesn't exist - create new one
    this.logger.debug(`Creating new context for customer ${customerId}`);
    return this.createContext(tenantId, customerId);
  }

  /**
   * Create new customer context
   * Initializes both PostgreSQL record and in-memory cache
   */
  async createContext(tenantId: string, customerId: string): Promise<CustomerContext> {
    // Verify customer exists and belongs to tenant
    const customer = await this.prisma.customer.findFirst({
      where: {
        id: customerId,
        tenantId: tenantId,
      },
    });

    if (!customer) {
      throw new NotFoundException(`Customer ${customerId} not found in tenant ${tenantId}`);
    }

    // Create context in PostgreSQL
    const dbContext = await this.prisma.customerContext.create({
      data: {
        tenantId,
        customerId,
        activeConversation: false,
        currentChannel: null,
        currentIntent: null,
        currentSentiment: null,
        currentEntities: {},
        awaitingInput: null,
        totalCalls: 0,
        totalMessages: 0,
        totalBookings: 0,
        lastContactAt: null,
        preferredChannel: null,
        conversationHistory: [],
        reminderPreferences: {
          enabled: true,
          channels: ['sms'],
          advanceHours: 24,
        },
        needsFollowUp: false,
        followUpReason: null,
        followUpDeadline: null,
        cacheVersion: 1,
      },
    });

    // Map to context object
    const context = this.mapDbToContext(dbContext);

    // Cache the new context
    await this.cache.setContext(context);

    // Publish event
    await this.events.onContextCreated(tenantId, customerId);

    this.logger.log(`Created new context for customer ${customerId} in tenant ${tenantId}`);
    return context;
  }

  /**
   * Update conversation state
   * Used when customer starts/continues a conversation
   */
  async updateConversationState(
    tenantId: string,
    customerId: string,
    state: Partial<ConversationState>,
  ): Promise<CustomerContext> {
    const context = await this.getOrCreateContext(tenantId, customerId);
    const previousSentiment = context.currentState.sentiment;
    const wasActive = context.currentState.activeConversation;

    // Update state
    context.currentState = {
      ...context.currentState,
      ...state,
    };
    context.updatedAt = new Date();
    context.cacheVersion++;

    // Persist to PostgreSQL
    await this.prisma.customerContext.update({
      where: { customerId },
      data: {
        activeConversation: context.currentState.activeConversation,
        currentChannel: context.currentState.channel,
        currentIntent: context.currentState.intent,
        currentSentiment: context.currentState.sentiment,
        currentEntities: context.currentState.entities as unknown as Prisma.InputJsonValue,
        awaitingInput: context.currentState.awaitingInput,
        cacheVersion: context.cacheVersion,
      },
    });

    // Update cache
    await this.cache.setContext(context);

    // Publish events
    if (!wasActive && state.activeConversation && state.channel) {
      await this.events.onConversationStarted(tenantId, customerId, state.channel);
    }

    if (state.intent) {
      await this.events.onIntentDetected(tenantId, customerId, state.intent, 1.0);
    }

    if (state.sentiment && state.sentiment !== previousSentiment) {
      await this.events.onSentimentChanged(
        tenantId,
        customerId,
        previousSentiment,
        state.sentiment,
      );
    }

    this.logger.debug(`Updated conversation state for customer ${customerId}`);
    return context;
  }

  /**
   * End active conversation
   * Clears active state and adds to conversation history
   */
  async endConversation(
    tenantId: string,
    customerId: string,
    outcome: string,
    summary: string,
    interactionId: string,
  ): Promise<CustomerContext> {
    const context = await this.getOrCreateContext(tenantId, customerId);

    if (!context.currentState.activeConversation) {
      this.logger.warn(`No active conversation to end for customer ${customerId}`);
      return context;
    }

    // Add to conversation history
    const historyEntry: ConversationHistoryEntry = {
      timestamp: new Date(),
      channel: context.currentState.channel!,
      summary,
      intent: context.currentState.intent || 'unknown',
      outcome,
      interactionId,
    };

    context.conversationHistory.unshift(historyEntry);
    if (context.conversationHistory.length > this.MAX_CONVERSATION_HISTORY) {
      context.conversationHistory = context.conversationHistory.slice(
        0,
        this.MAX_CONVERSATION_HISTORY,
      );
    }

    // Update interaction summary
    const channel = context.currentState.channel;
    if (channel === 'call') {
      context.interactionSummary.totalCalls++;
    } else if (channel === 'whatsapp' || channel === 'sms' || channel === 'email') {
      context.interactionSummary.totalMessages++;
    }
    context.interactionSummary.lastContactAt = new Date();
    context.interactionSummary.preferredChannel = channel;

    // Clear conversation state
    context.currentState = {
      activeConversation: false,
      channel: null,
      intent: null,
      sentiment: null,
      entities: {},
      awaitingInput: null,
    };

    context.updatedAt = new Date();
    context.cacheVersion++;

    // Persist to PostgreSQL
    await this.prisma.customerContext.update({
      where: { customerId },
      data: {
        activeConversation: false,
        currentChannel: null,
        currentIntent: null,
        currentSentiment: null,
        currentEntities: {},
        awaitingInput: null,
        totalCalls: context.interactionSummary.totalCalls,
        totalMessages: context.interactionSummary.totalMessages,
        lastContactAt: context.interactionSummary.lastContactAt,
        preferredChannel: context.interactionSummary.preferredChannel,
        conversationHistory: context.conversationHistory as unknown as Prisma.InputJsonValue,
        cacheVersion: context.cacheVersion,
      },
    });

    // Update cache
    await this.cache.setContext(context);

    // Publish event
    await this.events.onConversationEnded(tenantId, customerId, channel!, outcome);

    this.logger.debug(`Ended conversation for customer ${customerId} with outcome: ${outcome}`);
    return context;
  }

  /**
   * Increment booking count
   */
  async incrementBookingCount(tenantId: string, customerId: string): Promise<CustomerContext> {
    const context = await this.getOrCreateContext(tenantId, customerId);

    context.interactionSummary.totalBookings++;
    context.updatedAt = new Date();
    context.cacheVersion++;

    await this.prisma.customerContext.update({
      where: { customerId },
      data: {
        totalBookings: context.interactionSummary.totalBookings,
        cacheVersion: context.cacheVersion,
      },
    });

    await this.cache.setContext(context);

    this.logger.debug(`Incremented booking count for customer ${customerId}`);
    return context;
  }

  /**
   * Set follow-up flag
   */
  async setFollowUp(
    tenantId: string,
    customerId: string,
    reason: string,
    deadline: Date,
  ): Promise<CustomerContext> {
    const context = await this.getOrCreateContext(tenantId, customerId);

    context.flags.needsFollowUp = true;
    context.flags.followUpReason = reason;
    context.flags.followUpDeadline = deadline;
    context.updatedAt = new Date();
    context.cacheVersion++;

    await this.prisma.customerContext.update({
      where: { customerId },
      data: {
        needsFollowUp: true,
        followUpReason: reason,
        followUpDeadline: deadline,
        cacheVersion: context.cacheVersion,
      },
    });

    await this.cache.setContext(context);

    await this.events.onFollowUpScheduled(tenantId, customerId, reason, deadline);

    this.logger.debug(`Set follow-up for customer ${customerId}: ${reason}`);
    return context;
  }

  /**
   * Clear follow-up flag
   */
  async clearFollowUp(tenantId: string, customerId: string): Promise<CustomerContext> {
    const context = await this.getOrCreateContext(tenantId, customerId);

    context.flags.needsFollowUp = false;
    context.flags.followUpReason = null;
    context.flags.followUpDeadline = null;
    context.updatedAt = new Date();
    context.cacheVersion++;

    await this.prisma.customerContext.update({
      where: { customerId },
      data: {
        needsFollowUp: false,
        followUpReason: null,
        followUpDeadline: null,
        cacheVersion: context.cacheVersion,
      },
    });

    await this.cache.setContext(context);

    this.logger.debug(`Cleared follow-up for customer ${customerId}`);
    return context;
  }

  /**
   * Update reminder preferences
   */
  async updateReminderPreferences(
    tenantId: string,
    customerId: string,
    preferences: Partial<ReminderPreferences>,
  ): Promise<CustomerContext> {
    const context = await this.getOrCreateContext(tenantId, customerId);

    context.reminderPreferences = {
      ...context.reminderPreferences,
      ...preferences,
    };
    context.updatedAt = new Date();
    context.cacheVersion++;

    await this.prisma.customerContext.update({
      where: { customerId },
      data: {
        reminderPreferences: context.reminderPreferences as unknown as Prisma.InputJsonValue,
        cacheVersion: context.cacheVersion,
      },
    });

    await this.cache.setContext(context);

    this.logger.debug(`Updated reminder preferences for customer ${customerId}`);
    return context;
  }

  /**
   * Get all contexts requiring follow-up for a tenant
   */
  async getFollowUpList(tenantId: string): Promise<CustomerContext[]> {
    const dbContexts = await this.prisma.customerContext.findMany({
      where: {
        tenantId,
        needsFollowUp: true,
      },
      orderBy: {
        followUpDeadline: 'asc',
      },
    });

    return dbContexts.map((db: DbCustomerContext) => this.mapDbToContext(db));
  }

  /**
   * Get active conversations for a tenant
   */
  async getActiveConversations(tenantId: string): Promise<CustomerContext[]> {
    // Try cache first for active conversations
    const cachedContexts = await this.cache.getContextsByTenant(tenantId);
    const activeFromCache = cachedContexts.filter((c) => c.currentState.activeConversation);

    if (activeFromCache.length > 0) {
      return activeFromCache;
    }

    // Fall back to DB
    const dbContexts = await this.prisma.customerContext.findMany({
      where: {
        tenantId,
        activeConversation: true,
      },
    });

    return dbContexts.map((db: DbCustomerContext) => this.mapDbToContext(db));
  }

  /**
   * Delete customer context (for GDPR compliance)
   */
  async deleteContext(tenantId: string, customerId: string): Promise<void> {
    // Verify tenant ownership
    const context = await this.prisma.customerContext.findFirst({
      where: {
        customerId,
        tenantId,
      },
    });

    if (!context) {
      throw new NotFoundException(`Context not found for customer ${customerId}`);
    }

    // Delete from PostgreSQL
    await this.prisma.customerContext.delete({
      where: { customerId },
    });

    // Delete from cache
    await this.cache.deleteContext(tenantId, customerId);

    this.logger.log(`Deleted context for customer ${customerId} in tenant ${tenantId}`);
  }

  /**
   * Map database record to CustomerContext object
   */
  private mapDbToContext(db: DbCustomerContext): CustomerContext {
    return {
      id: db.id,
      tenantId: db.tenantId,
      customerId: db.customerId,
      currentState: {
        activeConversation: db.activeConversation,
        channel: db.currentChannel as Channel | null,
        intent: db.currentIntent as Intent | null,
        sentiment: db.currentSentiment as Sentiment | null,
        entities: (db.currentEntities as Record<string, unknown>) || {},
        awaitingInput: db.awaitingInput,
      },
      interactionSummary: {
        totalCalls: db.totalCalls,
        totalMessages: db.totalMessages,
        totalBookings: db.totalBookings,
        lastContactAt: db.lastContactAt,
        preferredChannel: db.preferredChannel as Channel | null,
      },
      conversationHistory: (db.conversationHistory as ConversationHistoryEntry[]) || [],
      reminderPreferences: (db.reminderPreferences as ReminderPreferences) || {
        enabled: true,
        channels: ['sms'],
        advanceHours: 24,
      },
      flags: {
        vip: db.customer?.vip || false,
        blacklisted: db.customer?.blacklisted || false,
        needsFollowUp: db.needsFollowUp,
        followUpReason: db.followUpReason,
        followUpDeadline: db.followUpDeadline,
      },
      cacheVersion: db.cacheVersion,
      lastSyncedAt: db.lastSyncedAt,
      createdAt: db.createdAt,
      updatedAt: db.updatedAt,
    };
  }
}
