import { Logger } from '@nestjs/common';
import Redis from 'ioredis';
import { CacheAdapter } from '../interfaces/cache-adapter.interface.js';

/**
 * Redis configuration options.
 */
export interface RedisAdapterOptions {
  url?: string;
  host?: string;
  port?: number;
  password?: string;
  db?: number;
  keyPrefix?: string;
  maxRetriesPerRequest?: number;
  retryDelayOnFailover?: number;
}

/**
 * Redis cache adapter.
 * Production-ready distributed cache using ioredis.
 *
 * Features:
 * - Automatic reconnection
 * - Key prefixing for namespace isolation
 * - Full Redis command support
 * - Cluster-ready (can be extended)
 */
export class RedisAdapter implements CacheAdapter {
  private readonly logger = new Logger(RedisAdapter.name);
  private readonly client: Redis;
  private readonly keyPrefix: string;
  private connected = false;

  constructor(options: RedisAdapterOptions = {}) {
    this.keyPrefix = options.keyPrefix || 'vecterai:';

    // Parse connection options
    if (options.url) {
      this.client = new Redis(options.url, {
        maxRetriesPerRequest: options.maxRetriesPerRequest ?? 3,
        retryStrategy: (times: number) => {
          if (times > 10) {
            this.logger.error('Redis: Max reconnection attempts reached');
            return null; // Stop retrying
          }
          const delay = Math.min(times * 100, 3000);
          this.logger.warn(`Redis: Reconnecting in ${delay}ms (attempt ${times})`);
          return delay;
        },
        lazyConnect: false,
      });
    } else {
      this.client = new Redis({
        host: options.host || 'localhost',
        port: options.port || 6379,
        password: options.password,
        db: options.db || 0,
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
      });
    }

    // Connection event handlers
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

    this.client.on('reconnecting', () => {
      this.logger.log('Redis: Reconnecting...');
    });

    this.client.on('end', () => {
      this.connected = false;
      this.logger.log('Redis: Connection ended');
    });
  }

  /**
   * Prefixes a key with the configured namespace.
   */
  private prefixKey(key: string): string {
    return `${this.keyPrefix}${key}`;
  }

  /**
   * Removes the prefix from a key (for keys() results).
   */
  private unprefixKey(key: string): string {
    return key.startsWith(this.keyPrefix) ? key.slice(this.keyPrefix.length) : key;
  }

  // ==========================================================================
  // Basic Operations
  // ==========================================================================

  async get(key: string): Promise<string | null> {
    try {
      return await this.client.get(this.prefixKey(key));
    } catch (err) {
      this.logger.error(`Redis GET error: ${(err as Error).message}`);
      return null;
    }
  }

  async set(key: string, value: string, ttl?: number): Promise<boolean> {
    try {
      if (ttl) {
        await this.client.setex(this.prefixKey(key), ttl, value);
      } else {
        await this.client.set(this.prefixKey(key), value);
      }
      return true;
    } catch (err) {
      this.logger.error(`Redis SET error: ${(err as Error).message}`);
      return false;
    }
  }

  async del(key: string): Promise<number> {
    try {
      return await this.client.del(this.prefixKey(key));
    } catch (err) {
      this.logger.error(`Redis DEL error: ${(err as Error).message}`);
      return 0;
    }
  }

  async exists(key: string): Promise<boolean> {
    try {
      const result = await this.client.exists(this.prefixKey(key));
      return result === 1;
    } catch (err) {
      this.logger.error(`Redis EXISTS error: ${(err as Error).message}`);
      return false;
    }
  }

  // ==========================================================================
  // TTL Operations
  // ==========================================================================

  async expire(key: string, ttl: number): Promise<boolean> {
    try {
      const result = await this.client.expire(this.prefixKey(key), ttl);
      return result === 1;
    } catch (err) {
      this.logger.error(`Redis EXPIRE error: ${(err as Error).message}`);
      return false;
    }
  }

  async ttl(key: string): Promise<number> {
    try {
      return await this.client.ttl(this.prefixKey(key));
    } catch (err) {
      this.logger.error(`Redis TTL error: ${(err as Error).message}`);
      return -2;
    }
  }

  async setWithExpiry(key: string, value: string, ttl: number): Promise<boolean> {
    try {
      await this.client.setex(this.prefixKey(key), ttl, value);
      return true;
    } catch (err) {
      this.logger.error(`Redis SETEX error: ${(err as Error).message}`);
      return false;
    }
  }

  // ==========================================================================
  // Atomic Operations
  // ==========================================================================

  async setNX(key: string, value: string, ttlSeconds?: number): Promise<boolean> {
    try {
      let result: string | null;
      if (ttlSeconds) {
        // SET key value NX EX ttl — atomic set-if-not-exists with expiry
        result = await this.client.set(this.prefixKey(key), value, 'EX', ttlSeconds, 'NX');
      } else {
        result = await this.client.set(this.prefixKey(key), value, 'NX');
      }
      // Redis returns 'OK' if the key was set, null if it already existed
      return result === 'OK';
    } catch (err) {
      this.logger.error(`Redis SETNX error: ${(err as Error).message}`);
      return false;
    }
  }

  async incr(key: string): Promise<number> {
    try {
      return await this.client.incr(this.prefixKey(key));
    } catch (err) {
      this.logger.error(`Redis INCR error: ${(err as Error).message}`);
      return 0;
    }
  }

  // ==========================================================================
  // Set Operations
  // ==========================================================================

  async sadd(key: string, member: string): Promise<number> {
    try {
      return await this.client.sadd(this.prefixKey(key), member);
    } catch (err) {
      this.logger.error(`Redis SADD error: ${(err as Error).message}`);
      return 0;
    }
  }

  async smembers(key: string): Promise<string[]> {
    try {
      return await this.client.smembers(this.prefixKey(key));
    } catch (err) {
      this.logger.error(`Redis SMEMBERS error: ${(err as Error).message}`);
      return [];
    }
  }

  async srem(key: string, member: string): Promise<number> {
    try {
      return await this.client.srem(this.prefixKey(key), member);
    } catch (err) {
      this.logger.error(`Redis SREM error: ${(err as Error).message}`);
      return 0;
    }
  }

  async expireSet(key: string, ttl: number): Promise<boolean> {
    // Redis sets can have TTL directly
    return this.expire(key, ttl);
  }

  async delSet(key: string): Promise<number> {
    return this.del(key);
  }

  // ==========================================================================
  // Pattern Matching
  // ==========================================================================

  async keys(pattern: string): Promise<string[]> {
    try {
      const prefixedPattern = this.prefixKey(pattern);
      const keys = await this.client.keys(prefixedPattern);
      return keys.map((k) => this.unprefixKey(k));
    } catch (err) {
      this.logger.error(`Redis KEYS error: ${(err as Error).message}`);
      return [];
    }
  }

  // ==========================================================================
  // Health & Connection
  // ==========================================================================

  isConnected(): boolean {
    return this.connected && this.client.status === 'ready';
  }

  async ping(): Promise<boolean> {
    try {
      const result = await this.client.ping();
      return result === 'PONG';
    } catch (err) {
      this.logger.error(`Redis PING error: ${(err as Error).message}`);
      return false;
    }
  }

  async disconnect(): Promise<void> {
    try {
      await this.client.quit();
      this.connected = false;
      this.logger.log('Redis: Disconnected gracefully');
    } catch (err) {
      this.logger.error(`Redis disconnect error: ${(err as Error).message}`);
      // Force disconnect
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
