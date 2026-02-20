import { Injectable, Inject, OnModuleDestroy, Logger } from '@nestjs/common';
import type { CacheAdapter } from './interfaces/cache-adapter.interface.js';
import { CACHE_ADAPTER } from './interfaces/cache-adapter.interface.js';

/**
 * Cache service facade.
 * Delegates to the injected cache adapter (in-memory or Redis).
 *
 * Usage:
 *   @Injectable()
 *   class MyService {
 *     constructor(private cache: CacheService) {}
 *
 *     async example() {
 *       await this.cache.set('key', 'value', 300);
 *       const value = await this.cache.get('key');
 *     }
 *   }
 */
@Injectable()
export class CacheService implements OnModuleDestroy {
  private readonly logger = new Logger(CacheService.name);

  constructor(
    @Inject(CACHE_ADAPTER)
    private readonly adapter: CacheAdapter,
  ) {
    this.logger.log('CacheService initialized');
  }

  // ==========================================================================
  // Basic Operations
  // ==========================================================================

  /**
   * Gets a value from the cache by key.
   * @param key - The cache key
   * @returns The value or null if not found or expired
   */
  async get(key: string): Promise<string | null> {
    return this.adapter.get(key);
  }

  /**
   * Sets a value in the cache.
   * @param key - The cache key
   * @param value - The value to store
   * @param ttl - Optional TTL in seconds
   * @returns true if successful
   */
  async set(key: string, value: string, ttl?: number): Promise<boolean> {
    return this.adapter.set(key, value, ttl);
  }

  /**
   * Deletes a key from the cache.
   * @param key - The cache key to delete
   * @returns The number of keys deleted (0 or 1)
   */
  async del(key: string): Promise<number> {
    return this.adapter.del(key);
  }

  /**
   * Checks if a key exists in the cache.
   * @param key - The cache key to check
   * @returns true if the key exists and is not expired
   */
  async exists(key: string): Promise<boolean> {
    return this.adapter.exists(key);
  }

  // ==========================================================================
  // TTL Operations
  // ==========================================================================

  /**
   * Sets an expiry time on a key.
   * @param key - The cache key
   * @param ttl - TTL in seconds
   * @returns true if the timeout was set
   */
  async expire(key: string, ttl: number): Promise<boolean> {
    return this.adapter.expire(key, ttl);
  }

  /**
   * Gets the TTL of a key in seconds.
   * @param key - The cache key
   * @returns TTL in seconds, -1 if no expiry, -2 if key doesn't exist
   */
  async ttl(key: string): Promise<number> {
    return this.adapter.ttl(key);
  }

  /**
   * Sets a value with expiry in a single atomic operation.
   * @param key - The cache key
   * @param value - The value to store
   * @param ttl - TTL in seconds
   * @returns true if successful
   */
  async setWithExpiry(key: string, value: string, ttl: number): Promise<boolean> {
    return this.adapter.setWithExpiry(key, value, ttl);
  }

  // ==========================================================================
  // Atomic Operations
  // ==========================================================================

  /**
   * Atomically sets a key only if it does not already exist.
   * Used for distributed locking and preventing race conditions.
   * @param key - The cache key
   * @param value - The value to store
   * @param ttlSeconds - Optional TTL in seconds
   * @returns true if the key was set (did not exist), false if it already existed
   */
  async setNX(key: string, value: string, ttlSeconds?: number): Promise<boolean> {
    return this.adapter.setNX(key, value, ttlSeconds);
  }

  /**
   * Increments a numeric value in the cache.
   * @param key - The cache key
   * @returns The new value after incrementing
   */
  async incr(key: string): Promise<number> {
    return this.adapter.incr(key);
  }

  // ==========================================================================
  // Set Operations
  // ==========================================================================

  /**
   * Adds a member to a set.
   * @param key - The set key
   * @param member - The member to add
   * @returns 1 if added, 0 if already existed
   */
  async sadd(key: string, member: string): Promise<number> {
    return this.adapter.sadd(key, member);
  }

  /**
   * Gets all members of a set.
   * @param key - The set key
   * @returns Array of members
   */
  async smembers(key: string): Promise<string[]> {
    return this.adapter.smembers(key);
  }

  /**
   * Removes a member from a set.
   * @param key - The set key
   * @param member - The member to remove
   * @returns 1 if removed, 0 if not found
   */
  async srem(key: string, member: string): Promise<number> {
    return this.adapter.srem(key, member);
  }

  /**
   * Sets expiry on a set key.
   * @param key - The set key
   * @param ttl - TTL in seconds
   * @returns true if successful
   */
  async expireSet(key: string, ttl: number): Promise<boolean> {
    return this.adapter.expireSet(key, ttl);
  }

  /**
   * Deletes a set.
   * @param key - The set key
   * @returns 1 if deleted, 0 if not found
   */
  async delSet(key: string): Promise<number> {
    return this.adapter.delSet(key);
  }

  // ==========================================================================
  // Pattern Matching
  // ==========================================================================

  /**
   * Gets all keys matching a pattern (supports * wildcard).
   * @param pattern - The pattern to match
   * @returns Array of matching keys
   */
  async keys(pattern: string): Promise<string[]> {
    return this.adapter.keys(pattern);
  }

  // ==========================================================================
  // Health & Connection
  // ==========================================================================

  /**
   * Checks if the cache is available.
   * @returns true if connected/available
   */
  isConnected(): boolean {
    return this.adapter.isConnected();
  }

  /**
   * Ping the cache to verify connectivity.
   * @returns true if successful
   */
  async ping(): Promise<boolean> {
    return this.adapter.ping();
  }

  /**
   * Cleanup resources when the module is destroyed.
   */
  async onModuleDestroy(): Promise<void> {
    this.logger.log('CacheService shutting down');
    await this.adapter.disconnect();
  }
}
