/**
 * Role Hierarchy and Permissions
 *
 * Defines the hierarchical levels for roles and their associated permissions.
 * Higher level = more permissions (can do what lower levels can do)
 */

// ============================================================================
// ROLE HIERARCHY LEVELS
// Higher number = more authority
// ============================================================================
export const RoleHierarchy: Record<string, number> = {
  // Platform roles (highest authority)
  platform_owner: 100, // Absolute authority - can do everything
  admin_support: 80, // Customer support across all tenants
  admin_operations: 80, // Tenant management and onboarding
  admin_finance: 80, // Billing and subscriptions
  admin_technical: 80, // Technical/engineering access

  // Tenant roles (tenant-scoped authority)
  business_owner: 60, // Full control within their tenant
  staff_manager: 40, // Manage staff and operations
  staff_receptionist: 20, // Handle calls and bookings
  staff_sales: 20, // Handle leads and orders
  staff_viewer: 10, // Read-only access

  // Legacy role mappings (for backward compatibility)
  platform_admin: 100, // Maps to platform_owner
  business_staff: 20, // Maps to staff_receptionist
};

// ============================================================================
// ROLE PERMISSIONS
// Each role has explicit permissions. '*' means all permissions.
// ============================================================================
export const RolePermissions: Record<string, string[]> = {
  // Platform Owner - absolute authority
  platform_owner: ['*'],

  // Admin Support - customer support capabilities
  admin_support: [
    'view:tenants',
    'view:users',
    'view:calls',
    'view:messages',
    'view:bookings',
    'view:orders',
    'view:customers',
    'view:leads',
    'manage:support',
    'impersonate:readonly',
  ],

  // Admin Operations - tenant and user management
  admin_operations: [
    'view:tenants',
    'manage:tenants',
    'view:users',
    'manage:users',
    'view:analytics',
    'manage:integrations',
    'manage:onboarding',
    'view:calls',
    'view:messages',
    'view:bookings',
    'view:orders',
  ],

  // Admin Finance - billing and subscriptions
  admin_finance: [
    'view:billing',
    'manage:billing',
    'view:subscriptions',
    'manage:subscriptions',
    'view:usage',
    'manage:invoices',
    'view:tenants',
    'view:analytics',
  ],

  // Admin Technical - technical/engineering access
  admin_technical: [
    'view:logs',
    'view:errors',
    'view:api-usage',
    'manage:integrations',
    'view:ai-config',
    'manage:ai-config',
    'manage:feature-flags',
    'view:infrastructure',
    'view:tenants',
    'view:analytics',
  ],

  // Business Owner - full tenant control
  business_owner: [
    'manage:tenant',
    'view:tenant',
    'manage:staff',
    'view:staff',
    'manage:ai-config',
    'view:ai-config',
    'view:analytics',
    'manage:analytics',
    'manage:integrations',
    'view:integrations',
    'manage:billing',
    'view:billing',
    'view:calls',
    'manage:calls',
    'view:messages',
    'manage:messages',
    'view:bookings',
    'manage:bookings',
    'view:customers',
    'manage:customers',
    'view:leads',
    'manage:leads',
    'view:orders',
    'manage:orders',
    'view:services',
    'manage:services',
    'view:locations',
    'manage:locations',
    'view:knowledge',
    'manage:knowledge',
    'view:webhooks',
    'manage:webhooks',
  ],

  // Staff Manager - operational management
  staff_manager: [
    'view:calls',
    'manage:calls',
    'view:messages',
    'manage:messages',
    'view:bookings',
    'manage:bookings',
    'view:leads',
    'manage:leads',
    'view:orders',
    'manage:orders',
    'view:customers',
    'manage:customers',
    'view:staff',
    'manage:staff',
    'view:analytics',
    'view:ai-config',
    'manage:ai-config',
    'view:services',
    'view:locations',
    'view:knowledge',
  ],

  // Staff Receptionist - front-desk operations
  staff_receptionist: [
    'view:calls',
    'manage:calls',
    'view:messages',
    'manage:messages',
    'view:bookings',
    'manage:bookings',
    'view:customers',
    'manage:customers',
    'view:services',
    'view:locations',
    'view:staff',
  ],

  // Staff Sales - sales operations
  staff_sales: [
    'view:leads',
    'manage:leads',
    'view:orders',
    'manage:orders',
    'view:customers',
    'manage:customers',
    'view:sales-analytics',
    'view:services',
    'view:calls',
    'view:messages',
  ],

  // Staff Viewer - read-only access
  staff_viewer: [
    'view:calls',
    'view:messages',
    'view:bookings',
    'view:orders',
    'view:customers',
    'view:analytics',
    'view:services',
    'view:locations',
    'view:staff',
  ],

  // Legacy mappings
  platform_admin: ['*'],
  business_staff: [
    'view:calls',
    'manage:calls',
    'view:messages',
    'manage:messages',
    'view:bookings',
    'manage:bookings',
    'view:customers',
    'view:services',
    'view:locations',
    'view:staff',
  ],
};

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Get the hierarchy level for a role
 * @param role - The role to check
 * @returns The hierarchy level (0 if role not found)
 */
export function getRoleLevel(role: string): number {
  return RoleHierarchy[role] ?? 0;
}

/**
 * Get the permissions for a role
 * @param role - The role to check
 * @returns Array of permission strings
 */
export function getRolePermissions(role: string): string[] {
  return RolePermissions[role] ?? [];
}

/**
 * Check if a role has a specific permission
 * @param role - The user's role
 * @param permission - The permission to check
 * @returns true if the role has the permission
 */
export function hasPermission(role: string, permission: string): boolean {
  const permissions = getRolePermissions(role);
  return permissions.includes('*') || permissions.includes(permission);
}

/**
 * Check if a role has all specified permissions
 * @param role - The user's role
 * @param requiredPermissions - Array of required permissions
 * @returns true if the role has all required permissions
 */
export function hasAllPermissions(role: string, requiredPermissions: string[]): boolean {
  const permissions = getRolePermissions(role);
  if (permissions.includes('*')) return true;
  return requiredPermissions.every((p) => permissions.includes(p));
}

/**
 * Check if a role has any of the specified permissions
 * @param role - The user's role
 * @param requiredPermissions - Array of permissions to check
 * @returns true if the role has at least one of the required permissions
 */
export function hasAnyPermission(role: string, requiredPermissions: string[]): boolean {
  const permissions = getRolePermissions(role);
  if (permissions.includes('*')) return true;
  return requiredPermissions.some((p) => permissions.includes(p));
}

/**
 * Check if one role is at or above another role's hierarchy level
 * @param userRole - The user's role
 * @param requiredRole - The minimum required role
 * @returns true if userRole >= requiredRole in hierarchy
 */
export function meetsRoleRequirement(userRole: string, requiredRole: string): boolean {
  return getRoleLevel(userRole) >= getRoleLevel(requiredRole);
}

/**
 * Check if a role can access all roles at or below a hierarchy level
 * @param userRole - The user's role
 * @param requiredRoles - Array of acceptable roles
 * @returns true if userRole meets the minimum required level
 */
export function meetsAnyRoleRequirement(userRole: string, requiredRoles: string[]): boolean {
  const userLevel = getRoleLevel(userRole);
  const minRequiredLevel = Math.min(...requiredRoles.map((r) => getRoleLevel(r)));
  return userLevel >= minRequiredLevel;
}
