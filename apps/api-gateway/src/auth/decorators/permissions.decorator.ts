import { SetMetadata, applyDecorators } from '@nestjs/common';

/**
 * Permission-based access control decorator
 *
 * Use this decorator to require specific permissions for an endpoint.
 * The RolesGuard will check if the user's role includes these permissions.
 *
 * @example
 * // Require a single permission
 * @RequiresPermission('manage:customers')
 * async updateCustomer() {}
 *
 * @example
 * // Require multiple permissions (all must be present)
 * @RequiresPermission('view:orders', 'manage:orders')
 * async processOrder() {}
 */
export const PERMISSIONS_KEY = 'permissions';

/**
 * Require specific permissions for access
 * All specified permissions must be present in the user's role
 */
export const RequiresPermission = (...permissions: string[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);

/**
 * Key for checking any permission (OR logic)
 */
export const ANY_PERMISSIONS_KEY = 'any_permissions';

/**
 * Require any of the specified permissions for access
 * At least one of the specified permissions must be present
 */
export const RequiresAnyPermission = (...permissions: string[]) =>
  SetMetadata(ANY_PERMISSIONS_KEY, permissions);

/**
 * Combined decorator for role + permission requirements
 * Useful when you need both role hierarchy and specific permissions
 *
 * @example
 * @RoleAndPermission(['business_owner', 'staff_manager'], ['manage:staff'])
 * async manageStaff() {}
 */
export const RoleAndPermission = (roles: string[], permissions: string[]) =>
  applyDecorators(
    SetMetadata('roles', roles),
    SetMetadata(PERMISSIONS_KEY, permissions),
  );

/**
 * Key for resource ownership check
 */
export const RESOURCE_OWNER_KEY = 'resource_owner';

/**
 * Allow access if user owns the resource
 * The guard will check if user.id matches the resource's owner field
 *
 * @param ownerField - The field name containing the owner ID (default: 'userId')
 */
export const AllowResourceOwner = (ownerField: string = 'userId') =>
  SetMetadata(RESOURCE_OWNER_KEY, ownerField);
