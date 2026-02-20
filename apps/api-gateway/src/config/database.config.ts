import { registerAs } from '@nestjs/config';

/**
 * Database configuration interface.
 * Contains connection URL and pool settings.
 */
export interface DatabaseConfig {
  /** PostgreSQL connection URL */
  url: string;
  /** Connection pool settings */
  pool: {
    /** Minimum number of connections in the pool */
    min: number;
    /** Maximum number of connections in the pool */
    max: number;
    /** Connection idle timeout in milliseconds */
    idleTimeoutMs: number;
    /** Connection acquisition timeout in milliseconds */
    acquireTimeoutMs: number;
  };
  /** Query logging settings */
  logging: {
    /** Enable query logging */
    enabled: boolean;
    /** Log slow queries (threshold in ms) */
    slowQueryThreshold: number;
  };
  /** Connection retry settings */
  retry: {
    /** Maximum number of connection retry attempts */
    maxAttempts: number;
    /** Delay between retry attempts in milliseconds */
    delayMs: number;
  };
}

export const databaseConfig = registerAs(
  'database',
  (): DatabaseConfig => ({
    url: process.env.DATABASE_URL || '',
    pool: {
      min: parseInt(process.env.DB_POOL_MIN || '2', 10),
      max: parseInt(process.env.DB_POOL_MAX || '10', 10),
      idleTimeoutMs: parseInt(process.env.DB_POOL_IDLE_TIMEOUT || '30000', 10),
      acquireTimeoutMs: parseInt(process.env.DB_POOL_ACQUIRE_TIMEOUT || '30000', 10),
    },
    logging: {
      enabled: process.env.DB_LOGGING_ENABLED === 'true',
      slowQueryThreshold: parseInt(process.env.DB_SLOW_QUERY_THRESHOLD || '1000', 10),
    },
    retry: {
      maxAttempts: parseInt(process.env.DB_RETRY_ATTEMPTS || '3', 10),
      delayMs: parseInt(process.env.DB_RETRY_DELAY || '100', 10),
    },
  }),
);

export type DatabaseConfigType = ReturnType<typeof databaseConfig>;
