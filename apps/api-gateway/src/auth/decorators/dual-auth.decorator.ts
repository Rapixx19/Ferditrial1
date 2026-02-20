import { applyDecorators, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiSecurity } from '@nestjs/swagger';
import { DualAuthGuard } from '../guards/dual-auth.guard.js';
import { ApiKeyScopesGuard } from '../guards/api-key-scopes.guard.js';

/**
 * Decorator that accepts both JWT tokens and API keys for authentication.
 *
 * Use this for endpoints that need to support both:
 * - Dashboard users (JWT tokens from web/mobile apps)
 * - M2M integrations (API keys from external systems)
 *
 * The decorator applies:
 * 1. DualAuthGuard - Validates either JWT or API key
 * 2. ApiKeyScopesGuard - Validates API key scopes (bypassed for JWT)
 * 3. Swagger documentation for both auth methods
 *
 * @example
 * // Apply to entire controller
 * @DualAuth()
 * @ApiTags('Customers')
 * @Controller('tenants/:tenantId/customers')
 * export class CustomersController {
 *
 *   @Get()
 *   @RequireScopes('read:customers')  // Required for API key access
 *   async findAll() {}
 *
 *   @Post()
 *   @RequireScopes('write:customers')
 *   async create() {}
 * }
 *
 * @example
 * // Apply to specific route
 * @DualAuth()
 * @RequireScopes('read:customers')
 * @Get()
 * async findAll() {}
 */
export function DualAuth() {
  return applyDecorators(
    UseGuards(DualAuthGuard, ApiKeyScopesGuard),
    ApiBearerAuth('JWT-auth'),
    ApiSecurity('api-key'),
  );
}
