import { SetMetadata } from '@nestjs/common';

/**
 * Metadata key for the SkipRolesCheck decorator.
 * Used by RolesGuard to identify routes that explicitly skip role validation.
 */
export const SKIP_ROLES_CHECK_KEY = 'skipRolesCheck';

/**
 * Decorator to explicitly skip role checks for a route.
 *
 * Use this decorator ONLY on routes that are intentionally public or
 * where role-based access control is not needed (e.g., health checks,
 * public API endpoints).
 *
 * @example
 * ```typescript
 * @Get('health')
 * @SkipRolesCheck()
 * healthCheck() {
 *   return { status: 'ok' };
 * }
 * ```
 *
 * SECURITY NOTE: This decorator should be used sparingly. Most routes
 * should have explicit role requirements via the @Roles() decorator.
 */
export const SkipRolesCheck = () => SetMetadata(SKIP_ROLES_CHECK_KEY, true);
