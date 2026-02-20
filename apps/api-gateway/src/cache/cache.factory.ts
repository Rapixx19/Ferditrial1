import { ConfigService } from '@nestjs/config';
import { Logger } from '@nestjs/common';
import { CacheAdapter, CACHE_ADAPTER } from './interfaces/cache-adapter.interface.js';
import { InMemoryAdapter } from './adapters/in-memory.adapter.js';
import { RedisAdapter } from './adapters/redis.adapter.js';

const logger = new Logger('CacheFactory');

/**
 * Factory function to create the appropriate cache adapter.
 *
 * Reads CACHE_DRIVER from environment:
 * - 'memory' (default): In-memory adapter for development
 * - 'redis': Redis adapter for production
 */
export function createCacheAdapter(configService: ConfigService): CacheAdapter {
  const driver = configService.get<string>('CACHE_DRIVER', 'memory').toLowerCase();

  if (driver === 'redis') {
    const redisUrl = configService.get<string>('REDIS_URL');
    const keyPrefix = configService.get<string>('REDIS_KEY_PREFIX', 'vecterai:');
    const isProduction = configService.get<string>('NODE_ENV') === 'production';

    if (!redisUrl) {
      if (isProduction) {
        throw new Error(
          'CACHE_DRIVER=redis but REDIS_URL is not set. ' +
            'Redis is required in production for distributed caching, locking, and session management. ' +
            'Set REDIS_URL or change CACHE_DRIVER to memory (not recommended for production).',
        );
      }
      logger.warn('CACHE_DRIVER=redis but REDIS_URL not set, falling back to in-memory (development only)');
      return new InMemoryAdapter();
    }

    logger.log(`Creating Redis cache adapter with prefix: ${keyPrefix}`);
    return new RedisAdapter({
      url: redisUrl,
      keyPrefix,
    });
  }

  logger.log('Creating in-memory cache adapter');
  return new InMemoryAdapter();
}

/**
 * Factory provider for the cache adapter.
 * Use this in module providers array.
 */
export const CacheAdapterProvider = {
  provide: CACHE_ADAPTER,
  useFactory: createCacheAdapter,
  inject: [ConfigService],
};
