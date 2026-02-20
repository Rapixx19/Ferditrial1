import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);

// ============================================================================
// PLATFORM ROLES (no tenantId required)
// These roles operate across all tenants at the platform level
// ============================================================================
export const PlatformRoles = {
  /** Absolute authority - full platform access */
  PLATFORM_OWNER: 'platform_owner',
  /** Customer support - view tenants/users, manage support tickets */
  ADMIN_SUPPORT: 'admin_support',
  /** Operations - manage tenants, users, onboarding */
  ADMIN_OPERATIONS: 'admin_operations',
  /** Finance - billing, subscriptions, invoices */
  ADMIN_FINANCE: 'admin_finance',
  /** Technical - logs, errors, feature flags, infrastructure */
  ADMIN_TECHNICAL: 'admin_technical',
} as const;

// ============================================================================
// TENANT ROLES (requires tenantId)
// These roles operate within a specific tenant context
// ============================================================================
export const TenantRoles = {
  /** Full tenant access - manage everything within their tenant */
  BUSINESS_OWNER: 'business_owner',
  /** Manage staff, AI config, view analytics */
  STAFF_MANAGER: 'staff_manager',
  /** Handle calls, messages, bookings */
  STAFF_RECEPTIONIST: 'staff_receptionist',
  /** Handle leads, orders, sales */
  STAFF_SALES: 'staff_sales',
  /** Read-only access to tenant data */
  STAFF_VIEWER: 'staff_viewer',
} as const;

// ============================================================================
// COMBINED ROLES (for backward compatibility)
// ============================================================================
export const UserRoles = {
  ...PlatformRoles,
  ...TenantRoles,
  // Legacy mappings for backward compatibility
  /** @deprecated Use PLATFORM_OWNER instead */
  PLATFORM_ADMIN: 'platform_owner',
  /** @deprecated Use STAFF_RECEPTIONIST instead */
  BUSINESS_STAFF: 'staff_receptionist',
} as const;

// Type definitions
export type PlatformRole = (typeof PlatformRoles)[keyof typeof PlatformRoles];
export type TenantRole = (typeof TenantRoles)[keyof typeof TenantRoles];
export type UserRole = (typeof UserRoles)[keyof typeof UserRoles];

// Helper to check if a role is a platform-level role
export function isPlatformRole(role: string): role is PlatformRole {
  return Object.values(PlatformRoles).includes(role as PlatformRole);
}

// Helper to check if a role is a tenant-level role
export function isTenantRole(role: string): role is TenantRole {
  return Object.values(TenantRoles).includes(role as TenantRole);
}
