import { ConfigService } from '@nestjs/config';
import { Logger } from '@nestjs/common';
import type { ContextCacheAdapter } from './interfaces/context-cache-adapter.interface';
import { CONTEXT_CACHE_ADAPTER } from './interfaces/context-cache-adapter.interface';
import { InMemoryContextAdapter } from './adapters/in-memory.adapter';
import { RedisContextAdapter } from './adapters/redis.adapter';

const logger = new Logger('ContextCacheFactory');

/**
 * Factory function to create the appropriate context cache adapter.
 *
 * Reads CACHE_DRIVER from environment:
 * - 'memory' (default): In-memory adapter for development
 * - 'redis': Redis adapter for production with pub/sub support
 */
export function createContextCacheAdapter(configService: ConfigService): ContextCacheAdapter {
  const driver = configService.get<string>('CACHE_DRIVER', 'memory').toLowerCase();

  if (driver === 'redis') {
    const redisUrl = configService.get<string>('REDIS_URL');
    const keyPrefix = configService.get<string>('REDIS_KEY_PREFIX', 'vecterai:');

    if (!redisUrl) {
      logger.warn('CACHE_DRIVER=redis but REDIS_URL not set, falling back to memory');
      return new InMemoryContextAdapter();
    }

    logger.log(`Creating Redis context cache adapter with prefix: ${keyPrefix}ctx:`);
    return new RedisContextAdapter({
      url: redisUrl,
      keyPrefix: `${keyPrefix}ctx:`,
    });
  }

  logger.log('Creating in-memory context cache adapter');
  return new InMemoryContextAdapter();
}

/**
 * Factory provider for the context cache adapter.
 * Use this in module providers array.
 */
export const ContextCacheAdapterProvider = {
  provide: CONTEXT_CACHE_ADAPTER,
  useFactory: createContextCacheAdapter,
  inject: [ConfigService],
};
