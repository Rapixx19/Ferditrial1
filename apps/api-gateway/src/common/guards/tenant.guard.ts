import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { UserRoles } from '../decorators/roles.decorator.js';

export const SKIP_TENANT_CHECK_KEY = 'skipTenantCheck';

/**
 * Guard that enforces tenant-based access control.
 *
 * SECURITY: In production, this guard implements strict enforcement:
 * - Routes with TenantGuard MUST either have :tenantId param or @SkipTenantCheck()
 * - Routes without explicit configuration will be DENIED in production
 * - Development mode logs warnings but allows access for easier testing
 */
@Injectable()
export class TenantGuard implements CanActivate {
  private readonly logger = new Logger(TenantGuard.name);
  private readonly isProduction: boolean;

  constructor(
    private reflector: Reflector,
    private configService: ConfigService,
  ) {
    this.isProduction = this.configService.get<string>('NODE_ENV') === 'production';
  }

  canActivate(context: ExecutionContext): boolean {
    // Check if tenant check should be skipped (e.g., for platform admin routes)
    const skipTenantCheck = this.reflector.getAllAndOverride<boolean>(SKIP_TENANT_CHECK_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (skipTenantCheck) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;
    const tenantIdParam = request.params?.tenantId;

    // SECURITY: Handle routes without :tenantId param
    if (!tenantIdParam) {
      const handler = context.getHandler().name;
      const controller = context.getClass().name;
      const message =
        `TenantGuard applied to route without :tenantId param (${request.method} ${request.url}) ` +
        `in ${controller}.${handler}. `;

      if (this.isProduction) {
        // SECURITY: In production, deny access to improperly configured routes
        this.logger.error(
          message +
          'SECURITY: Access denied in production. Add :tenantId to route or use @SkipTenantCheck().',
        );
        throw new ForbiddenException(
          'Access denied: This endpoint requires tenant context configuration.',
        );
      } else {
        // In development, log warning but allow for easier testing
        this.logger.warn(
          message +
          'Allowing access in development mode. This would be DENIED in production.',
        );
        return true;
      }
    }

    // If no user, deny access (should be caught by JwtAuthGuard first)
    if (!user) {
      throw new ForbiddenException('User not authenticated');
    }

    // Platform admins can access any tenant
    if (user.role === UserRoles.PLATFORM_ADMIN) {
      return true;
    }

    // For other users, verify they belong to the requested tenant
    if (!user.tenantId) {
      this.logger.warn(`User ${user.id} has no tenant association`);
      throw new ForbiddenException('User is not associated with any tenant');
    }

    if (user.tenantId !== tenantIdParam) {
      this.logger.warn(
        `User ${user.id} attempted to access tenant ${tenantIdParam} but belongs to ${user.tenantId}`,
      );
      throw new ForbiddenException('Access denied to this tenant');
    }

    return true;
  }
}
