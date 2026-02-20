import { applyDecorators, UseGuards } from '@nestjs/common';
import { ApiKeyGuard } from '../guards/api-key.guard.js';
import { ApiKeyScopesGuard } from '../guards/api-key-scopes.guard.js';
import { ApiSecurity } from '@nestjs/swagger';

/**
 * Decorator to apply API key authentication to a controller or route.
 *
 * This decorator:
 * 1. Applies the ApiKeyGuard to validate API keys
 * 2. Applies the ApiKeyScopesGuard to validate required scopes
 * 3. Adds Swagger documentation for API key security
 *
 * Use with @RequireScopes() decorator to specify required scopes.
 *
 * @example
 * // Apply to entire controller with scopes
 * @ApiKeyAuth()
 * @Controller('external-api')
 * export class ExternalApiController {
 *
 *   @Get()
 *   @RequireScopes('read:data')
 *   getData() {}
 *
 *   @Post()
 *   @RequireScopes('write:data')
 *   createData() {}
 * }
 *
 * @example
 * // Apply to specific route
 * @ApiKeyAuth()
 * @RequireScopes('webhooks:receive')
 * @Post('webhook')
 * handleWebhook() {}
 */
export function ApiKeyAuth() {
  return applyDecorators(
    UseGuards(ApiKeyGuard, ApiKeyScopesGuard),
    ApiSecurity('api-key'),
  );
}
