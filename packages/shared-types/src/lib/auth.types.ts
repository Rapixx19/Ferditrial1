// =============================================================================
// AUTH & USER MANAGEMENT
// =============================================================================

export type UserRole = 'platform_admin' | 'business_owner' | 'business_staff';

export interface User {
  id: string;
  email: string;
  role: UserRole;
  tenantId: string | null;
  name: string | null;
  active: boolean;
  lastLogin: string | null;
  createdAt: string;
  updatedAt: string;
  mfaEnabled?: boolean;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: User;
  tenant: import('./tenant.types.js').Tenant | null;
}

export interface MfaRequiredResponse {
  mfaRequired: true;
  challengeToken: string;
  expiresIn: number;
  message: string;
}

export type LoginResponse = AuthResponse | MfaRequiredResponse;

export interface MfaSetupResponse {
  secret: string;
  qrCodeDataUrl: string;
  otpauthUrl: string;
}

export interface MfaVerifyResponse {
  enabled: boolean;
  recoveryCodes: string[];
  message: string;
}

export interface MfaStatusResponse {
  mfaEnabled: boolean;
  recoveryCodesRemaining: number;
  mfaEnabledAt: string | null;
}

export interface MeResponse {
  user: User;
  tenant: import('./tenant.types.js').Tenant | null;
}

export interface LoginInput {
  email: string;
  password: string;
  rememberMe?: boolean;
}

export interface RegisterInput {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  tenantId?: string;
}
