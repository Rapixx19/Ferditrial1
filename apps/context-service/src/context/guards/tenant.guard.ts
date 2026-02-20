import {
  Injectable,
  CanActivate,
  ExecutionContext,
  BadRequestException,
  UnauthorizedException,
  Logger,
} from '@nestjs/common';
import { Request } from 'express';

/**
 * Tenant Guard - Enforces multi-tenant isolation
 *
 * Validates that:
 * 1. Tenant ID is present in request headers
 * 2. Tenant ID format is valid (UUID)
 * 3. Request path tenant matches header tenant
 */
@Injectable()
export class TenantGuard implements CanActivate {
  private readonly logger = new Logger(TenantGuard.name);
  private readonly UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();

    // Extract tenant ID from header
    const headerTenantId = request.headers['x-tenant-id'] as string;

    if (!headerTenantId) {
      this.logger.warn('Missing X-Tenant-ID header');
      throw new UnauthorizedException('Missing X-Tenant-ID header');
    }

    // Validate UUID format
    if (!this.UUID_REGEX.test(headerTenantId)) {
      this.logger.warn(`Invalid tenant ID format: ${headerTenantId}`);
      throw new BadRequestException('Invalid tenant ID format');
    }

    // Check if tenant ID in path matches header (if present in path)
    const pathTenantId = request.params['tenantId'];
    if (pathTenantId && pathTenantId !== headerTenantId) {
      this.logger.warn(`Tenant ID mismatch: header=${headerTenantId}, path=${pathTenantId}`);
      throw new UnauthorizedException('Tenant ID mismatch');
    }

    // Attach tenant ID to request for downstream use
    (request as Request & { tenantId: string }).tenantId = headerTenantId;

    this.logger.debug(`Request validated for tenant ${headerTenantId}`);
    return true;
  }
}
