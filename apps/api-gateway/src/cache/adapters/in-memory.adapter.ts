import { Logger } from '@nestjs/common';
import { CacheAdapter } from '../interfaces/cache-adapter.interface.js';

/**
 * Entry stored in the cache with TTL support.
 */
interface CacheEntry {
  value: string;
  expiresAt: number | null; // null means no expiration
}

/**
 * In-memory cache adapter.
 * Provides a Map-based cache with TTL support.
 *
 * Suitable for:
 * - Single-instance deployments
 * - Development and testing
 * - MVP phase
 */
export class InMemoryAdapter implements CacheAdapter {
  private readonly logger = new Logger(InMemoryAdapter.name);
  private readonly cache = new Map<string, CacheEntry>();
  private readonly sets = new Map<string, Set<string>>();
  private cleanupInterval: NodeJS.Timeout | null = null;
  private connected = true;

  constructor() {
    // Run cleanup every minute to remove expired entries
    this.cleanupInterval = setInterval(() => this.cleanup(), 60000);
    this.logger.log('In-memory cache adapter initialized');
  }

  // ==========================================================================
  // Basic Operations
  // ==========================================================================

  async get(key: string): Promise<string | null> {
    const entry = this.cache.get(key);

    if (!entry) {
      return null;
    }

    // Check if expired
    if (entry.expiresAt !== null && Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return null;
    }

    return entry.value;
  }

  async set(key: string, value: string, ttl?: number): Promise<boolean> {
    const entry: CacheEntry = {
      value,
      expiresAt: ttl ? Date.now() + ttl * 1000 : null,
    };
    this.cache.set(key, entry);
    return true;
  }

  async del(key: string): Promise<number> {
    const existed = this.cache.has(key);
    this.cache.delete(key);
    return existed ? 1 : 0;
  }

  async exists(key: string): Promise<boolean> {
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
  }

  // ==========================================================================
  // TTL Operations
  // ==========================================================================

  async expire(key: string, ttl: number): Promise<boolean> {
    const entry = this.cache.get(key);

    if (!entry) {
      return false;
    }

    entry.expiresAt = Date.now() + ttl * 1000;
    return true;
  }

  async ttl(key: string): Promise<number> {
    const entry = this.cache.get(key);

    if (!entry) {
      return -2;
    }

    // Check if expired
    if (entry.expiresAt !== null && Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return -2;
    }

    if (entry.expiresAt === null) {
      return -1;
    }

    return Math.max(0, Math.ceil((entry.expiresAt - Date.now()) / 1000));
  }

  async setWithExpiry(key: string, value: string, ttl: number): Promise<boolean> {
    return this.set(key, value, ttl);
  }

  // ==========================================================================
  // Atomic Operations
  // ==========================================================================

  async setNX(key: string, value: string, ttlSeconds?: number): Promise<boolean> {
    // Check if key already exists and is not expired
    const existing = this.cache.get(key);
    if (existing && (existing.expiresAt === null || Date.now() <= existing.expiresAt)) {
      return false; // Key exists — do not overwrite
    }

    // Key does not exist (or expired) — set it
    const entry: CacheEntry = {
      value,
      expiresAt: ttlSeconds ? Date.now() + ttlSeconds * 1000 : null,
    };
    this.cache.set(key, entry);
    return true;
  }

  async incr(key: string): Promise<number> {
    const entry = this.cache.get(key);
    let newValue = 1;

    if (entry && (entry.expiresAt === null || Date.now() <= entry.expiresAt)) {
      const currentValue = parseInt(entry.value, 10);
      newValue = isNaN(currentValue) ? 1 : currentValue + 1;
      entry.value = newValue.toString();
    } else {
      this.cache.set(key, { value: '1', expiresAt: null });
    }

    return newValue;
  }

  // ==========================================================================
  // Set Operations
  // ==========================================================================

  async sadd(key: string, member: string): Promise<number> {
    let set = this.sets.get(key);
    if (!set) {
      set = new Set();
      this.sets.set(key, set);
    }
    const existed = set.has(member);
    set.add(member);
    return existed ? 0 : 1;
  }

  async smembers(key: string): Promise<string[]> {
    const set = this.sets.get(key);
    return set ? Array.from(set) : [];
  }

  async srem(key: string, member: string): Promise<number> {
    const set = this.sets.get(key);
    if (!set) {
      return 0;
    }
    const existed = set.has(member);
    set.delete(member);
    if (set.size === 0) {
      this.sets.delete(key);
    }
    return existed ? 1 : 0;
  }

  async expireSet(key: string, ttl: number): Promise<boolean> {
    if (!this.sets.has(key)) {
      return false;
    }
    // Store TTL info in the regular cache
    await this.set(`__set_ttl:${key}`, 'exists', ttl);
    return true;
  }

  async delSet(key: string): Promise<number> {
    const existed = this.sets.has(key);
    this.sets.delete(key);
    this.cache.delete(`__set_ttl:${key}`);
    return existed ? 1 : 0;
  }

  // ==========================================================================
  // Pattern Matching
  // ==========================================================================

  async keys(pattern: string): Promise<string[]> {
    const regex = new RegExp('^' + pattern.replace(/\*/g, '.*').replace(/\?/g, '.') + '$');
    const result: string[] = [];

    for (const key of this.cache.keys()) {
      if (regex.test(key)) {
        const entry = this.cache.get(key);
        // Only include non-expired entries
        if (entry && (entry.expiresAt === null || Date.now() <= entry.expiresAt)) {
          result.push(key);
        }
      }
    }

    return result;
  }

  // ==========================================================================
  // Health & Connection
  // ==========================================================================

  isConnected(): boolean {
    return this.connected;
  }

  async ping(): Promise<boolean> {
    return true;
  }

  async disconnect(): Promise<void> {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
    this.connected = false;
    this.cache.clear();
    this.sets.clear();
    this.logger.log('In-memory cache adapter disconnected');
  }

  // ==========================================================================
  // Private Methods
  // ==========================================================================

  private cleanup(): void {
    const now = Date.now();
    let cleaned = 0;

    for (const [key, entry] of this.cache.entries()) {
      if (entry.expiresAt !== null && now > entry.expiresAt) {
        this.cache.delete(key);
        cleaned++;
      }
    }

    // Clean up sets with expired TTL
    for (const key of this.sets.keys()) {
      const ttlKey = `__set_ttl:${key}`;
      const ttlEntry = this.cache.get(ttlKey);
      if (ttlEntry && ttlEntry.expiresAt !== null && now > ttlEntry.expiresAt) {
        this.sets.delete(key);
        this.cache.delete(ttlKey);
        cleaned++;
      }
    }

    if (cleaned > 0) {
      this.logger.debug(`Cache cleanup: removed ${cleaned} expired entries`);
    }
  }
}
