import { registerAs } from '@nestjs/config';

/**
 * Authentication configuration interface.
 * Contains JWT, MFA, and account security settings.
 */
export interface AuthConfig {
  /** JWT configuration */
  jwt: {
    /** Secret key for signing JWTs */
    secret: string;
    /** Access token expiry (e.g., '15m', '1h') */
    expiresIn: string;
    /** Refresh token expiry (e.g., '7d') */
    refreshExpiresIn: string;
  };
  /** Multi-Factor Authentication settings */
  mfa: {
    /** TOTP issuer name (shown in authenticator apps) */
    totpIssuer: string;
    /** TOTP token digits (default: 6) */
    totpDigits: number;
    /** TOTP time step in seconds (default: 30) */
    totpPeriod: number;
    /** MFA challenge token expiry in seconds */
    challengeExpirySeconds: number;
    /** MFA setup data expiry in seconds */
    setupExpirySeconds: number;
    /** Number of recovery codes to generate */
    recoveryCodeCount: number;
  };
  /** Account lockout settings for brute force protection */
  lockout: {
    /** Maximum failed login attempts before lockout */
    maxAttempts: number;
    /** Lockout duration in seconds */
    lockoutDuration: number;
    /** Window for counting failed attempts in seconds */
    attemptWindow: number;
  };
  /** Password policy settings */
  password: {
    /** Minimum password length */
    minLength: number;
    /** Require at least one uppercase letter */
    requireUppercase: boolean;
    /** Require at least one lowercase letter */
    requireLowercase: boolean;
    /** Require at least one number */
    requireNumber: boolean;
    /** Require at least one special character */
    requireSpecialChar: boolean;
    /** Bcrypt salt rounds */
    saltRounds: number;
  };
  /** Password reset token expiry in seconds */
  resetTokenExpirySeconds: number;
}

export const authConfig = registerAs(
  'auth',
  (): AuthConfig => ({
    jwt: {
      secret: process.env.JWT_SECRET || '',
      expiresIn: process.env.JWT_EXPIRES_IN || '15m',
      refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
    },
    mfa: {
      totpIssuer: process.env.MFA_TOTP_ISSUER || 'VECTERAI',
      totpDigits: parseInt(process.env.MFA_TOTP_DIGITS || '6', 10),
      totpPeriod: parseInt(process.env.MFA_TOTP_PERIOD || '30', 10),
      challengeExpirySeconds: parseInt(process.env.MFA_CHALLENGE_EXPIRY || '300', 10), // 5 minutes
      setupExpirySeconds: parseInt(process.env.MFA_SETUP_EXPIRY || '600', 10), // 10 minutes
      recoveryCodeCount: parseInt(process.env.MFA_RECOVERY_CODE_COUNT || '10', 10),
    },
    lockout: {
      maxAttempts: parseInt(process.env.LOCKOUT_MAX_ATTEMPTS || '5', 10),
      lockoutDuration: parseInt(process.env.LOCKOUT_DURATION || '900', 10), // 15 minutes
      attemptWindow: parseInt(process.env.LOCKOUT_ATTEMPT_WINDOW || '900', 10), // 15 minutes
    },
    password: {
      minLength: parseInt(process.env.PASSWORD_MIN_LENGTH || '8', 10),
      requireUppercase: process.env.PASSWORD_REQUIRE_UPPERCASE !== 'false',
      requireLowercase: process.env.PASSWORD_REQUIRE_LOWERCASE !== 'false',
      requireNumber: process.env.PASSWORD_REQUIRE_NUMBER !== 'false',
      requireSpecialChar: process.env.PASSWORD_REQUIRE_SPECIAL !== 'false',
      saltRounds: parseInt(process.env.PASSWORD_SALT_ROUNDS || '12', 10),
    },
    resetTokenExpirySeconds: parseInt(process.env.RESET_TOKEN_EXPIRY || '3600', 10), // 1 hour
  }),
);

export type AuthConfigType = ReturnType<typeof authConfig>;
