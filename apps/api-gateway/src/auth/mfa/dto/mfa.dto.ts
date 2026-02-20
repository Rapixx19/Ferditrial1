import 'reflect-metadata';
import { IsString, IsNotEmpty, Length, Matches, IsOptional, IsBoolean } from 'class-validator';

/**
 * DTO for verifying TOTP code during MFA setup.
 */
export class VerifyMfaSetupDto {
  @IsString()
  @IsNotEmpty()
  @Length(6, 6, { message: 'TOTP code must be exactly 6 digits' })
  @Matches(/^\d{6}$/, { message: 'TOTP code must contain only digits' })
  totpCode!: string;
}

/**
 * DTO for verifying TOTP code during login MFA challenge.
 */
export class VerifyMfaChallengeDto {
  @IsString()
  @IsNotEmpty()
  challengeToken!: string;

  @IsString()
  @IsNotEmpty()
  @Length(6, 6, { message: 'TOTP code must be exactly 6 digits' })
  @Matches(/^\d{6}$/, { message: 'TOTP code must contain only digits' })
  totpCode!: string;
}

/**
 * DTO for using a recovery code during login MFA challenge.
 */
export class UseRecoveryCodeDto {
  @IsString()
  @IsNotEmpty()
  challengeToken!: string;

  @IsString()
  @IsNotEmpty()
  @Length(8, 12, { message: 'Recovery code must be 8-12 characters' })
  @Matches(/^[A-Z0-9-]+$/, { message: 'Recovery code contains invalid characters' })
  recoveryCode!: string;
}

/**
 * DTO for disabling MFA on a user account.
 */
export class DisableMfaDto {
  @IsString()
  @IsNotEmpty()
  @Length(6, 6, { message: 'TOTP code must be exactly 6 digits' })
  @Matches(/^\d{6}$/, { message: 'TOTP code must contain only digits' })
  totpCode!: string;

  @IsOptional()
  @IsBoolean()
  useRecoveryCode?: boolean;

  @IsOptional()
  @IsString()
  @Length(8, 12, { message: 'Recovery code must be 8-12 characters' })
  recoveryCode?: string;
}

/**
 * DTO for regenerating recovery codes.
 */
export class RegenerateRecoveryCodesDto {
  @IsString()
  @IsNotEmpty()
  @Length(6, 6, { message: 'TOTP code must be exactly 6 digits' })
  @Matches(/^\d{6}$/, { message: 'TOTP code must contain only digits' })
  totpCode!: string;
}

/**
 * Response for MFA setup initiation.
 */
export interface MfaSetupResponse {
  /** Base32-encoded TOTP secret */
  secret: string;
  /** QR code data URL for Google Authenticator */
  qrCodeDataUrl: string;
  /** URI for manual entry in authenticator apps */
  otpauthUrl: string;
}

/**
 * Response for MFA setup verification.
 */
export interface MfaSetupVerifyResponse {
  /** Whether MFA was successfully enabled */
  enabled: boolean;
  /** One-time recovery codes for backup access */
  recoveryCodes: string[];
  /** Message to display to user */
  message: string;
}

/**
 * Response for MFA challenge verification.
 */
export interface MfaChallengeResponse {
  /** Access token (JWT) */
  accessToken: string;
  /** Refresh token (JWT) */
  refreshToken: string;
  /** Token expiration time in seconds */
  expiresIn: number;
  /** User information */
  user: {
    id: string;
    email: string;
    name: string;
    role: string;
    tenantId: string | null;
  };
}

/**
 * Response for recovery codes regeneration.
 */
export interface RecoveryCodesResponse {
  /** Newly generated recovery codes */
  recoveryCodes: string[];
  /** Message to display to user */
  message: string;
}

/**
 * Response for MFA status check.
 */
export interface MfaStatusResponse {
  /** Whether MFA is enabled for the user */
  mfaEnabled: boolean;
  /** Number of remaining unused recovery codes */
  recoveryCodesRemaining: number;
  /** When MFA was enabled */
  mfaEnabledAt: string | null;
}

/**
 * Login response when MFA is required.
 */
export interface MfaRequiredResponse {
  /** Indicates MFA is required to complete login */
  mfaRequired: true;
  /** Temporary challenge token for MFA verification */
  challengeToken: string;
  /** Challenge token expiration time in seconds */
  expiresIn: number;
  /** Message to display to user */
  message: string;
}

/**
 * Response for MFA challenge without refresh token (sent via httpOnly cookie).
 */
export type MfaChallengeResponseWithoutRefreshToken = Omit<MfaChallengeResponse, 'refreshToken'>;

/**
 * Union type for login response (either full auth or MFA challenge).
 * Note: MfaChallengeResponseWithoutRefreshToken is used when refreshToken is sent via httpOnly cookie.
 */
export type LoginWithMfaResponse = MfaChallengeResponse | MfaChallengeResponseWithoutRefreshToken | MfaRequiredResponse;

/**
 * Type guard to check if response is MFA required.
 */
export function isMfaRequiredResponse(
  response: LoginWithMfaResponse,
): response is MfaRequiredResponse {
  return 'mfaRequired' in response && response.mfaRequired === true;
}
