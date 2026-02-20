/**
 * MFA (Multi-Factor Authentication) Module Exports
 *
 * This module provides complete 2FA/MFA functionality including:
 * - TOTP (Time-based One-Time Password) for Google Authenticator support
 * - Recovery codes for backup access
 * - MFA challenge flow during login
 */

// Services
export { MfaService } from './mfa.service.js';
export { TotpService } from './totp.service.js';
export type { TotpSecretResult } from './totp.service.js';
export { RecoveryCodesService } from './recovery-codes.service.js';
export type { RecoveryCodePair, StoredRecoveryCode } from './recovery-codes.service.js';

// Controller
export { MfaController } from './mfa.controller.js';

// DTOs and Types
export {
  // Request DTOs
  VerifyMfaSetupDto,
  VerifyMfaChallengeDto,
  UseRecoveryCodeDto,
  DisableMfaDto,
  RegenerateRecoveryCodesDto,
  // Type Guard
  isMfaRequiredResponse,
} from './dto/mfa.dto.js';

export type {
  // Response Types
  MfaSetupResponse,
  MfaSetupVerifyResponse,
  MfaChallengeResponse,
  RecoveryCodesResponse,
  MfaStatusResponse,
  MfaRequiredResponse,
  LoginWithMfaResponse,
} from './dto/mfa.dto.js';
