import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { CacheService } from './cache.service.js';
import { CacheAdapterProvider } from './cache.factory.js';

/**
 * Global Cache module.
 * Provides CacheService to all modules without explicit imports.
 *
 * Configuration:
 *   CACHE_DRIVER=memory (default) - In-memory cache for development
 *   CACHE_DRIVER=redis - Redis cache for production
 *
 * When using Redis, also set:
 *   REDIS_URL=redis://localhost:6379
 *   REDIS_KEY_PREFIX=vecterai: (optional, default: vecterai:)
 */
@Global()
@Module({
  imports: [ConfigModule],
  providers: [CacheAdapterProvider, CacheService],
  exports: [CacheService],
})
export class CacheModule {}
