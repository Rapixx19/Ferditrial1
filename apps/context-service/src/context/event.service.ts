import { Injectable, Logger } from '@nestjs/common';
import { CacheService } from './cache.service';
import { ContextEvent, ContextEventType } from '@vecterai/shared-types';

/**
 * Event publishing service for analytics and webhooks
 * Publishes context events (in-memory mode, events are logged but not distributed)
 *
 * For distributed deployments, consider:
 * - Using a message queue (RabbitMQ, SQS)
 * - Using PostgreSQL NOTIFY/LISTEN
 * - Using a dedicated event bus
 */
@Injectable()
export class EventService {
  private readonly logger = new Logger(EventService.name);
  private readonly CHANNEL_PREFIX = 'vecterai:events';

  constructor(private readonly cacheService: CacheService) {}

  /**
   * Publish a context event
   * @param type - Event type
   * @param tenantId - Tenant identifier
   * @param customerId - Customer identifier
   * @param data - Additional event data
   */
  async publish(
    type: ContextEventType,
    tenantId: string,
    customerId: string,
    data: Record<string, unknown> = {},
  ): Promise<void> {
    const event: ContextEvent = {
      type,
      tenantId,
      customerId,
      timestamp: new Date(),
      data,
    };

    // Publish to tenant-specific channel
    const tenantChannel = `${this.CHANNEL_PREFIX}:${tenantId}`;
    await this.cacheService.publish(tenantChannel, event);

    // Publish to global analytics channel
    const globalChannel = `${this.CHANNEL_PREFIX}:all`;
    await this.cacheService.publish(globalChannel, event);

    this.logger.debug(`Published ${type} event for customer ${customerId}`);
  }

  /**
   * Publish context created event
   */
  async onContextCreated(tenantId: string, customerId: string): Promise<void> {
    await this.publish('context_created', tenantId, customerId);
  }

  /**
   * Publish context updated event
   */
  async onContextUpdated(
    tenantId: string,
    customerId: string,
    changes: Record<string, unknown>,
  ): Promise<void> {
    await this.publish('context_updated', tenantId, customerId, { changes });
  }

  /**
   * Publish conversation started event
   */
  async onConversationStarted(
    tenantId: string,
    customerId: string,
    channel: string,
  ): Promise<void> {
    await this.publish('conversation_started', tenantId, customerId, { channel });
  }

  /**
   * Publish conversation ended event
   */
  async onConversationEnded(
    tenantId: string,
    customerId: string,
    channel: string,
    outcome: string,
  ): Promise<void> {
    await this.publish('conversation_ended', tenantId, customerId, { channel, outcome });
  }

  /**
   * Publish intent detected event
   */
  async onIntentDetected(
    tenantId: string,
    customerId: string,
    intent: string,
    confidence: number,
  ): Promise<void> {
    await this.publish('intent_detected', tenantId, customerId, { intent, confidence });
  }

  /**
   * Publish sentiment changed event
   */
  async onSentimentChanged(
    tenantId: string,
    customerId: string,
    previousSentiment: string | null,
    newSentiment: string,
  ): Promise<void> {
    await this.publish('sentiment_changed', tenantId, customerId, {
      previousSentiment,
      newSentiment,
    });
  }

  /**
   * Publish escalation triggered event
   */
  async onEscalationTriggered(tenantId: string, customerId: string, reason: string): Promise<void> {
    await this.publish('escalation_triggered', tenantId, customerId, { reason });
  }

  /**
   * Publish follow-up scheduled event
   */
  async onFollowUpScheduled(
    tenantId: string,
    customerId: string,
    reason: string,
    deadline: Date,
  ): Promise<void> {
    await this.publish('followup_scheduled', tenantId, customerId, {
      reason,
      deadline: deadline.toISOString(),
    });
  }
}
