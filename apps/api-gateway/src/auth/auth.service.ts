import 'reflect-metadata';
import { Injectable, UnauthorizedException, ConflictException, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../database/prisma.service.js';
import { LoginDto, RegisterDto, JwtPayload, AuthResponse } from './dto/auth.dto.js';
import { MfaRequiredResponse, LoginWithMfaResponse } from './mfa/dto/mfa.dto.js';
import { AccountLockoutService } from './services/account-lockout.service.js';
import { RefreshTokenService } from './services/refresh-token.service.js';
import { EmailVerificationService } from './services/email-verification.service.js';
import { EmailService } from '../notifications/email.service.js';
import { maskEmail } from '../common/utils/pii-mask.util.js';

/**
 * Interface for MFA settings stored in user metadata.
 */
interface MfaSettings {
  enabled: boolean;
  totpSecret?: string;
}

/**
 * Callback type for creating MFA challenges.
 * Used to avoid circular dependency with MfaService.
 */
export type MfaChallengeCreator = (userId: string, email: string) => Promise<MfaRequiredResponse>;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private mfaChallengeCreator?: MfaChallengeCreator;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly accountLockoutService: AccountLockoutService,
    private readonly refreshTokenService: RefreshTokenService,
    private readonly emailVerificationService: EmailVerificationService,
    private readonly emailService: EmailService,
  ) {}

  /**
   * Sets the MFA challenge creator callback.
   * Called by AuthModule during initialization to avoid circular dependency.
   * @param creator - Function to create MFA challenges
   */
  setMfaChallengeCreator(creator: MfaChallengeCreator): void {
    this.mfaChallengeCreator = creator;
  }

  /**
   * Authenticates a user with email and password.
   * If MFA is enabled, returns MfaRequiredResponse instead of tokens.
   * Includes account lockout protection after failed attempts.
   * @param dto - Login credentials
   * @returns AuthResponse with tokens, or MfaRequiredResponse if MFA is required
   */
  async login(dto: LoginDto): Promise<LoginWithMfaResponse> {
    const email = dto.email.toLowerCase();

    // Check if account is locked before attempting authentication
    const lockoutStatus = await this.accountLockoutService.isLocked(email);
    if (lockoutStatus.isLocked) {
      this.logger.warn(`Login attempt on locked account: ${maskEmail(email)}`);
      const remainingMinutes = Math.ceil((lockoutStatus.lockoutRemainingSeconds || 0) / 60);
      throw new UnauthorizedException(
        `Account is temporarily locked due to too many failed login attempts. ` +
          `Please try again in ${remainingMinutes} minute${remainingMinutes !== 1 ? 's' : ''}.`,
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        passwordHash: true,
        name: true,
        role: true,
        tenantId: true,
        active: true,
        emailVerified: true,
        settings: true,
      },
    });

    if (!user || !user.passwordHash) {
      // Record failed attempt even for non-existent users (prevents enumeration)
      await this.accountLockoutService.recordFailedAttempt(email);
      throw new UnauthorizedException('Invalid credentials');
    }

    const isPasswordValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isPasswordValid) {
      // Record failed attempt
      const newStatus = await this.accountLockoutService.recordFailedAttempt(email);

      if (newStatus.isLocked) {
        this.logger.warn(`Account locked after failed attempts: ${maskEmail(email)}`);
        throw new UnauthorizedException(
          'Account is now locked due to too many failed login attempts. ' +
            'Please try again in 15 minutes.',
        );
      }

      this.logger.debug(
        `Failed login attempt for ${maskEmail(email)}: ${newStatus.failedAttempts} attempts, ` +
          `${newStatus.remainingAttempts} remaining`,
      );
      throw new UnauthorizedException('Invalid credentials');
    }

    if (!user.active) {
      throw new UnauthorizedException('Account is disabled');
    }

    // Check if email is verified
    if (!user.emailVerified) {
      this.logger.debug(`Login attempt with unverified email: ${maskEmail(email)}`);
      throw new UnauthorizedException(
        'Email not verified. Please check your email and click the verification link to activate your account.',
      );
    }

    // Successful authentication - reset failed attempts
    await this.accountLockoutService.resetAttempts(email);

    // Check if MFA is enabled for this user
    const mfaSettings = this.getMfaSettings(user.settings);
    if (mfaSettings.enabled && this.mfaChallengeCreator) {
      this.logger.debug(`MFA required for user: ${maskEmail(user.email)}`);
      return this.mfaChallengeCreator(user.id, user.email);
    }

    // Update last login
    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLogin: new Date() },
    });

    return await this.generateTokens(user);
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

  async register(dto: RegisterDto): Promise<AuthResponse> {
    // Check if email already exists
    const existingUser = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (existingUser) {
      throw new ConflictException('Email already registered');
    }

    // Hash password
    const passwordHash = await bcrypt.hash(dto.password, 12);

    // Create user with emailVerified = false
    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        passwordHash,
        name: `${dto.firstName} ${dto.lastName}`,
        role: dto.tenantId ? 'business_staff' : 'platform_admin',
        tenantId: dto.tenantId || null,
        emailVerified: false,
      },
    });

    this.logger.log(`User registered: ${maskEmail(user.email)}`);

    // Generate verification token and send email
    try {
      const verificationToken = await this.emailVerificationService.generateVerificationToken(
        user.id,
        user.email,
      );

      const frontendUrl = this.configService.get<string>('FRONTEND_URL') || 'http://localhost:4000';
      const verificationLink = `${frontendUrl}/verify-email?token=${verificationToken}`;

      await this.emailService.sendVerificationEmail(user.email, {
        userName: user.name || 'User',
        verificationLink,
        expirationTime: '24 hours',
      });

      this.logger.log(`Verification email sent to: ${maskEmail(user.email)}`);
    } catch (error) {
      // Log error but don't fail registration - user can request resend
      this.logger.error(`Failed to send verification email: ${(error as Error).message}`);
    }

    return await this.generateTokens(user);
  }

  /**
   * Refreshes access and refresh tokens using refresh token rotation.
   *
   * Security features:
   * - Each refresh token can only be used once (one-time use)
   * - If a used token is presented, it indicates potential token theft
   * - On theft detection, the entire token family is invalidated
   * - A new refresh token is always issued on successful refresh
   *
   * @param refreshToken - The current refresh token
   * @returns New access and refresh tokens
   * @throws UnauthorizedException if token is invalid, expired, or reused
   */
  async refreshTokens(refreshToken: string): Promise<AuthResponse> {
    // First, validate the token with rotation logic
    const rotationResult = await this.refreshTokenService.validateAndRotate(refreshToken);

    if (!rotationResult.valid) {
      if (rotationResult.theftDetected) {
        this.logger.warn(
          `Refresh token theft detected for user ${rotationResult.email || 'unknown'}`,
        );
      }
      throw new UnauthorizedException(rotationResult.error || 'Invalid refresh token');
    }

    // Verify the JWT is still valid (not tampered with)
    try {
      const payload = this.jwtService.verify<JwtPayload>(refreshToken, {
        secret: this.configService.get<string>('JWT_SECRET'),
      });

      // Ensure the user ID matches (additional security check)
      if (payload.sub !== rotationResult.userId) {
        this.logger.error(
          `User ID mismatch in refresh token: JWT says ${payload.sub}, cache says ${rotationResult.userId}`,
        );
        throw new UnauthorizedException('Invalid refresh token');
      }
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      // JWT verification failed (expired, tampered, etc.)
      this.logger.debug(`JWT verification failed for refresh token: ${(error as Error).message}`);
      throw new UnauthorizedException('Invalid refresh token');
    }

    // Get the user
    const user = await this.prisma.user.findUnique({
      where: { id: rotationResult.userId },
    });

    if (!user || !user.active) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    // Generate new tokens with the same family ID (rotation within the same family)
    return this.generateTokens(user, rotationResult.familyId);
  }

  /**
   * Invalidates a refresh token on logout.
   * @param refreshToken - The refresh token to invalidate
   */
  async invalidateRefreshToken(refreshToken: string): Promise<void> {
    await this.refreshTokenService.invalidateToken(refreshToken);
  }

  /**
   * Invalidates all refresh tokens for a user.
   * Called when user changes password or requests logout from all devices.
   * @param userId - The user ID
   */
  async invalidateAllRefreshTokens(userId: string): Promise<void> {
    await this.refreshTokenService.invalidateAllUserTokens(userId);
  }

  async validateUser(payload: JwtPayload) {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
    });

    if (!user || !user.active) {
      throw new UnauthorizedException('User not found or inactive');
    }

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      tenantId: user.tenantId,
    };
  }

  /**
   * Fetches a tenant by ID for the /me endpoint.
   */
  async getTenantById(tenantId: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
    });
    if (!tenant) return null;
    return {
      id: tenant.id,
      name: tenant.name,
      subdomain: tenant.subdomain,
      industryId: tenant.industryId,
      phoneNumber: tenant.phoneNumber,
      whatsappNumber: tenant.whatsappNumber,
      settings: tenant.settings,
      active: tenant.active,
      createdAt: tenant.createdAt.toISOString(),
      updatedAt: tenant.updatedAt.toISOString(),
    };
  }

  /**
   * Changes the password for an authenticated user.
   * Verifies the current password before updating.
   * @param userId - The ID of the authenticated user
   * @param currentPassword - The user's current password for verification
   * @param newPassword - The new password (plain text, will be hashed)
   */
  async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user || !user.passwordHash) {
      throw new UnauthorizedException('User not found');
    }

    // Verify current password
    const isCurrentPasswordValid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isCurrentPasswordValid) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    // Hash and save new password
    const passwordHash = await bcrypt.hash(newPassword, 12);
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    });

    // Invalidate all refresh tokens for security
    await this.refreshTokenService.invalidateAllUserTokens(userId);

    this.logger.log(`Password changed successfully for user: ${maskEmail(user.email)}`);
  }

  /**
   * Updates the password for a user identified by email.
   * Used during password reset flow.
   * @param email - The email address of the user
   * @param newPassword - The new password (plain text, will be hashed)
   * @returns true if password was updated successfully
   */
  async updatePasswordByEmail(email: string, newPassword: string): Promise<boolean> {
    const user = await this.prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });

    if (!user) {
      this.logger.warn(`Password update attempted for non-existent email: ${maskEmail(email)}`);
      return false;
    }

    // Hash the new password
    const passwordHash = await bcrypt.hash(newPassword, 12);

    // Update the user's password
    await this.prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
    });

    this.logger.log(`Password updated successfully for user: ${maskEmail(email)}`);
    return true;
  }

  /**
   * Checks if a user exists by email.
   * @param email - The email address to check
   * @returns true if user exists, false otherwise
   */
  async userExistsByEmail(email: string): Promise<boolean> {
    const user = await this.prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      select: { id: true },
    });
    return !!user;
  }

  /**
   * Gets a user by email address.
   * @param email - The email address to look up
   * @returns User object with id, email, and name, or null if not found
   */
  async getUserByEmail(
    email: string,
  ): Promise<{ id: string; email: string; name: string | null } | null> {
    const user = await this.prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      select: { id: true, email: true, name: true },
    });
    return user;
  }

  /**
   * Generates access and refresh tokens for a user.
   *
   * @param user - User data to include in the token
   * @param familyId - Optional token family ID. If not provided, creates a new family (fresh login).
   *                   If provided, continues the existing family (token rotation).
   * @returns AuthResponse with tokens and user info
   */
  private async generateTokens(
    user: {
      id: string;
      email: string;
      name: string | null;
      role: string;
      tenantId: string | null;
    },
    familyId?: string,
  ): Promise<AuthResponse> {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      tenantId: user.tenantId,
    };

    const expiresInStr = this.configService.get<string>('JWT_EXPIRES_IN', '15m');
    const refreshExpiresInStr = this.configService.get<string>('JWT_REFRESH_EXPIRES_IN', '7d');

    // Convert to seconds for JWT sign
    const expiresInSeconds = this.parseTimeToSeconds(expiresInStr);
    const refreshExpiresInSeconds = this.parseTimeToSeconds(refreshExpiresInStr);

    const accessToken = this.jwtService.sign(payload, {
      expiresIn: expiresInSeconds,
    });

    const refreshToken = this.jwtService.sign(payload, {
      expiresIn: refreshExpiresInSeconds,
    });

    // Use existing family ID for rotation, or create a new one for fresh login
    const tokenFamilyId = familyId || this.refreshTokenService.createTokenFamily();

    // Store the refresh token in cache with family tracking
    await this.refreshTokenService.storeRefreshToken(
      refreshToken,
      {
        familyId: tokenFamilyId,
        userId: user.id,
        email: user.email,
      },
      refreshExpiresInSeconds,
    );

    this.logger.debug(
      `Generated tokens for user ${user.email}, family: ${tokenFamilyId.substring(0, 8)}...` +
        (familyId ? ' (rotation)' : ' (new login)'),
    );

    // Fetch tenant if user has one
    let tenant = null;
    if (user.tenantId) {
      tenant = await this.getTenantById(user.tenantId);
    }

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
      tenant,
    };
  }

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

  /**
   * Marks a user's email as verified.
   * @param userId - The ID of the user to mark as verified
   * @returns The updated user
   */
  async markEmailVerified(userId: string): Promise<{ id: string; email: string; name: string | null }> {
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: {
        emailVerified: true,
        emailVerifiedAt: new Date(),
      },
      select: {
        id: true,
        email: true,
        name: true,
      },
    });

    this.logger.log(`Email verified for user: ${maskEmail(user.email)}`);
    return user;
  }

  /**
   * Gets a user by ID.
   * @param userId - The user ID
   * @returns User object or null if not found
   */
  async getUserById(userId: string): Promise<{ id: string; email: string; name: string | null } | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, name: true },
    });
    return user;
  }
}
