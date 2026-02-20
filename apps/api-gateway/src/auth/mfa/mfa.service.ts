import { Injectable, Logger, BadRequestException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { PrismaService } from '../../database/prisma.service.js';
import { CacheService } from '../../cache/cache.service.js';
import { CACHE_KEYS, CACHE_TTL } from '../../cache/cache.constants.js';
import { TotpService } from './totp.service.js';
import { RecoveryCodesService, StoredRecoveryCode } from './recovery-codes.service.js';
import { RefreshTokenService } from '../services/refresh-token.service.js';
import {
  MfaSetupResponse,
  MfaSetupVerifyResponse,
  MfaChallengeResponse,
  MfaStatusResponse,
  RecoveryCodesResponse,
  MfaRequiredResponse,
} from './dto/mfa.dto.js';

/**
 * Interface for MFA settings stored in user metadata.
 */
interface MfaSettings {
  /** Whether MFA is enabled */
  enabled: boolean;
  /** Encrypted TOTP secret */
  totpSecret?: string;
  /** Hashed recovery codes */
  recoveryCodes?: StoredRecoveryCode[];
  /** When MFA was enabled */
  enabledAt?: string;
  /** Temporary secret during setup (before verification) */
  pendingSecret?: string;
}

/**
 * Interface for MFA challenge data stored in cache.
 */
interface MfaChallengeData {
  userId: string;
  email: string;
  challengeToken: string;
  createdAt: string;
  expiresAt: string;
}

/**
 * Main orchestration service for MFA (Multi-Factor Authentication).
 * Coordinates between TOTP service, recovery codes service, and database operations.
 *
 * Features:
 * - TOTP setup with QR code generation
 * - TOTP verification during login
 * - Recovery code generation and validation
 * - MFA enable/disable operations
 * - Cache-based MFA challenges for login flow
 */
@Injectable()
export class MfaService {
  private readonly logger = new Logger(MfaService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly cacheService: CacheService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly totpService: TotpService,
    private readonly recoveryCodesService: RecoveryCodesService,
    private readonly refreshTokenService: RefreshTokenService,
  ) {}

  /**
   * Checks if MFA is enabled for a user.
   * @param userId - The user ID to check
   * @returns true if MFA is enabled
   */
  async isMfaEnabled(userId: string): Promise<boolean> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { settings: true },
    });

    if (!user) {
      return false;
    }

    const settings = this.getMfaSettings(user.settings);
    return settings.enabled;
  }

  /**
   * Gets MFA status for a user.
   * @param userId - The user ID
   * @returns MFA status information
   */
  async getMfaStatus(userId: string): Promise<MfaStatusResponse> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { settings: true },
    });

    if (!user) {
      throw new BadRequestException('User not found');
    }

    const settings = this.getMfaSettings(user.settings);

    return {
      mfaEnabled: settings.enabled,
      recoveryCodesRemaining: settings.recoveryCodes
        ? this.recoveryCodesService.countRemainingCodes(settings.recoveryCodes)
        : 0,
      mfaEnabledAt: settings.enabledAt || null,
    };
  }

  /**
   * Initiates MFA setup for a user.
   * Generates a TOTP secret and QR code.
   * The secret is stored temporarily until the user verifies it.
   * @param userId - The user ID
   * @param userEmail - The user's email
   * @returns Setup information with secret and QR code
   */
  async initiateSetup(userId: string, userEmail: string): Promise<MfaSetupResponse> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { settings: true },
    });

    if (!user) {
      throw new BadRequestException('User not found');
    }

    const settings = this.getMfaSettings(user.settings);

    if (settings.enabled) {
      throw new BadRequestException('MFA is already enabled for this account');
    }

    // Generate new TOTP secret
    const { secret, otpauthUrl } = await this.totpService.generateTotpSecret(userEmail);

    // Generate QR code
    const qrCodeDataUrl = await this.totpService.generateQRCode(otpauthUrl);

    // Store pending secret (encrypted) for verification step
    const encryptedPendingSecret = this.totpService.encryptSecret(secret);
    settings.pendingSecret = encryptedPendingSecret;

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        settings: this.serializeSettings(user.settings, settings),
      },
    });

    this.logger.log(`MFA setup initiated for user: ${userId}`);

    return {
      secret,
      qrCodeDataUrl,
      otpauthUrl,
    };
  }

  /**
   * Verifies the TOTP code during MFA setup and enables MFA.
   * @param userId - The user ID
   * @param totpCode - The TOTP code from the authenticator app
   * @returns Verification result with recovery codes
   */
  async verifySetup(userId: string, totpCode: string): Promise<MfaSetupVerifyResponse> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { settings: true },
    });

    if (!user) {
      throw new BadRequestException('User not found');
    }

    const settings = this.getMfaSettings(user.settings);

    if (settings.enabled) {
      throw new BadRequestException('MFA is already enabled');
    }

    if (!settings.pendingSecret) {
      throw new BadRequestException(
        'MFA setup not initiated. Please start the setup process first.',
      );
    }

    // Decrypt and verify the TOTP code
    const secret = this.totpService.decryptSecret(settings.pendingSecret);
    const isValid = await this.totpService.verifyToken(totpCode, secret);

    if (!isValid) {
      throw new BadRequestException('Invalid TOTP code. Please try again.');
    }

    // Generate recovery codes
    const recoveryCodePairs = await this.recoveryCodesService.generateRecoveryCodes();
    const storedRecoveryCodes = this.recoveryCodesService.prepareForStorage(recoveryCodePairs);
    const plaintextCodes = this.recoveryCodesService.extractPlaintextCodes(recoveryCodePairs);

    // Enable MFA
    settings.enabled = true;
    settings.totpSecret = settings.pendingSecret;
    settings.recoveryCodes = storedRecoveryCodes;
    settings.enabledAt = new Date().toISOString();
    delete settings.pendingSecret;

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        settings: this.serializeSettings(user.settings, settings),
      },
    });

    this.logger.log(`MFA enabled for user: ${userId}`);

    return {
      enabled: true,
      recoveryCodes: plaintextCodes,
      message:
        'MFA has been enabled. Save your recovery codes in a secure location. Each code can only be used once.',
    };
  }

  /**
   * Disables MFA for a user account.
   * Requires TOTP code or recovery code for verification.
   * @param userId - The user ID
   * @param totpCode - TOTP code for verification (optional if using recovery code)
   * @param recoveryCode - Recovery code for verification (optional if using TOTP)
   * @returns Confirmation message
   */
  async disableMfa(
    userId: string,
    totpCode?: string,
    recoveryCode?: string,
  ): Promise<{ message: string }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { settings: true },
    });

    if (!user) {
      throw new BadRequestException('User not found');
    }

    const settings = this.getMfaSettings(user.settings);

    if (!settings.enabled) {
      throw new BadRequestException('MFA is not enabled for this account');
    }

    // Verify with TOTP or recovery code
    let isVerified = false;

    if (totpCode && settings.totpSecret) {
      const secret = this.totpService.decryptSecret(settings.totpSecret);
      isVerified = await this.totpService.verifyToken(totpCode, secret);
    } else if (recoveryCode && settings.recoveryCodes) {
      const codeIndex = await this.recoveryCodesService.validateRecoveryCode(
        recoveryCode,
        settings.recoveryCodes,
      );
      isVerified = codeIndex >= 0;
    }

    if (!isVerified) {
      throw new BadRequestException('Invalid verification code. Please try again.');
    }

    // Disable MFA
    settings.enabled = false;
    delete settings.totpSecret;
    delete settings.recoveryCodes;
    delete settings.enabledAt;

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        settings: this.serializeSettings(user.settings, settings),
      },
    });

    this.logger.log(`MFA disabled for user: ${userId}`);

    return { message: 'MFA has been disabled for your account.' };
  }

  /**
   * Regenerates recovery codes for a user.
   * Requires TOTP verification to prevent unauthorized regeneration.
   * @param userId - The user ID
   * @param totpCode - TOTP code for verification
   * @returns New recovery codes
   */
  async regenerateRecoveryCodes(userId: string, totpCode: string): Promise<RecoveryCodesResponse> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { settings: true },
    });

    if (!user) {
      throw new BadRequestException('User not found');
    }

    const settings = this.getMfaSettings(user.settings);

    if (!settings.enabled || !settings.totpSecret) {
      throw new BadRequestException('MFA is not enabled for this account');
    }

    // Verify TOTP code
    const secret = this.totpService.decryptSecret(settings.totpSecret);
    const isValid = await this.totpService.verifyToken(totpCode, secret);

    if (!isValid) {
      throw new BadRequestException('Invalid TOTP code. Please try again.');
    }

    // Generate new recovery codes
    const recoveryCodePairs = await this.recoveryCodesService.generateRecoveryCodes();
    const storedRecoveryCodes = this.recoveryCodesService.prepareForStorage(recoveryCodePairs);
    const plaintextCodes = this.recoveryCodesService.extractPlaintextCodes(recoveryCodePairs);

    // Update stored codes
    settings.recoveryCodes = storedRecoveryCodes;

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        settings: this.serializeSettings(user.settings, settings),
      },
    });

    this.logger.log(`Recovery codes regenerated for user: ${userId}`);

    return {
      recoveryCodes: plaintextCodes,
      message:
        'New recovery codes have been generated. Save them in a secure location. Your old codes are no longer valid.',
    };
  }

  /**
   * Creates an MFA challenge for the login flow.
   * Called when user credentials are valid but MFA is required.
   * @param userId - The user ID
   * @param email - The user's email
   * @returns MFA challenge information
   */
  async createMfaChallenge(userId: string, email: string): Promise<MfaRequiredResponse> {
    // Generate a unique challenge token
    const challengeToken = crypto.randomBytes(32).toString('hex');

    // Calculate expiry time
    const expiresAt = new Date(Date.now() + CACHE_TTL.MFA_CHALLENGE * 1000);

    // Prepare challenge data
    const challengeData: MfaChallengeData = {
      userId,
      email,
      challengeToken,
      createdAt: new Date().toISOString(),
      expiresAt: expiresAt.toISOString(),
    };

    // Store in cache
    const key = CACHE_KEYS.MFA_CHALLENGE(challengeToken);
    const success = await this.cacheService.setWithExpiry(
      key,
      JSON.stringify(challengeData),
      CACHE_TTL.MFA_CHALLENGE,
    );

    if (!success) {
      this.logger.error(`Failed to create MFA challenge for user: ${userId}`);
      throw new BadRequestException('Failed to create MFA challenge. Please try again.');
    }

    this.logger.debug(`MFA challenge created for user: ${userId}`);

    return {
      mfaRequired: true,
      challengeToken,
      expiresIn: CACHE_TTL.MFA_CHALLENGE,
      message: 'MFA verification required. Please enter your authenticator code.',
    };
  }

  /**
   * Verifies an MFA challenge with TOTP code.
   * @param challengeToken - The challenge token from login
   * @param totpCode - The TOTP code from authenticator app
   * @returns Authentication response with tokens
   */
  async verifyMfaChallenge(
    challengeToken: string,
    totpCode: string,
  ): Promise<MfaChallengeResponse> {
    // Get challenge data from cache
    const key = CACHE_KEYS.MFA_CHALLENGE(challengeToken);
    const data = await this.cacheService.get(key);

    if (!data) {
      throw new UnauthorizedException('Invalid or expired MFA challenge');
    }

    const challengeData: MfaChallengeData = JSON.parse(data);

    // Get user and MFA settings
    const user = await this.prisma.user.findUnique({
      where: { id: challengeData.userId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        tenantId: true,
        settings: true,
      },
    });

    if (!user) {
      await this.cacheService.del(key);
      throw new UnauthorizedException('User not found');
    }

    const settings = this.getMfaSettings(user.settings);

    if (!settings.enabled || !settings.totpSecret) {
      await this.cacheService.del(key);
      throw new UnauthorizedException('MFA is not enabled for this account');
    }

    // Verify TOTP code
    const secret = this.totpService.decryptSecret(settings.totpSecret);
    const isValid = await this.totpService.verifyToken(totpCode, secret);

    if (!isValid) {
      throw new UnauthorizedException('Invalid TOTP code');
    }

    // Delete the challenge (one-time use)
    await this.cacheService.del(key);

    // Update last login
    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLogin: new Date() },
    });

    // Generate tokens
    return await this.generateTokenResponse(user);
  }

  /**
   * Verifies an MFA challenge with recovery code.
   * @param challengeToken - The challenge token from login
   * @param recoveryCode - The recovery code
   * @returns Authentication response with tokens
   */
  async verifyMfaChallengeWithRecoveryCode(
    challengeToken: string,
    recoveryCode: string,
  ): Promise<MfaChallengeResponse> {
    // Get challenge data from cache
    const key = CACHE_KEYS.MFA_CHALLENGE(challengeToken);
    const data = await this.cacheService.get(key);

    if (!data) {
      throw new UnauthorizedException('Invalid or expired MFA challenge');
    }

    const challengeData: MfaChallengeData = JSON.parse(data);

    // Get user and MFA settings
    const user = await this.prisma.user.findUnique({
      where: { id: challengeData.userId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        tenantId: true,
        settings: true,
      },
    });

    if (!user) {
      await this.cacheService.del(key);
      throw new UnauthorizedException('User not found');
    }

    const settings = this.getMfaSettings(user.settings);

    if (!settings.enabled || !settings.recoveryCodes) {
      await this.cacheService.del(key);
      throw new UnauthorizedException('MFA is not enabled or no recovery codes available');
    }

    // Validate recovery code
    const codeIndex = await this.recoveryCodesService.validateRecoveryCode(
      recoveryCode,
      settings.recoveryCodes,
    );

    if (codeIndex < 0) {
      throw new UnauthorizedException('Invalid recovery code');
    }

    // Mark recovery code as used
    settings.recoveryCodes = this.recoveryCodesService.markCodeAsUsed(
      settings.recoveryCodes,
      codeIndex,
    );

    // Update user settings
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        lastLogin: new Date(),
        settings: this.serializeSettings(user.settings, settings),
      },
    });

    // Delete the challenge (one-time use)
    await this.cacheService.del(key);

    this.logger.log(`User ${user.id} logged in using recovery code`);

    // Generate tokens
    return await this.generateTokenResponse(user);
  }

  /**
   * Generates JWT tokens for authentication response.
   * Includes refresh token rotation for enhanced security.
   * @param user - User data
   * @returns Token response with access and refresh tokens
   */
  private async generateTokenResponse(user: {
    id: string;
    email: string;
    name: string | null;
    role: string;
    tenantId: string | null;
  }): Promise<MfaChallengeResponse> {
    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      tenantId: user.tenantId,
    };

    const expiresInStr = this.configService.get<string>('JWT_EXPIRES_IN', '15m');
    const refreshExpiresInStr = this.configService.get<string>('JWT_REFRESH_EXPIRES_IN', '7d');

    const expiresInSeconds = this.parseTimeToSeconds(expiresInStr);
    const refreshExpiresInSeconds = this.parseTimeToSeconds(refreshExpiresInStr);

    const accessToken = this.jwtService.sign(payload, {
      expiresIn: expiresInSeconds,
    });

    const refreshToken = this.jwtService.sign(payload, {
      expiresIn: refreshExpiresInSeconds,
    });

    // Create a new token family for this MFA-authenticated login
    const familyId = this.refreshTokenService.createTokenFamily();

    // Store the refresh token in cache with family tracking
    await this.refreshTokenService.storeRefreshToken(
      refreshToken,
      {
        familyId,
        userId: user.id,
        email: user.email,
      },
      refreshExpiresInSeconds,
    );

    this.logger.debug(
      `Generated tokens for MFA user ${user.email}, family: ${familyId.substring(0, 8)}...`,
    );

    return {
      accessToken,
      refreshToken,
      expiresIn: expiresInSeconds,
      user: {
        id: user.id,
        email: user.email,
        name: user.name || '',
        role: user.role,
        tenantId: user.tenantId,
      },
    };
  }

  /**
   * Extracts MFA settings from user settings JSON.
   * @param settings - User settings (can be null, Prisma.JsonValue, or object)
   * @returns MFA settings object
   */
  private getMfaSettings(settings: unknown): MfaSettings {
    if (!settings || typeof settings !== 'object') {
      return { enabled: false };
    }

    const settingsObj = settings as Record<string, unknown>;
    const mfa = settingsObj.mfa as MfaSettings | undefined;

    return mfa || { enabled: false };
  }

  /**
   * Serializes MFA settings back into user settings JSON.
   * @param existingSettings - Current user settings
   * @param mfaSettings - Updated MFA settings
   * @returns Serialized settings object
   */
  private serializeSettings(existingSettings: unknown, mfaSettings: MfaSettings): object {
    const settings =
      existingSettings && typeof existingSettings === 'object'
        ? { ...(existingSettings as object) }
        : {};

    return {
      ...settings,
      mfa: mfaSettings,
    };
  }

  /**
   * Parses time string to seconds.
   * @param time - Time string like "15m", "7d"
   * @returns Seconds
   */
  private parseTimeToSeconds(time: string): number {
    const match = time.match(/^(\d+)([smhd])$/);
    if (!match) return 900; // Default 15 minutes

    const value = parseInt(match[1], 10);
    const unit = match[2];

    switch (unit) {
      case 's':
        return value;
      case 'm':
        return value * 60;
      case 'h':
        return value * 3600;
      case 'd':
        return value * 86400;
      default:
        return 900;
    }
  }
}
