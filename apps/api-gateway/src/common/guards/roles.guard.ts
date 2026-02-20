import { Injectable, CanActivate, ExecutionContext, ForbiddenException, Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../decorators/roles.decorator.js';
import { SKIP_ROLES_CHECK_KEY } from '../decorators/skip-roles-check.decorator.js';
import {
  PERMISSIONS_KEY,
  ANY_PERMISSIONS_KEY,
} from '../../auth/decorators/permissions.decorator.js';
import {
  meetsAnyRoleRequirement,
  hasAllPermissions,
  hasAnyPermission,
} from '../../auth/rbac/role-hierarchy.js';

/**
 * Guard that enforces role-based access control with hierarchy and permissions.
 *
 * SECURITY: This guard implements fail-closed behavior:
 * - Routes MUST have either @Roles(), @RequiresPermission(), or @SkipRolesCheck() decorator
 * - Routes without explicit role configuration will be DENIED by default
 * - This prevents accidental exposure of sensitive endpoints
 *
 * Authorization checks (in order):
 * 1. Role hierarchy check - user's role level >= minimum required role level
 * 2. Permission check - user's role has all required permissions
 * 3. Any permission check - user's role has at least one of the required permissions
 */
@Injectable()
export class RolesGuard implements CanActivate {
  private readonly logger = new Logger(RolesGuard.name);

  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    // Check if route explicitly skips role check
    const skipRolesCheck = this.reflector.getAllAndOverride<boolean>(SKIP_ROLES_CHECK_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (skipRolesCheck) {
      return true;
    }

    // Get all authorization requirements
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const anyPermissions = this.reflector.getAllAndOverride<string[]>(ANY_PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    // SECURITY: Fail-closed - if no authorization is specified and no skip decorator,
    // deny access to prevent accidental exposure
    const hasAnyRequirement =
      (requiredRoles && requiredRoles.length > 0) ||
      (requiredPermissions && requiredPermissions.length > 0) ||
      (anyPermissions && anyPermissions.length > 0);

    if (!hasAnyRequirement) {
      const request = context.switchToHttp().getRequest();
      const handler = context.getHandler().name;
      const controller = context.getClass().name;

      this.logger.error(
        `SECURITY: Route ${request.method} ${request.url} (${controller}.${handler}) ` +
          'has RolesGuard applied but no @Roles(), @RequiresPermission(), or @SkipRolesCheck() decorator. ' +
          'Access denied. Add explicit authorization requirements or @SkipRolesCheck() if intentionally public.',
      );

      throw new ForbiddenException(
        'Access denied: This endpoint requires explicit authorization configuration.',
      );
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) {
      throw new ForbiddenException('User not authenticated');
    }

    const userRole = user.role;

    // Check role hierarchy - if user's role level meets the minimum required level
    if (requiredRoles && requiredRoles.length > 0) {
      if (meetsAnyRoleRequirement(userRole, requiredRoles)) {
        return true;
      }
    }

    // Check required permissions - all must be present
    if (requiredPermissions && requiredPermissions.length > 0) {
      if (hasAllPermissions(userRole, requiredPermissions)) {
        return true;
      }
    }

    // Check any permissions - at least one must be present
    if (anyPermissions && anyPermissions.length > 0) {
      if (hasAnyPermission(userRole, anyPermissions)) {
        return true;
      }
    }

    // Build helpful error message
    const requirements: string[] = [];
    if (requiredRoles?.length) {
      requirements.push(`roles: ${requiredRoles.join(' | ')}`);
    }
    if (requiredPermissions?.length) {
      requirements.push(`permissions (all): ${requiredPermissions.join(', ')}`);
    }
    if (anyPermissions?.length) {
      requirements.push(`permissions (any): ${anyPermissions.join(' | ')}`);
    }

    throw new ForbiddenException(
      `Access denied. Your role '${userRole}' does not meet requirements: ${requirements.join('; ')}`,
    );
  }
}
