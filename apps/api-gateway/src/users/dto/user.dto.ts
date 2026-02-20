import { IsString, IsOptional, IsBoolean, IsEmail, MaxLength, MinLength } from 'class-validator';
import { IsStrongPassword } from '../../common/validators/password.validator.js';

export class CreateUserDto {
  @IsEmail()
  @MaxLength(255)
  email!: string;

  @IsString()
  @MinLength(8, { message: 'password must be at least 8 characters' })
  @MaxLength(128, { message: 'password must not exceed 128 characters' })
  @IsStrongPassword({
    message:
      'password must contain at least one uppercase letter, one lowercase letter, and one number',
  })
  password!: string;

  @IsString()
  @MaxLength(50)
  role!: string; // platform_admin, business_owner, business_staff

  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class UpdateUserDto {
  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  email?: string;

  @IsOptional()
  @IsString()
  @MinLength(8, { message: 'password must be at least 8 characters' })
  @MaxLength(128, { message: 'password must not exceed 128 characters' })
  @IsStrongPassword({
    message:
      'password must contain at least one uppercase letter, one lowercase letter, and one number',
  })
  password?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  role?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export interface UserResponse {
  id: string;
  email: string;
  role: string;
  tenantId: string | null;
  name: string | null;
  active: boolean;
  lastLogin: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface UserListResponse {
  data: UserResponse[];
  total: number;
  page: number;
  limit: number;
}

// ============================================================================
// USER ROLES - RBAC System
// ============================================================================

// Platform Roles (no tenantId required)
export const PLATFORM_ROLES = [
  'platform_owner', // Absolute authority (level 100)
  'admin_support', // Customer support (level 80)
  'admin_operations', // Tenant management (level 80)
  'admin_finance', // Billing/subscriptions (level 80)
  'admin_technical', // Technical/engineering (level 80)
] as const;

// Tenant Roles (require tenantId)
export const TENANT_ROLES = [
  'business_owner', // Full tenant access (level 60)
  'staff_manager', // Manage staff (level 40)
  'staff_receptionist', // Calls/bookings (level 20)
  'staff_sales', // Leads/orders (level 20)
  'staff_viewer', // Read-only (level 10)
] as const;

// All valid roles
export const USER_ROLES = [...PLATFORM_ROLES, ...TENANT_ROLES] as const;

// Legacy role mappings for backward compatibility
export const LEGACY_ROLE_MAP: Record<string, string> = {
  platform_admin: 'platform_owner',
  business_staff: 'staff_receptionist',
};

export type PlatformRole = (typeof PLATFORM_ROLES)[number];
export type TenantRole = (typeof TENANT_ROLES)[number];
export type UserRole = (typeof USER_ROLES)[number];

// Helper to check if a role is platform-level
export function isPlatformRole(role: string): role is PlatformRole {
  return PLATFORM_ROLES.includes(role as PlatformRole);
}

// Helper to check if a role is tenant-level
export function isTenantRole(role: string): role is TenantRole {
  return TENANT_ROLES.includes(role as TenantRole);
}

// Helper to normalize legacy roles
export function normalizeRole(role: string): string {
  return LEGACY_ROLE_MAP[role] || role;
}
