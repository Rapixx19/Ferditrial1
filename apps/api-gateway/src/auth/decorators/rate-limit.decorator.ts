import { SetMetadata } from '@nestjs/common';

export const RATE_LIMIT_KEY = 'rateLimit';

export interface RateLimitOptions {
  /** Maximum number of requests allowed within the TTL window */
  limit: number;
  /** Time-to-live in seconds for the rate limit window */
  ttl: number;
}

/**
 * Decorator to apply rate limiting to specific endpoints.
 * Used in conjunction with AuthRateLimitGuard.
 *
 * @param options - Rate limit configuration
 * @example
 * @RateLimit({ limit: 5, ttl: 60 }) // 5 requests per minute
 */
export const RateLimit = (options: RateLimitOptions) => SetMetadata(RATE_LIMIT_KEY, options);
