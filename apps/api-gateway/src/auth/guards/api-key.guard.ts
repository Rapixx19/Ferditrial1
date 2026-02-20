import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { ApiKeysService } from '../services/api-keys.service.js';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator.js';

/**
 * Extended request interface with API key authentication data
 */
export interface ApiKeyAuthenticatedRequest extends Request {
  user: {
    tenantId: string;
    userId: string;
    permissions: string[];
    scopes: string[];
    authType: 'api_key';
  };
  tenantId: string;
}

/**
 * Guard for API key authentication.
 *
 * Validates API keys provided via:
 * - Authorization header: `Bearer vct_xxx...`
 * - X-API-Key header: `vct_xxx...`
 *
 * Usage:
 * ```typescript
 * @UseGuards(ApiKeyGuard)
 * @Controller('api')
 * export class ApiController {}
 * ```
 *
 * Can be combined with @Public() decorator to skip authentication:
 * ```typescript
 * @Public()
 * @Get('status')
 * getStatus() {}
 * ```
 */
@Injectable()
export class ApiKeyGuard implements CanActivate {
  private readonly logger = new Logger(ApiKeyGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly apiKeysService: ApiKeysService,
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

    const request = context.switchToHttp().getRequest<Request>();
    const apiKey = this.extractApiKey(request);

    if (!apiKey) {
      this.logger.warn('API key authentication failed: No API key provided', {
        path: request.path,
        method: request.method,
      });
      throw new UnauthorizedException('API key is required');
    }

    // Validate the key format
    if (!this.isValidKeyFormat(apiKey)) {
      this.logger.warn('API key authentication failed: Invalid key format', {
        path: request.path,
        method: request.method,
        keyPrefix: apiKey.substring(0, 8),
      });
      throw new UnauthorizedException('Invalid API key format');
    }

    try {
      const keyData = await this.apiKeysService.validateKey(apiKey);

      // Attach user and tenant data to request
      (request as ApiKeyAuthenticatedRequest).user = {
        tenantId: keyData.tenantId,
        userId: keyData.userId,
        permissions: keyData.permissions,
        scopes: keyData.scopes,
        authType: 'api_key',
      };
      (request as ApiKeyAuthenticatedRequest).tenantId = keyData.tenantId;

      this.logger.debug('API key authentication successful', {
        tenantId: keyData.tenantId,
        path: request.path,
        method: request.method,
      });

      return true;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      this.logger.warn(`API key authentication failed: ${errorMessage}`, {
        path: request.path,
        method: request.method,
        keyPrefix: apiKey.substring(0, 8),
      });
      throw error;
    }
  }

  /**
   * Extract API key from request headers.
   *
   * Supports two methods:
   * 1. Authorization header with Bearer token (if it starts with 'vct_')
   * 2. X-API-Key header
   *
   * @param request - The HTTP request
   * @returns The API key or null if not found
   */
  private extractApiKey(request: Request): string | null {
    // Check Authorization header (Bearer token)
    const authHeader = request.headers.authorization;
    if (authHeader?.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      // Only use Bearer token if it's an API key (starts with vct_)
      if (token.startsWith('vct_')) {
        return token;
      }
    }

    // Check X-API-Key header
    const xApiKey = request.headers['x-api-key'];
    if (xApiKey) {
      return Array.isArray(xApiKey) ? xApiKey[0] : xApiKey;
    }

    return null;
  }

  /**
   * Validate the API key format.
   * Keys should start with 'vct_' prefix.
   *
   * @param key - The API key to validate
   * @returns True if format is valid
   */
  private isValidKeyFormat(key: string): boolean {
    return key.startsWith('vct_') && key.length >= 8;
  }
}
