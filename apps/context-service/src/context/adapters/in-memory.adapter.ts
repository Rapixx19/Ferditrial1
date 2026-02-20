import { Logger } from '@nestjs/common';
import { CustomerContext } from '@vecterai/shared-types';
import type { ContextCacheAdapter } from '../interfaces/context-cache-adapter.interface';

/**
 * Entry stored in the cache with TTL support.
 */
interface CacheEntry {
  value: string;
  expiresAt: number | null;
}

/**
 * In-memory context cache adapter.
 * Provides a Map-based cache with TTL support.
 *
 * Suitable for:
 * - Single-instance deployments
 * - Development and testing
 * - MVP phase
 */
export class InMemoryContextAdapter implements ContextCacheAdapter {
  private readonly logger = new Logger(InMemoryContextAdapter.name);
  private readonly cache = new Map<string, CacheEntry>();
  private readonly subscriptions = new Map<string, Set<(event: unknown) => void>>();
  private cleanupInterval: NodeJS.Timeout | null = null;
  private connected = true;

  constructor() {
    // Run cleanup every minute to remove expired entries
    this.cleanupInterval = setInterval(() => this.cleanup(), 60000);
    this.logger.log('In-memory context cache adapter initialized');
  }

  // ==========================================================================
  // Context Operations
  // ==========================================================================

  async getContext(key: string): Promise<CustomerContext | null> {
    try {
      const entry = this.cache.get(key);
      if (!entry) {
        this.logger.debug(`Cache miss for ${key}`);
        return null;
      }

      // Check if expired
      if (entry.expiresAt !== null && Date.now() > entry.expiresAt) {
        this.cache.delete(key);
        this.logger.debug(`Cache expired for ${key}`);
        return null;
      }

      this.logger.debug(`Cache hit for ${key}`);
      return JSON.parse(entry.value, this.dateReviver);
    } catch (error) {
      this.logger.error(`Error reading from cache: ${key}`, error);
      return null;
    }
  }

  async setContext(key: string, context: CustomerContext, ttlSeconds: number): Promise<void> {
    try {
      const entry: CacheEntry = {
        value: JSON.stringify(context),
        expiresAt: Date.now() + ttlSeconds * 1000,
      };
      this.cache.set(key, entry);
      this.logger.debug(`Cached context for ${key} with TTL ${ttlSeconds}s`);
    } catch (error) {
      this.logger.error(`Error writing to cache: ${key}`, error);
      throw error;
    }
  }

  async deleteContext(key: string): Promise<void> {
    try {
      this.cache.delete(key);
      this.logger.debug(`Deleted cache for ${key}`);
    } catch (error) {
      this.logger.error(`Error deleting from cache: ${key}`, error);
      throw error;
    }
  }

  async refreshTTL(key: string, ttlSeconds: number): Promise<void> {
    try {
      const entry = this.cache.get(key);
      if (entry) {
        entry.expiresAt = Date.now() + ttlSeconds * 1000;
        this.logger.debug(`Refreshed TTL for ${key}`);
      }
    } catch (error) {
      this.logger.error(`Error refreshing TTL: ${key}`, error);
    }
  }

  async exists(key: string): Promise<boolean> {
    try {
      const entry = this.cache.get(key);
      if (!entry) {
        return false;
      }
      // Check if expired
      if (entry.expiresAt !== null && Date.now() > entry.expiresAt) {
        this.cache.delete(key);
        return false;
      }
      return true;
    } catch (error) {
      this.logger.error(`Error checking existence: ${key}`, error);
      return false;
    }
  }

  async getContextsByPattern(pattern: string): Promise<CustomerContext[]> {
    try {
      const results: CustomerContext[] = [];
      const now = Date.now();
      // Convert glob pattern to regex
      const regex = new RegExp('^' + pattern.replace(/\*/g, '.*').replace(/\?/g, '.') + '$');

      for (const [key, entry] of this.cache.entries()) {
        if (regex.test(key)) {
          // Check if expired
          if (entry.expiresAt !== null && now > entry.expiresAt) {
            this.cache.delete(key);
            continue;
          }
          try {
            const context = JSON.parse(entry.value, this.dateReviver);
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
    // In-memory pub/sub - notify local subscribers only
    const handlers = this.subscriptions.get(channel);
    if (handlers) {
      for (const handler of handlers) {
        try {
          handler(event);
        } catch (error) {
          this.logger.error(`Error in subscription handler for ${channel}`, error);
        }
      }
    }
    this.logger.debug(`Event published to ${channel} (in-memory mode - local only)`);
  }

  async subscribe(channel: string, handler: (event: unknown) => void): Promise<void> {
    let handlers = this.subscriptions.get(channel);
    if (!handlers) {
      handlers = new Set();
      this.subscriptions.set(channel, handlers);
    }
    handlers.add(handler);
    this.logger.debug(`Subscribed to ${channel}`);
  }

  async unsubscribe(channel: string): Promise<void> {
    this.subscriptions.delete(channel);
    this.logger.debug(`Unsubscribed from ${channel}`);
  }

  // ==========================================================================
  // Health & Connection
  // ==========================================================================

  isConnected(): boolean {
    return this.connected;
  }

  async disconnect(): Promise<void> {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
    this.connected = false;
    this.cache.clear();
    this.subscriptions.clear();
    this.logger.log('In-memory context cache adapter disconnected');
  }

  // ==========================================================================
  // Private Methods
  // ==========================================================================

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

  private cleanup(): void {
    const now = Date.now();
    let cleaned = 0;

    for (const [key, entry] of this.cache.entries()) {
      if (entry.expiresAt !== null && now > entry.expiresAt) {
        this.cache.delete(key);
        cleaned++;
      }
    }

    if (cleaned > 0) {
      this.logger.debug(`Cache cleanup: removed ${cleaned} expired entries`);
    }
  }
}
