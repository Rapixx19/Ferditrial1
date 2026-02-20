/**
 * Cache Adapter Interface
 *
 * Defines the contract for cache implementations.
 * Supports both in-memory (development) and Redis (production) adapters.
 */
export interface CacheAdapter {
  // ==========================================================================
  // Basic Operations
  // ==========================================================================

  /**
   * Gets a value from the cache by key.
   * @param key - The cache key
   * @returns The value or null if not found or expired
   */
  get(key: string): Promise<string | null>;

  /**
   * Sets a value in the cache.
   * @param key - The cache key
   * @param value - The value to store
   * @param ttl - Optional TTL in seconds
   * @returns true if successful
   */
  set(key: string, value: string, ttl?: number): Promise<boolean>;

  /**
   * Deletes a key from the cache.
   * @param key - The cache key to delete
   * @returns The number of keys deleted (0 or 1)
   */
  del(key: string): Promise<number>;

  /**
   * Checks if a key exists in the cache.
   * @param key - The cache key to check
   * @returns true if the key exists and is not expired
   */
  exists(key: string): Promise<boolean>;

  // ==========================================================================
  // TTL Operations
  // ==========================================================================

  /**
   * Sets an expiry time on a key.
   * @param key - The cache key
   * @param ttl - TTL in seconds
   * @returns true if the timeout was set
   */
  expire(key: string, ttl: number): Promise<boolean>;

  /**
   * Gets the TTL of a key in seconds.
   * @param key - The cache key
   * @returns TTL in seconds, -1 if no expiry, -2 if key doesn't exist
   */
  ttl(key: string): Promise<number>;

  /**
   * Sets a value with expiry in a single atomic operation.
   * @param key - The cache key
   * @param value - The value to store
   * @param ttl - TTL in seconds
   * @returns true if successful
   */
  setWithExpiry(key: string, value: string, ttl: number): Promise<boolean>;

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
  setNX(key: string, value: string, ttlSeconds?: number): Promise<boolean>;

  /**
   * Increments a numeric value in the cache.
   * @param key - The cache key
   * @returns The new value after incrementing
   */
  incr(key: string): Promise<number>;

  // ==========================================================================
  // Set Operations (for token families)
  // ==========================================================================

  /**
   * Adds a member to a set.
   * @param key - The set key
   * @param member - The member to add
   * @returns 1 if added, 0 if already existed
   */
  sadd(key: string, member: string): Promise<number>;

  /**
   * Gets all members of a set.
   * @param key - The set key
   * @returns Array of members
   */
  smembers(key: string): Promise<string[]>;

  /**
   * Removes a member from a set.
   * @param key - The set key
   * @param member - The member to remove
   * @returns 1 if removed, 0 if not found
   */
  srem(key: string, member: string): Promise<number>;

  /**
   * Sets expiry on a set key.
   * @param key - The set key
   * @param ttl - TTL in seconds
   * @returns true if successful
   */
  expireSet(key: string, ttl: number): Promise<boolean>;

  /**
   * Deletes a set.
   * @param key - The set key
   * @returns 1 if deleted, 0 if not found
   */
  delSet(key: string): Promise<number>;

  // ==========================================================================
  // Pattern Matching
  // ==========================================================================

  /**
   * Gets all keys matching a pattern (supports * wildcard).
   * @param pattern - The pattern to match
   * @returns Array of matching keys
   */
  keys(pattern: string): Promise<string[]>;

  // ==========================================================================
  // Health & Connection
  // ==========================================================================

  /**
   * Checks if the cache is available.
   * @returns true if connected/available
   */
  isConnected(): boolean;

  /**
   * Ping the cache to verify connectivity.
   * @returns true if successful
   */
  ping(): Promise<boolean>;

  /**
   * Cleanup resources when shutting down.
   */
  disconnect(): Promise<void>;
}

/**
 * Token for injecting the cache adapter.
 */
export const CACHE_ADAPTER = Symbol('CACHE_ADAPTER');
