import 'reflect-metadata';
import {
  Injectable,
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { Request, Response } from 'express';
import { RATE_LIMIT_KEY, RateLimitOptions } from '../decorators/rate-limit.decorator.js';
import { CacheService } from '../../cache/cache.service.js';
import { CACHE_KEYS } from '../../cache/cache.constants.js';

/**
 * Guard that enforces rate limiting on authentication endpoints.
 * Uses in-memory cache for rate limit tracking.
 * Implements a sliding window counter using incr + expire.
 *
 * SECURITY: The TRUST_PROXY environment variable must be set to 'true' when running
 * behind a reverse proxy (nginx, load balancer) to correctly extract client IP from
 * X-Forwarded-For headers. Without this, the guard uses the direct connection IP.
 */
@Injectable()
export class AuthRateLimitGuard implements CanActivate {
  private readonly trustProxy: boolean;

  constructor(
    private readonly reflector: Reflector,
    private readonly cacheService: CacheService,
    private readonly configService: ConfigService,
  ) {
    // SECURITY: Only trust proxy headers if explicitly configured
    // This prevents IP spoofing when not behind a trusted proxy
    this.trustProxy = this.configService.get<string>('TRUST_PROXY') === 'true';
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const rateLimitOptions = this.reflector.getAllAndOverride<RateLimitOptions>(RATE_LIMIT_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    // If no rate limit is configured, allow the request
    if (!rateLimitOptions) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request>();
    const response = context.switchToHttp().getResponse<Response>();

    const clientIp = this.getClientIp(request);
    const key = CACHE_KEYS.RATE_LIMIT(clientIp, request.method, request.path);

    const { limit, ttl } = rateLimitOptions;

    // Use incr for atomic counter increment
    const count = await this.cacheService.incr(key);

    // If this is the first request in the window, set the TTL
    if (count === 1) {
      await this.cacheService.expire(key, ttl);
    }

    // Get the TTL to calculate reset time
    const remainingTtl = await this.cacheService.ttl(key);
    const resetTime = Date.now() + (remainingTtl > 0 ? remainingTtl * 1000 : ttl * 1000);

    const remaining = Math.max(0, limit - count);
    this.setRateLimitHeaders(response, limit, remaining, resetTime);

    // Check if limit exceeded
    if (count > limit) {
      const retryAfter = remainingTtl > 0 ? remainingTtl : ttl;
      response.setHeader('Retry-After', retryAfter.toString());

      throw new HttpException(
        {
          statusCode: HttpStatus.TOO_MANY_REQUESTS,
          message: 'Too many requests. Please try again later.',
          error: 'Too Many Requests',
          retryAfter,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    return true;
  }

  /**
   * Extract client IP address, handling proxy scenarios.
   *
   * SECURITY: Only trusts proxy headers (X-Forwarded-For, X-Real-IP) when TRUST_PROXY=true.
   * This prevents IP spoofing attacks when not running behind a trusted reverse proxy.
   *
   * @param request - The HTTP request
   * @returns The client IP address
   */
  private getClientIp(request: Request): string {
    // SECURITY: Only use proxy headers if explicitly trusted
    if (this.trustProxy) {
      // Check X-Forwarded-For header for proxied requests (most common)
      const forwardedFor = request.headers['x-forwarded-for'];
      if (forwardedFor) {
        // Take the first IP (original client), not subsequent proxies
        const ips = Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor.split(',')[0];
        return ips.trim();
      }

      // Check X-Real-IP header (common with nginx)
      const realIp = request.headers['x-real-ip'];
      if (realIp) {
        return Array.isArray(realIp) ? realIp[0] : realIp;
      }
    }

    // Fall back to direct connection IP (used when not behind proxy or TRUST_PROXY=false)
    return request.ip || request.socket.remoteAddress || 'unknown';
  }

  /**
   * Set standard rate limit headers on the response.
   * @param response - The HTTP response
   * @param limit - The rate limit
   * @param remaining - Remaining requests in the window
   * @param resetTime - Timestamp when the window resets
   */
  private setRateLimitHeaders(
    response: Response,
    limit: number,
    remaining: number,
    resetTime: number,
  ): void {
    response.setHeader('X-RateLimit-Limit', limit.toString());
    response.setHeader('X-RateLimit-Remaining', remaining.toString());
    response.setHeader('X-RateLimit-Reset', Math.ceil(resetTime / 1000).toString());
  }
}
