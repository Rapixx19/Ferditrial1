/**
 * Centralized configuration module for the API Gateway.
 *
 * This module provides type-safe configuration using @nestjs/config's registerAs pattern.
 * Each config file exports:
 * - An interface describing the configuration shape
 * - A registerAs factory function for use with ConfigModule
 * - A type alias for the config's return type
 *
 * Usage in modules:
 * ```typescript
 * import { ConfigModule } from '@nestjs/config';
 * import { appConfig, authConfig } from './config';
 *
 * @Module({
 *   imports: [
 *     ConfigModule.forRoot({
 *       load: [appConfig, authConfig],
 *     }),
 *   ],
 * })
 * export class AppModule {}
 * ```
 *
 * Usage in services:
 * ```typescript
 * import { ConfigService } from '@nestjs/config';
 * import { AppConfig } from './config';
 *
 * @Injectable()
 * export class MyService {
 *   constructor(private configService: ConfigService) {
 *     const appConfig = this.configService.get<AppConfig>('app');
 *     console.log(appConfig.port);
 *   }
 * }
 * ```
 */

// Application configuration
export { appConfig, type AppConfig, type AppConfigType } from './app.config.js';

// Authentication configuration
export { authConfig, type AuthConfig, type AuthConfigType } from './auth.config.js';

// Database configuration
export { databaseConfig, type DatabaseConfig, type DatabaseConfigType } from './database.config.js';

// Cache configuration (includes CACHE_KEYS and CACHE_TTL constants)
export {
  cacheConfig,
  type CacheConfig,
  type CacheConfigType,
  CACHE_KEYS,
  CACHE_TTL,
} from './cache.config.js';

// External integrations configuration
export {
  integrationsConfig,
  type IntegrationsConfig,
  type IntegrationsConfigType,
  type TwilioConfig,
  type VapiConfig,
  type ElevenLabsConfig,
  type StripeConfig,
  type OpenAIConfig,
  type GoogleConfig,
  type EmailConfig,
} from './integrations.config.js';

// RAG/Industry Brain configuration
export {
  ragConfig,
  type RagConfig,
  type RagConfigType,
  type ChunkingConfig,
  type EmbeddingConfig,
  type VectorSearchConfig,
  type DocumentProcessingConfig,
  type IndustryBrainConfig,
  type PromptConfig,
} from './rag.config.js';

/**
 * Array of all configuration factories for easy registration.
 * Use this with ConfigModule.forRoot({ load: configFactories })
 */
import { appConfig } from './app.config.js';
import { authConfig } from './auth.config.js';
import { databaseConfig } from './database.config.js';
import { cacheConfig } from './cache.config.js';
import { integrationsConfig } from './integrations.config.js';
import { ragConfig } from './rag.config.js';

export const configFactories = [
  appConfig,
  authConfig,
  databaseConfig,
  cacheConfig,
  integrationsConfig,
  ragConfig,
];
