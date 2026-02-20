import { CustomerContext } from '@vecterai/shared-types';

/**
 * Context Cache Adapter Interface
 *
 * Defines the contract for context cache implementations.
 * Supports both in-memory (development) and Redis (production) adapters.
 */
export interface ContextCacheAdapter {
  // ==========================================================================
  // Context Operations
  // ==========================================================================

  /**
   * Get customer context from cache
   * @param key - Cache key
   * @returns Cached context or null if not found
   */
  getContext(key: string): Promise<CustomerContext | null>;

  /**
   * Set customer context in cache with TTL
   * @param key - Cache key
   * @param context - Customer context to cache
   * @param ttlSeconds - TTL in seconds
   */
  setContext(key: string, context: CustomerContext, ttlSeconds: number): Promise<void>;

  /**
   * Delete customer context from cache
   * @param key - Cache key
   */
  deleteContext(key: string): Promise<void>;

  /**
   * Refresh TTL for existing cached context
   * @param key - Cache key
   * @param ttlSeconds - New TTL in seconds
   */
  refreshTTL(key: string, ttlSeconds: number): Promise<void>;

  /**
   * Check if context exists in cache
   * @param key - Cache key
   */
  exists(key: string): Promise<boolean>;

  /**
   * Get all contexts matching a key pattern
   * @param pattern - Key pattern (e.g., "ctx:tenant-123:*")
   */
  getContextsByPattern(pattern: string): Promise<CustomerContext[]>;

  // ==========================================================================
  // Pub/Sub Operations (for distributed events)
  // ==========================================================================

  /**
   * Publish event to channel
   * @param channel - Channel name
   * @param event - Event payload
   */
  publish(channel: string, event: unknown): Promise<void>;

  /**
   * Subscribe to channel
   * @param channel - Channel name
   * @param handler - Event handler callback
   */
  subscribe(channel: string, handler: (event: unknown) => void): Promise<void>;

  /**
   * Unsubscribe from channel
   * @param channel - Channel name
   */
  unsubscribe(channel: string): Promise<void>;

  // ==========================================================================
  // Health & Connection
  // ==========================================================================

  /**
   * Checks if the cache is available.
   * @returns true if connected/available
   */
  isConnected(): boolean;

  /**
   * Cleanup resources when shutting down.
   */
  disconnect(): Promise<void>;
}

/**
 * Token for injecting the context cache adapter.
 */
export const CONTEXT_CACHE_ADAPTER = Symbol('CONTEXT_CACHE_ADAPTER');
