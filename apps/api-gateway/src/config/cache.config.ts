import { registerAs } from '@nestjs/config';

/**
 * Cache key generators for different data types.
 * Each function returns a properly namespaced key for cache storage.
 */
export const CACHE_KEYS = {
  /**
   * Key for storing blacklisted JWT tokens.
   * @param tokenHash - SHA256 hash of the JWT token
   */
  TOKEN_BLACKLIST: (tokenHash: string) => `auth:blacklist:${tokenHash}`,

  /**
   * Key for storing password reset tokens.
   * @param token - The password reset token
   */
  RESET_TOKEN: (token: string) => `auth:reset:${token}`,

  /**
   * Key for rate limiting requests.
   * @param ip - Client IP address
   * @param method - HTTP method
   * @param path - Request path
   */
  RATE_LIMIT: (ip: string, method: string, path: string) => `rate:${ip}:${method}:${path}`,

  /**
   * Key for storing MFA challenge data.
   * @param challengeToken - Challenge token (not user ID, for security)
   */
  MFA_CHALLENGE: (challengeToken: string) => `mfa:challenge:${challengeToken}`,

  /**
   * Key for storing temporary MFA setup data.
   * @param userId - User ID
   */
  MFA_SETUP: (userId: string) => `mfa:setup:${userId}`,

  /**
   * Key for storing account lockout status.
   * @param identifier - User ID or email
   */
  ACCOUNT_LOCKOUT: (identifier: string) => `auth:lockout:${identifier}`,

  /**
   * Key for tracking failed login attempts.
   * @param identifier - User ID or email
   */
  LOGIN_ATTEMPTS: (identifier: string) => `auth:attempts:${identifier}`,

  /**
   * Key for storing refresh token data (hash -> family, user, etc.).
   * @param tokenHash - SHA256 hash of the refresh token
   */
  REFRESH_TOKEN: (tokenHash: string) => `auth:refresh:${tokenHash}`,

  /**
   * Key for storing all refresh tokens in a family (for invalidation on theft detection).
   * Stores a set of token hashes belonging to this family.
   * @param familyId - The token family ID (UUID)
   */
  REFRESH_TOKEN_FAMILY: (familyId: string) => `auth:refresh:family:${familyId}`,

  /**
   * Key for tracking used (rotated) refresh tokens.
   * When a token is used, it's added here. If seen again, it's a reuse attack.
   * @param tokenHash - SHA256 hash of the refresh token
   */
  REFRESH_TOKEN_USED: (tokenHash: string) => `auth:refresh:used:${tokenHash}`,
} as const;

/**
 * Default TTL (Time To Live) values in seconds for different data types.
 */
export const CACHE_TTL = {
  /** Token blacklist entries expire after 24 hours */
  TOKEN_BLACKLIST: 24 * 60 * 60, // 24 hours

  /** Password reset tokens expire after 1 hour */
  RESET_TOKEN: 60 * 60, // 1 hour

  /** Rate limit windows expire after 1 minute */
  RATE_LIMIT: 60, // 1 minute

  /** MFA challenges expire after 5 minutes */
  MFA_CHALLENGE: 5 * 60, // 5 minutes

  /** MFA setup data expires after 10 minutes */
  MFA_SETUP: 10 * 60, // 10 minutes

  /** Account lockout duration (15 minutes) */
  ACCOUNT_LOCKOUT: 15 * 60, // 15 minutes

  /** Failed login attempts window (15 minutes) */
  LOGIN_ATTEMPTS: 15 * 60, // 15 minutes

  /** Refresh token TTL (7 days) - matches JWT_REFRESH_EXPIRES_IN default */
  REFRESH_TOKEN: 7 * 24 * 60 * 60, // 7 days

  /** Refresh token family TTL (7 days) - same as refresh token */
  REFRESH_TOKEN_FAMILY: 7 * 24 * 60 * 60, // 7 days

  /** Used refresh token tracking TTL (7 days) - to detect reuse within token lifetime */
  REFRESH_TOKEN_USED: 7 * 24 * 60 * 60, // 7 days
} as const;

/**
 * Cache configuration interface.
 * Contains Redis/in-memory cache settings.
 */
export interface CacheConfig {
  /** Cache type: 'memory' or 'redis' */
  type: 'memory' | 'redis';
  /** Redis configuration (only used when type is 'redis') */
  redis: {
    /** Redis host */
    host: string;
    /** Redis port */
    port: number;
    /** Redis password (optional) */
    password?: string;
    /** Redis database index */
    db: number;
    /** Connection timeout in milliseconds */
    connectTimeout: number;
    /** Command timeout in milliseconds */
    commandTimeout: number;
    /** Enable TLS */
    tls: boolean;
    /** Key prefix for namespacing */
    keyPrefix: string;
  };
  /** In-memory cache settings */
  memory: {
    /** Maximum number of items to store */
    maxItems: number;
    /** Cleanup interval in milliseconds */
    cleanupIntervalMs: number;
  };
  /** Default TTL in seconds for entries without explicit TTL */
  defaultTtl: number;
}

export const cacheConfig = registerAs(
  'cache',
  (): CacheConfig => ({
    type: (process.env.CACHE_TYPE as 'memory' | 'redis') || 'memory',
    redis: {
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379', 10),
      password: process.env.REDIS_PASSWORD || undefined,
      db: parseInt(process.env.REDIS_DB || '0', 10),
      connectTimeout: parseInt(process.env.REDIS_CONNECT_TIMEOUT || '10000', 10),
      commandTimeout: parseInt(process.env.REDIS_COMMAND_TIMEOUT || '5000', 10),
      tls: process.env.REDIS_TLS === 'true',
      keyPrefix: process.env.REDIS_KEY_PREFIX || 'vecterai:',
    },
    memory: {
      maxItems: parseInt(process.env.CACHE_MAX_ITEMS || '10000', 10),
      cleanupIntervalMs: parseInt(process.env.CACHE_CLEANUP_INTERVAL || '60000', 10),
    },
    defaultTtl: parseInt(process.env.CACHE_DEFAULT_TTL || '3600', 10),
  }),
);

export type CacheConfigType = ReturnType<typeof cacheConfig>;
