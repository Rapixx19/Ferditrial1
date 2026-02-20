/**
 * RBAC (Role-Based Access Control) barrel export
 */

export {
  RoleHierarchy,
  RolePermissions,
  getRoleLevel,
  getRolePermissions,
  hasPermission,
  hasAllPermissions,
  hasAnyPermission,
  meetsRoleRequirement,
  meetsAnyRoleRequirement,
} from './role-hierarchy.js';
