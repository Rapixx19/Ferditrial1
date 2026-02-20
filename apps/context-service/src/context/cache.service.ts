import { Injectable, Inject, OnModuleDestroy, Logger } from '@nestjs/common';
import {
  CustomerContext,
  getContextCacheKey,
  CONTEXT_CACHE_TTL_SECONDS,
} from '@vecterai/shared-types';
import type { ContextCacheAdapter } from './interfaces/context-cache-adapter.interface';
import { CONTEXT_CACHE_ADAPTER } from './interfaces/context-cache-adapter.interface';

/**
 * Cache service facade for customer context.
 * Delegates to the injected cache adapter (in-memory or Redis).
 *
 * Provides high-level context-specific operations on top of the adapter.
 */
@Injectable()
export class CacheService implements OnModuleDestroy {
  private readonly logger = new Logger(CacheService.name);

  constructor(
    @Inject(CONTEXT_CACHE_ADAPTER)
    private readonly adapter: ContextCacheAdapter,
  ) {
    this.logger.log('CacheService initialized');
  }

  /**
   * Get customer context from cache
   * @param tenantId - Tenant identifier
   * @param customerId - Customer identifier
   * @returns Cached context or null if not found
   */
  async getContext(tenantId: string, customerId: string): Promise<CustomerContext | null> {
    const key = getContextCacheKey(tenantId, customerId);
    return this.adapter.getContext(key);
  }

  /**
   * Set customer context in cache with 24h TTL
   * @param context - Customer context to cache
   */
  async setContext(context: CustomerContext): Promise<void> {
    const key = getContextCacheKey(context.tenantId, context.customerId);
    await this.adapter.setContext(key, context, CONTEXT_CACHE_TTL_SECONDS);
  }

  /**
   * Delete customer context from cache
   * @param tenantId - Tenant identifier
   * @param customerId - Customer identifier
   */
  async deleteContext(tenantId: string, customerId: string): Promise<void> {
    const key = getContextCacheKey(tenantId, customerId);
    await this.adapter.deleteContext(key);
  }

  /**
   * Refresh TTL for existing cached context
   * @param tenantId - Tenant identifier
   * @param customerId - Customer identifier
   */
  async refreshTTL(tenantId: string, customerId: string): Promise<void> {
    const key = getContextCacheKey(tenantId, customerId);
    await this.adapter.refreshTTL(key, CONTEXT_CACHE_TTL_SECONDS);
  }

  /**
   * Check if context exists in cache
   * @param tenantId - Tenant identifier
   * @param customerId - Customer identifier
   */
  async exists(tenantId: string, customerId: string): Promise<boolean> {
    const key = getContextCacheKey(tenantId, customerId);
    return this.adapter.exists(key);
  }

  /**
   * Get multiple contexts by tenant (for batch operations)
   * @param tenantId - Tenant identifier
   */
  async getContextsByTenant(tenantId: string): Promise<CustomerContext[]> {
    const pattern = `ctx:${tenantId}:*`;
    return this.adapter.getContextsByPattern(pattern);
  }

  /**
   * Publish event to channel (for distributed event notification)
   * @param channel - Channel name
   * @param event - Event payload
   */
  async publish(channel: string, event: unknown): Promise<void> {
    await this.adapter.publish(channel, event);
  }

  /**
   * Subscribe to channel (for distributed event notification)
   * @param channel - Channel name
   * @param handler - Event handler callback
   */
  async subscribe(channel: string, handler: (event: unknown) => void): Promise<void> {
    await this.adapter.subscribe(channel, handler);
  }

  /**
   * Unsubscribe from channel
   * @param channel - Channel name
   */
  async unsubscribe(channel: string): Promise<void> {
    await this.adapter.unsubscribe(channel);
  }

  /**
   * Check if cache is connected
   */
  isConnected(): boolean {
    return this.adapter.isConnected();
  }

  /**
   * Cleanup on module destroy
   */
  async onModuleDestroy(): Promise<void> {
    this.logger.log('CacheService shutting down');
    await this.adapter.disconnect();
  }
}
