import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ContextService } from './context.service';
import { ContextController } from './context.controller';
import { CacheService } from './cache.service';
import { PrismaService } from './prisma.service';
import { EventService } from './event.service';
import { TenantGuard } from './guards/tenant.guard';
import { ContextCacheAdapterProvider } from './cache.factory';

/**
 * Context module - unified customer context management
 * Handles caching (in-memory or Redis), PostgreSQL persistence, and event publishing
 *
 * Configuration:
 *   CACHE_DRIVER=memory (default) - In-memory cache for development
 *   CACHE_DRIVER=redis - Redis cache for production with pub/sub support
 *
 * When using Redis, also set:
 *   REDIS_URL=redis://localhost:6379
 *   REDIS_KEY_PREFIX=vecterai: (optional, default: vecterai:)
 */
@Module({
  imports: [ConfigModule],
  controllers: [ContextController],
  providers: [
    ContextCacheAdapterProvider,
    ContextService,
    CacheService,
    PrismaService,
    EventService,
    TenantGuard,
  ],
  exports: [ContextService, CacheService, PrismaService],
})
export class ContextModule {}
