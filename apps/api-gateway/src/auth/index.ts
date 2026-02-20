// Module
export { AuthModule } from './auth.module.js';

// Services
export { AuthService } from './auth.service.js';
export { TokenBlacklistService } from './services/token-blacklist.service.js';
export { PasswordResetService } from './services/password-reset.service.js';
export { AccountLockoutService } from './services/account-lockout.service.js';
export { RefreshTokenService } from './services/refresh-token.service.js';

// Controller
export { AuthController } from './auth.controller.js';

// Strategy
export { JwtStrategy } from './jwt.strategy.js';

// Guards
export { JwtAuthGuard } from './guards/jwt-auth.guard.js';
export { AuthRateLimitGuard } from './guards/auth-rate-limit.guard.js';

// Decorators
export { Public } from './decorators/public.decorator.js';
export { CurrentUser } from './decorators/current-user.decorator.js';
export { RateLimit } from './decorators/rate-limit.decorator.js';
export { Roles } from './decorators/roles.decorator.js';
export {
  RequiresPermission,
  RequiresAnyPermission,
  RoleAndPermission,
  AllowResourceOwner,
  PERMISSIONS_KEY,
  ANY_PERMISSIONS_KEY,
  RESOURCE_OWNER_KEY,
} from './decorators/permissions.decorator.js';

// DTOs
export {
  LoginDto,
  RegisterDto,
  RefreshTokenDto,
  ResetPasswordDto,
  SetNewPasswordDto,
} from './dto/index.js';

export type { JwtPayload, AuthResponse } from './dto/index.js';

// RBAC (Role-Based Access Control)
export * from './rbac/index.js';

// MFA Sub-module
export * from './mfa/index.js';
