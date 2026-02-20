import { SetMetadata } from '@nestjs/common';

/**
 * Metadata key for storing required scopes on route handlers.
 */
export const REQUIRED_SCOPES_KEY = 'requiredScopes';

/**
 * Decorator to specify required API key scopes for a route handler.
 *
 * When used with ApiKeyGuard or DualAuthGuard + ApiKeyScopesGuard,
 * ensures the API key has all specified scopes.
 *
 * @example
 * // Single scope
 * @RequireScopes('read:customers')
 * @Get()
 * async findAll() {}
 *
 * @example
 * // Multiple scopes (all required)
 * @RequireScopes('read:customers', 'write:customers')
 * @Post()
 * async create() {}
 *
 * @param scopes - The scopes required to access this route
 */
export const RequireScopes = (...scopes: string[]) =>
  SetMetadata(REQUIRED_SCOPES_KEY, scopes);
