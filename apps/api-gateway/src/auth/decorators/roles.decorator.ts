/**
 * Re-export from common/decorators for backward compatibility
 * The main role definitions are in common/decorators/roles.decorator.ts
 */
export {
  ROLES_KEY,
  Roles,
  PlatformRoles,
  TenantRoles,
  UserRoles,
  isPlatformRole,
  isTenantRole,
} from '../../common/decorators/roles.decorator.js';

export type {
  PlatformRole,
  TenantRole,
  UserRole,
} from '../../common/decorators/roles.decorator.js';
