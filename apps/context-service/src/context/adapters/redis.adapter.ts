import { Logger } from '@nestjs/common';
import Redis from 'ioredis';
import { CustomerContext } from '@vecterai/shared-types';
import type { ContextCacheAdapter } from '../interfaces/context-cache-adapter.interface';

/**
 * Redis configuration options.
 */
export interface RedisContextAdapterOptions {
  url?: string;
  host?: string;
  port?: number;
  password?: string;
  db?: number;
  keyPrefix?: string;
  maxRetriesPerRequest?: number;
}

/**
 * Redis context cache adapter.
 * Production-ready distributed cache with pub/sub support.
 *
 * Features:
 * - Automatic reconnection
 * - Key prefixing for namespace isolation
 * - Pub/Sub for distributed event notification
 * - Cluster-ready (can be extended)
 */
export class RedisContextAdapter implements ContextCacheAdapter {
  private readonly logger = new Logger(RedisContextAdapter.name);
  private readonly client: Redis;
  private readonly subscriber: Redis;
  private readonly keyPrefix: string;
  private connected = false;
  private readonly subscriptionHandlers = new Map<string, (event: unknown) => void>();

  constructor(options: RedisContextAdapterOptions = {}) {
    this.keyPrefix = options.keyPrefix || 'vecterai:ctx:';

    const connectionOptions = {
      maxRetriesPerRequest: options.maxRetriesPerRequest ?? 3,
      retryStrategy: (times: number) => {
        if (times > 10) {
          this.logger.error('Redis: Max reconnection attempts reached');
          return null;
        }
        const delay = Math.min(times * 100, 3000);
        this.logger.warn(`Redis: Reconnecting in ${delay}ms (attempt ${times})`);
        return delay;
      },
      lazyConnect: false,
    };

    // Create main client for cache operations
    if (options.url) {
      this.client = new Redis(options.url, connectionOptions);
      this.subscriber = new Redis(options.url, connectionOptions);
    } else {
      const hostOptions = {
        host: options.host || 'localhost',
        port: options.port || 6379,
        password: options.password,
        db: options.db || 0,
        ...connectionOptions,
      };
      this.client = new Redis(hostOptions);
      this.subscriber = new Redis(hostOptions);
    }

    // Connection event handlers for main client
    this.client.on('connect', () => {
      this.connected = true;
      this.logger.log('Redis: Connected');
    });

    this.client.on('ready', () => {
      this.connected = true;
      this.logger.log('Redis: Ready to accept commands');
    });

    this.client.on('error', (err: Error) => {
      this.logger.error(`Redis: Error - ${err.message}`);
    });

    this.client.on('close', () => {
      this.connected = false;
      this.logger.warn('Redis: Connection closed');
    });

    // Set up subscriber message handler
    this.subscriber.on('message', (channel: string, message: string) => {
      const handler = this.subscriptionHandlers.get(channel);
      if (handler) {
        try {
          const event = JSON.parse(message);
          handler(event);
        } catch (error) {
          this.logger.error(`Error parsing pub/sub message on ${channel}`, error);
        }
      }
    });
  }

  /**
   * Prefixes a key with the configured namespace.
   */
  private prefixKey(key: string): string {
    return `${this.keyPrefix}${key}`;
  }

  /**
   * JSON date reviver for parsing ISO date strings
   */
  private dateReviver(_key: string, value: unknown): unknown {
    if (typeof value === 'string') {
      const dateRegex = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}.\d{3}Z$/;
      if (dateRegex.test(value)) {
        return new Date(value);
      }
    }
    return value;
  }

  // ==========================================================================
  // Context Operations
  // ==========================================================================

  async getContext(key: string): Promise<CustomerContext | null> {
    try {
      const data = await this.client.get(this.prefixKey(key));
      if (!data) {
        this.logger.debug(`Cache miss for ${key}`);
        return null;
      }

      this.logger.debug(`Cache hit for ${key}`);
      return JSON.parse(data, this.dateReviver);
    } catch (error) {
      this.logger.error(`Error reading from cache: ${key}`, error);
      return null;
    }
  }

  async setContext(key: string, context: CustomerContext, ttlSeconds: number): Promise<void> {
    try {
      const data = JSON.stringify(context);
      await this.client.setex(this.prefixKey(key), ttlSeconds, data);
      this.logger.debug(`Cached context for ${key} with TTL ${ttlSeconds}s`);
    } catch (error) {
      this.logger.error(`Error writing to cache: ${key}`, error);
      throw error;
    }
  }

  async deleteContext(key: string): Promise<void> {
    try {
      await this.client.del(this.prefixKey(key));
      this.logger.debug(`Deleted cache for ${key}`);
    } catch (error) {
      this.logger.error(`Error deleting from cache: ${key}`, error);
      throw error;
    }
  }

  async refreshTTL(key: string, ttlSeconds: number): Promise<void> {
    try {
      await this.client.expire(this.prefixKey(key), ttlSeconds);
      this.logger.debug(`Refreshed TTL for ${key}`);
    } catch (error) {
      this.logger.error(`Error refreshing TTL: ${key}`, error);
    }
  }

  async exists(key: string): Promise<boolean> {
    try {
      const result = await this.client.exists(this.prefixKey(key));
      return result === 1;
    } catch (error) {
      this.logger.error(`Error checking existence: ${key}`, error);
      return false;
    }
  }

  async getContextsByPattern(pattern: string): Promise<CustomerContext[]> {
    try {
      const prefixedPattern = this.prefixKey(pattern);
      const keys = await this.client.keys(prefixedPattern);

      if (keys.length === 0) {
        return [];
      }

      const results: CustomerContext[] = [];
      const values = await this.client.mget(...keys);

      for (const value of values) {
        if (value) {
          try {
            const context = JSON.parse(value, this.dateReviver);
            results.push(context);
          } catch {
            // Skip malformed entries
          }
        }
      }

      return results;
    } catch (error) {
      this.logger.error(`Error getting contexts by pattern: ${pattern}`, error);
      return [];
    }
  }

  // ==========================================================================
  // Pub/Sub Operations
  // ==========================================================================

  async publish(channel: string, event: unknown): Promise<void> {
    try {
      const message = JSON.stringify(event);
      await this.client.publish(channel, message);
      this.logger.debug(`Event published to ${channel}`);
    } catch (error) {
      this.logger.error(`Error publishing to ${channel}`, error);
    }
  }

  async subscribe(channel: string, handler: (event: unknown) => void): Promise<void> {
    try {
      this.subscriptionHandlers.set(channel, handler);
      await this.subscriber.subscribe(channel);
      this.logger.debug(`Subscribed to ${channel}`);
    } catch (error) {
      this.logger.error(`Error subscribing to ${channel}`, error);
    }
  }

  async unsubscribe(channel: string): Promise<void> {
    try {
      this.subscriptionHandlers.delete(channel);
      await this.subscriber.unsubscribe(channel);
      this.logger.debug(`Unsubscribed from ${channel}`);
    } catch (error) {
      this.logger.error(`Error unsubscribing from ${channel}`, error);
    }
  }

  // ==========================================================================
  // Health & Connection
  // ==========================================================================

  isConnected(): boolean {
    return this.connected && this.client.status === 'ready';
  }

  async disconnect(): Promise<void> {
    try {
      // Unsubscribe from all channels
      for (const channel of this.subscriptionHandlers.keys()) {
        await this.subscriber.unsubscribe(channel);
      }
      this.subscriptionHandlers.clear();

      await this.subscriber.quit();
      await this.client.quit();
      this.connected = false;
      this.logger.log('Redis: Disconnected gracefully');
    } catch (error) {
      this.logger.error(`Redis disconnect error: ${(error as Error).message}`);
      this.subscriber.disconnect();
      this.client.disconnect();
    }
  }

  /**
   * Get the underlying Redis client for advanced operations.
   * Use with caution - prefer adapter methods when possible.
   */
  getClient(): Redis {
    return this.client;
  }
}
