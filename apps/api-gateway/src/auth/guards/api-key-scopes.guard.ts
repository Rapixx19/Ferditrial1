import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { REQUIRED_SCOPES_KEY } from '../decorators/require-scopes.decorator.js';

/**
 * Guard that validates API key scopes against required scopes for a route.
 *
 * This guard should be used AFTER ApiKeyGuard or DualAuthGuard, which populates
 * request.user with the authenticated user's scopes.
 *
 * For JWT-authenticated requests, this guard passes through (JWT users have
 * full access based on their roles, not scopes).
 *
 * @example
 * // Use with DualAuth decorator (recommended)
 * @DualAuth()
 * @RequireScopes('read:customers')
 * @Get()
 * async findAll() {}
 *
 * @example
 * // Use with ApiKeyAuth decorator
 * @ApiKeyAuth()
 * @RequireScopes('read:customers')
 * @Get()
 * async findAll() {}
 */
@Injectable()
export class ApiKeyScopesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    // Get required scopes from route handler or controller
    const requiredScopes = this.reflector.getAllAndOverride<string[]>(
      REQUIRED_SCOPES_KEY,
      [context.getHandler(), context.getClass()],
    );

    // No scopes required - allow access
    if (!requiredScopes?.length) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    // No user attached - let other guards handle authentication
    if (!user) {
      return true;
    }

    // JWT-authenticated users bypass scope checks (they use role-based access)
    if (user.authType !== 'api_key') {
      return true;
    }

    // Get scopes from API key user
    const userScopes: string[] = user.scopes || [];

    // Check if user has all required scopes
    const missingScopes = requiredScopes.filter(
      (scope) => !userScopes.includes(scope),
    );

    if (missingScopes.length > 0) {
      throw new ForbiddenException(
        `Missing required scopes: ${missingScopes.join(', ')}`,
      );
    }

    return true;
  }
}
