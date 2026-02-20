import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { ApiKeyGuard } from './api-key.guard.js';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator.js';

/**
 * Guard that accepts both JWT tokens and API keys for authentication.
 *
 * Authentication detection logic:
 * 1. If X-API-Key header is present, use API key authentication
 * 2. If Authorization header starts with "Bearer vct_", use API key authentication
 * 3. Otherwise, use JWT authentication
 *
 * This allows endpoints to support both:
 * - Dashboard users (JWT tokens)
 * - M2M integrations (API keys)
 *
 * @example
 * // Use with DualAuth decorator (recommended)
 * @DualAuth()
 * @Controller('customers')
 * export class CustomersController {}
 *
 * @example
 * // Direct usage
 * @UseGuards(DualAuthGuard, ApiKeyScopesGuard)
 * @Controller('customers')
 * export class CustomersController {}
 */
@Injectable()
export class DualAuthGuard implements CanActivate {
  constructor(
    private readonly jwtAuthGuard: JwtAuthGuard,
    private readonly apiKeyGuard: ApiKeyGuard,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Check if route is marked as public
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers.authorization;
    const apiKeyHeader = request.headers['x-api-key'];

    // Determine which authentication method to use
    const useApiKeyAuth = this.shouldUseApiKeyAuth(authHeader, apiKeyHeader);

    if (useApiKeyAuth) {
      return this.apiKeyGuard.canActivate(context);
    }

    // Use JWT authentication
    return this.jwtAuthGuard.canActivate(context) as Promise<boolean>;
  }

  /**
   * Determines if the request should use API key authentication.
   *
   * Returns true if:
   * - X-API-Key header is present
   * - Authorization header contains a Bearer token starting with "vct_"
   */
  private shouldUseApiKeyAuth(
    authHeader: string | undefined,
    apiKeyHeader: string | string[] | undefined,
  ): boolean {
    // X-API-Key header takes precedence
    if (apiKeyHeader) {
      return true;
    }

    // Check if Bearer token is an API key (starts with vct_)
    if (authHeader?.startsWith('Bearer vct_')) {
      return true;
    }

    return false;
  }
}
