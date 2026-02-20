import { Injectable, Logger } from '@nestjs/common';

/**
 * Metrics for event processing
 */
export interface EventMetrics {
  totalProcessed: number;
  successCount: number;
  failureCount: number;
  totalProcessingTimeMs: number;
  lastProcessedAt?: Date;
}

/**
 * Context for error logging
 */
export interface EventErrorContext {
  eventType: string;
  callId?: string;
  tenantId?: string;
  vapiCallId?: string;
  timestamp: string;
  processingTimeMs: number;
}

@Injectable()
export class VapiWebhookMetricsService {
  private readonly logger = new Logger(VapiWebhookMetricsService.name);

  /**
   * Maximum number of event types to track to prevent memory leak.
   * When exceeded, oldest entries are evicted (LRU-style).
   */
  private readonly MAX_EVENT_TYPES = 100;

  /**
   * Metrics tracking for each event type
   */
  private readonly eventMetrics: Map<string, EventMetrics> = new Map();

  /**
   * Tracks insertion order for LRU eviction
   */
  private readonly insertionOrder: string[] = [];

  /**
   * Record metrics for event processing.
   * Implements LRU eviction when MAX_EVENT_TYPES is exceeded.
   */
  recordEventMetrics(eventType: string, success: boolean, processingTimeMs: number): void {
    let metrics = this.eventMetrics.get(eventType);

    if (!metrics) {
      // Evict oldest entry if at capacity
      if (this.eventMetrics.size >= this.MAX_EVENT_TYPES) {
        const oldest = this.insertionOrder.shift();
        if (oldest) {
          this.eventMetrics.delete(oldest);
          this.logger.debug(`Evicted oldest event type metrics: ${oldest}`);
        }
      }

      metrics = {
        totalProcessed: 0,
        successCount: 0,
        failureCount: 0,
        totalProcessingTimeMs: 0,
      };
      this.eventMetrics.set(eventType, metrics);
      this.insertionOrder.push(eventType);
    }

    metrics.totalProcessed++;
    metrics.totalProcessingTimeMs += processingTimeMs;
    metrics.lastProcessedAt = new Date();

    if (success) {
      metrics.successCount++;
    } else {
      metrics.failureCount++;
    }

    // Log metrics periodically (every 100 events of this type)
    if (metrics.totalProcessed % 100 === 0) {
      const avgProcessingTime = metrics.totalProcessingTimeMs / metrics.totalProcessed;
      const successRate = (metrics.successCount / metrics.totalProcessed * 100).toFixed(2);

      this.logger.log(`Event metrics for ${eventType}`, {
        eventType,
        totalProcessed: metrics.totalProcessed,
        successCount: metrics.successCount,
        failureCount: metrics.failureCount,
        avgProcessingTimeMs: avgProcessingTime.toFixed(2),
        successRate: `${successRate}%`,
      });
    }
  }

  /**
   * Log detailed error with context
   */
  logEventError(error: unknown, context: EventErrorContext): void {
    const errorMessage = error instanceof Error ? error.message : String(error);
    const errorStack = error instanceof Error ? error.stack : undefined;

    this.logger.error(`Failed to handle Vapi event: ${context.eventType}`, {
      error: errorMessage,
      stack: errorStack,
      ...context,
    });
  }

  /**
   * Get current event metrics (useful for monitoring endpoints)
   */
  getEventMetrics(): Record<string, EventMetrics> {
    const result: Record<string, EventMetrics> = {};
    this.eventMetrics.forEach((value, key) => {
      result[key] = { ...value };
    });
    return result;
  }
}
