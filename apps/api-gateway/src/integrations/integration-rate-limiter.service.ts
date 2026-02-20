import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CacheService } from '../cache/cache.service.js';

/**
 * Rate limit exceeded error
 */
export class RateLimitExceededError extends Error {
  constructor(
    public readonly resource: string,
    public readonly limit: number,
    public readonly windowSeconds: number,
    public readonly retryAfterSeconds: number,
  ) {
    super(
      `Rate limit exceeded for ${resource}: ${limit} requests per ${windowSeconds}s. Retry after ${retryAfterSeconds}s`,
    );
    this.name = 'RateLimitExceededError';
  }
}

/**
 * Rate limit configuration
 */
export interface RateLimitConfig {
  limit: number; // Max requests allowed
  windowSeconds: number; // Time window in seconds
}

/**
 * Default rate limits per integration type
 */
const DEFAULT_RATE_LIMITS: Record<string, RateLimitConfig> = {
  sms: { limit: 60, windowSeconds: 60 }, // 60 SMS per minute
  whatsapp: { limit: 30, windowSeconds: 60 }, // 30 WhatsApp messages per minute
  bulkSms: { limit: 500, windowSeconds: 60 }, // 500 bulk SMS per minute
  // AI rate limits (per tenant)
  ai_chat: { limit: 60, windowSeconds: 60 }, // 60 AI chat requests per minute
  ai_classify: { limit: 120, windowSeconds: 60 }, // 120 intent classifications per minute
  ai_rag: { limit: 60, windowSeconds: 60 }, // 60 RAG queries per minute
  ai_batch: { limit: 10, windowSeconds: 60 }, // 10 batch AI operations per minute
};

/**
 * Service for rate limiting integration calls (SMS, WhatsApp, etc.)
 * Uses Redis/cache for distributed rate limiting
 */
@Injectable()
export class IntegrationRateLimiterService {
  private readonly logger = new Logger(IntegrationRateLimiterService.name);
  private readonly keyPrefix = 'rate_limit:';
  private readonly rateLimits: Record<string, RateLimitConfig>;

  constructor(
    private readonly cacheService: CacheService,
    private readonly configService: ConfigService,
  ) {
    // Load rate limits from config or use defaults
    this.rateLimits = {
      sms: {
        limit: this.configService.get<number>('SMS_RATE_LIMIT_PER_MINUTE', DEFAULT_RATE_LIMITS.sms.limit),
        windowSeconds: 60,
      },
      whatsapp: {
        limit: this.configService.get<number>('WHATSAPP_RATE_LIMIT_PER_MINUTE', DEFAULT_RATE_LIMITS.whatsapp.limit),
        windowSeconds: 60,
      },
      bulkSms: {
        limit: this.configService.get<number>('BULK_SMS_RATE_LIMIT_PER_MINUTE', DEFAULT_RATE_LIMITS.bulkSms.limit),
        windowSeconds: 60,
      },
      // AI rate limits
      ai_chat: {
        limit: this.configService.get<number>('AI_CHAT_RATE_LIMIT_PER_MINUTE', DEFAULT_RATE_LIMITS.ai_chat.limit),
        windowSeconds: 60,
      },
      ai_classify: {
        limit: this.configService.get<number>('AI_CLASSIFY_RATE_LIMIT_PER_MINUTE', DEFAULT_RATE_LIMITS.ai_classify.limit),
        windowSeconds: 60,
      },
      ai_rag: {
        limit: this.configService.get<number>('AI_RAG_RATE_LIMIT_PER_MINUTE', DEFAULT_RATE_LIMITS.ai_rag.limit),
        windowSeconds: 60,
      },
      ai_batch: {
        limit: this.configService.get<number>('AI_BATCH_RATE_LIMIT_PER_MINUTE', DEFAULT_RATE_LIMITS.ai_batch.limit),
        windowSeconds: 60,
      },
    };
  }

  /**
   * Check rate limit for a specific resource and tenant
   * @param resource - The resource type (sms, whatsapp, bulkSms)
   * @param tenantId - The tenant ID (or 'global' for system-wide limits)
   * @param count - Number of operations to reserve (default 1)
   * @throws RateLimitExceededError if limit is exceeded
   */
  async checkRateLimit(
    resource: string,
    tenantId: string,
    count: number = 1,
  ): Promise<void> {
    const config = this.rateLimits[resource];
    if (!config) {
      this.logger.warn(`No rate limit config for resource: ${resource}`);
      return;
    }

    const key = `${this.keyPrefix}${resource}:${tenantId}`;
    const now = Math.floor(Date.now() / 1000);
    const windowStart = now - config.windowSeconds;

    try {
      // Get current count from cache
      const dataStr = await this.cacheService.get(key);
      const data = dataStr ? JSON.parse(dataStr) as { count: number; windowStart: number } : null;

      if (!data || data.windowStart < windowStart) {
        // New window or expired, start fresh
        await this.cacheService.set(
          key,
          JSON.stringify({ count, windowStart: now }),
          config.windowSeconds,
        );
        return;
      }

      // Check if adding count would exceed limit
      if (data.count + count > config.limit) {
        const retryAfter = config.windowSeconds - (now - data.windowStart);
        this.logger.warn(
          `Rate limit exceeded for ${resource} tenant ${tenantId}: ${data.count}/${config.limit}`,
        );
        throw new RateLimitExceededError(
          resource,
          config.limit,
          config.windowSeconds,
          Math.max(1, retryAfter),
        );
      }

      // Increment count
      await this.cacheService.set(
        key,
        JSON.stringify({ count: data.count + count, windowStart: data.windowStart }),
        config.windowSeconds - (now - data.windowStart),
      );
    } catch (error) {
      if (error instanceof RateLimitExceededError) {
        throw error;
      }
      // Log but don't fail on cache errors - fail open for availability
      this.logger.error(`Rate limiter cache error for ${key}:`, error);
    }
  }

  /**
   * Get current usage for a resource and tenant
   */
  async getUsage(
    resource: string,
    tenantId: string,
  ): Promise<{ current: number; limit: number; remaining: number; windowSeconds: number } | null> {
    const config = this.rateLimits[resource];
    if (!config) {
      return null;
    }

    const key = `${this.keyPrefix}${resource}:${tenantId}`;

    try {
      const dataStr = await this.cacheService.get(key);
      const data = dataStr ? JSON.parse(dataStr) as { count: number; windowStart: number } : null;

      if (!data) {
        return {
          current: 0,
          limit: config.limit,
          remaining: config.limit,
          windowSeconds: config.windowSeconds,
        };
      }

      const now = Math.floor(Date.now() / 1000);
      const windowStart = now - config.windowSeconds;

      if (data.windowStart < windowStart) {
        return {
          current: 0,
          limit: config.limit,
          remaining: config.limit,
          windowSeconds: config.windowSeconds,
        };
      }

      return {
        current: data.count,
        limit: config.limit,
        remaining: Math.max(0, config.limit - data.count),
        windowSeconds: config.windowSeconds,
      };
    } catch (error) {
      this.logger.error(`Failed to get rate limit usage for ${key}:`, error);
      return null;
    }
  }

  /**
   * Reset rate limit for a resource and tenant (admin use)
   */
  async resetLimit(resource: string, tenantId: string): Promise<void> {
    const key = `${this.keyPrefix}${resource}:${tenantId}`;
    await this.cacheService.del(key);
    this.logger.log(`Rate limit reset for ${key}`);
  }
}
