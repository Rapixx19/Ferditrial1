// Module
export { CacheModule } from './cache.module.js';

// Services
export { CacheService } from './cache.service.js';

// Interfaces
export type { CacheAdapter } from './interfaces/cache-adapter.interface.js';
export { CACHE_ADAPTER } from './interfaces/cache-adapter.interface.js';

// Adapters
export { InMemoryAdapter } from './adapters/in-memory.adapter.js';
export { RedisAdapter } from './adapters/redis.adapter.js';
export type { RedisAdapterOptions } from './adapters/redis.adapter.js';

// Factory
export { CacheAdapterProvider, createCacheAdapter } from './cache.factory.js';

// Constants
export { CACHE_KEYS, CACHE_TTL } from './cache.constants.js';
