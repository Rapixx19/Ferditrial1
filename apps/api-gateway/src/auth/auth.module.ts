import { Module, OnModuleInit, Global } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ModuleRef } from '@nestjs/core';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { JwtStrategy } from './jwt.strategy.js';
import { ConfigurationException } from '../common/exceptions/business.exception.js';
import { TokenBlacklistService } from './services/token-blacklist.service.js';
import { PasswordResetService } from './services/password-reset.service.js';
import { EmailVerificationService } from './services/email-verification.service.js';
import { AccountLockoutService } from './services/account-lockout.service.js';
import { RefreshTokenService } from './services/refresh-token.service.js';
import { SessionManagementService } from './services/session-management.service.js';
import { ApiKeysService } from './services/api-keys.service.js';
import { AuthRateLimitGuard } from './guards/auth-rate-limit.guard.js';
import { ApiKeyGuard } from './guards/api-key.guard.js';
import { ApiKeyScopesGuard } from './guards/api-key-scopes.guard.js';
import { DualAuthGuard } from './guards/dual-auth.guard.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { CacheModule } from '../cache/cache.module.js';
import { OnboardingModule } from '../onboarding/onboarding.module.js';
import { CalendarSyncModule } from '../calendar-sync/calendar-sync.module.js';

// MFA Services
import { MfaController } from './mfa/mfa.controller.js';
import { MfaService } from './mfa/mfa.service.js';
import { TotpService } from './mfa/totp.service.js';
import { RecoveryCodesService } from './mfa/recovery-codes.service.js';

// OAuth Services
import { OAuthController } from './oauth/oauth.controller.js';
import { OAuthService } from './oauth/oauth.service.js';

// Sessions and API Keys
import { SessionsController } from './sessions.controller.js';
import { ApiKeysController } from './api-keys.controller.js';

/**
 * Validates that the JWT_SECRET environment variable is properly configured.
 * Throws an error if the secret is missing, empty, or uses a default placeholder.
 * @param jwtSecret - The JWT secret to validate
 * @throws Error if the secret is invalid
 */
function validateJwtSecret(jwtSecret: string | undefined): string {
  const INSECURE_PLACEHOLDERS = [
    'your-super-secret-jwt-key-change-in-production',
    'change-me',
    'secret',
    'jwt-secret',
    'your-secret-key',
  ];

  if (!jwtSecret) {
    throw new ConfigurationException(
      'SECURITY ERROR: JWT_SECRET environment variable is not set. ' +
        'Please set a strong, random secret key (minimum 32 characters recommended).',
    );
  }

  if (jwtSecret.length < 32) {
    throw new ConfigurationException(
      'SECURITY ERROR: JWT_SECRET is too short. ' +
        'Please use a secret key of at least 32 characters for adequate security.',
    );
  }

  if (INSECURE_PLACEHOLDERS.includes(jwtSecret.toLowerCase())) {
    throw new ConfigurationException(
      'SECURITY ERROR: JWT_SECRET is using a default placeholder value. ' +
        'Please set a strong, unique secret key for production use.',
    );
  }

  return jwtSecret;
}

@Global()
@Module({
  imports: [
    CacheModule,
    NotificationsModule,
    OnboardingModule,
    CalendarSyncModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => {
        const jwtSecret = configService.get<string>('JWT_SECRET');
        const validatedSecret = validateJwtSecret(jwtSecret);

        return {
          secret: validatedSecret,
          signOptions: {
            expiresIn: 900, // 15 minutes in seconds
          },
        };
      },
      inject: [ConfigService],
    }),
  ],
  controllers: [
    AuthController,
    MfaController,
    SessionsController,
    ApiKeysController,
    OAuthController,
  ],
  providers: [
    AuthService,
    JwtStrategy,
    TokenBlacklistService,
    PasswordResetService,
    EmailVerificationService,
    AccountLockoutService,
    RefreshTokenService,
    SessionManagementService,
    ApiKeysService,
    AuthRateLimitGuard,
    ApiKeyGuard,
    ApiKeyScopesGuard,
    DualAuthGuard,
    JwtAuthGuard,
    // MFA Services
    MfaService,
    TotpService,
    RecoveryCodesService,
    // OAuth Services
    OAuthService,
  ],
  exports: [
    AuthService,
    JwtStrategy,
    TokenBlacklistService,
    PasswordResetService,
    EmailVerificationService,
    AccountLockoutService,
    RefreshTokenService,
    SessionManagementService,
    ApiKeysService,
    AuthRateLimitGuard,
    ApiKeyGuard,
    ApiKeyScopesGuard,
    DualAuthGuard,
    JwtAuthGuard,
    // MFA Services
    MfaService,
    TotpService,
    RecoveryCodesService,
    // OAuth Services
    OAuthService,
  ],
})
export class AuthModule implements OnModuleInit {
  constructor(private readonly moduleRef: ModuleRef) {}

  /**
   * Initializes the module by setting up the MFA challenge creator callback.
   * This avoids circular dependency between AuthService and MfaService.
   */
  onModuleInit(): void {
    const authService = this.moduleRef.get(AuthService, { strict: false });
    const mfaService = this.moduleRef.get(MfaService, { strict: false });

    // Set up the MFA challenge creator callback
    authService.setMfaChallengeCreator(async (userId: string, email: string) =>
      mfaService.createMfaChallenge(userId, email),
    );
  }
}
