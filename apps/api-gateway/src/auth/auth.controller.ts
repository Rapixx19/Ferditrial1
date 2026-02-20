import 'reflect-metadata';
import {
  Controller,
  Post,
  Body,
  UseGuards,
  Get,
  Request,
  Res,
  Headers,
  HttpCode,
  HttpStatus,
  Logger,
  UnauthorizedException,
  BadRequestException,
  InternalServerErrorException,
  SetMetadata,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SKIP_TENANT_CHECK_KEY } from '../common/guards/tenant.guard.js';

// Decorator to skip tenant check for auth endpoints (public routes)
const SkipTenantCheck = () => SetMetadata(SKIP_TENANT_CHECK_KEY, true);
import type { Response } from 'express';
import { ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service.js';
import {
  LoginDto,
  RegisterDto,
  AuthResponse,
  AuthResponseWithoutRefreshToken,
  stripRefreshToken,
  ResetPasswordDto,
  SetNewPasswordDto,
  ChangePasswordDto,
  RegisterWithOnboardingDto,
  SendVerificationDto,
  VerifyEmailDto,
  RegisterResponse,
} from './dto/auth.dto.js';
import { EmailVerificationService } from './services/email-verification.service.js';
import { OnboardingService } from '../onboarding/onboarding.service.js';
import { LoginWithMfaResponse } from './mfa/dto/mfa.dto.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { AuthRateLimitGuard } from './guards/auth-rate-limit.guard.js';
import { TokenBlacklistService } from './services/token-blacklist.service.js';
import { PasswordResetService } from './services/password-reset.service.js';
import { EmailService } from '../notifications/email.service.js';
import { Roles, UserRoles } from '../common/decorators/roles.decorator.js';
import { RateLimit } from './decorators/rate-limit.decorator.js';
import { Public } from './decorators/public.decorator.js';
import { SkipRolesCheck } from '../common/decorators/skip-roles-check.decorator.js';
import { maskEmail } from '../common/utils/pii-mask.util.js';

@ApiTags('Auth')
@Controller('auth')
@SkipTenantCheck()
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(
    private readonly authService: AuthService,
    private readonly tokenBlacklistService: TokenBlacklistService,
    private readonly passwordResetService: PasswordResetService,
    private readonly emailVerificationService: EmailVerificationService,
    private readonly emailService: EmailService,
    private readonly configService: ConfigService,
    private readonly onboardingService: OnboardingService,
  ) {}

  /**
   * Gets a required URL from config, throwing an error if not set in production.
   * In development, falls back to localhost for convenience.
   */
  private getRequiredUrl(configKey: string, urlName: string): string {
    const url = this.configService.get<string>(configKey);
    const isProduction = process.env['NODE_ENV'] === 'production';

    if (!url && isProduction) {
      this.logger.error(`CRITICAL: ${urlName} (${configKey}) not configured in production`);
      throw new InternalServerErrorException('Server configuration error');
    }

    return url || 'http://localhost:4000';
  }

  /**
   * Authenticates a user with email and password.
   * If MFA is enabled for the user, returns an MFA challenge instead of tokens.
   * The client should then call /mfa/challenge/verify or /mfa/challenge/recovery.
   */
  private setRefreshTokenCookie(res: Response, refreshToken: string): void {
    const isProduction = process.env.NODE_ENV === 'production';
    // Note: Cannot share cookies across fly.dev subdomains (public suffix)
    // Cookies are scoped to the API domain; frontend handles auth state via context

    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? 'none' : 'lax',
      path: '/api/v1/auth',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });
  }

  private clearRefreshTokenCookie(res: Response): void {
    const isProduction = process.env.NODE_ENV === 'production';

    res.clearCookie('refreshToken', {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? 'none' : 'lax',
      path: '/api/v1/auth',
    });
  }

  @Post('login')
  @Public()
  @SkipRolesCheck()
  @UseGuards(AuthRateLimitGuard)
  @RateLimit({ limit: 5, ttl: 60 }) // 5 attempts per minute per IP
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<LoginWithMfaResponse> {
    const result = await this.authService.login(dto);

    // If login returns tokens (no MFA required), set refresh token as cookie
    if ('refreshToken' in result && result.refreshToken) {
      this.setRefreshTokenCookie(res, result.refreshToken);
      // Remove refreshToken from response body - it's sent via httpOnly cookie
      return stripRefreshToken(result as AuthResponse) as LoginWithMfaResponse;
    }

    return result;
  }

  @Post('register')
  @Public()
  @SkipRolesCheck()
  @UseGuards(AuthRateLimitGuard)
  @RateLimit({ limit: 3, ttl: 60 }) // 3 attempts per minute per IP
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponseWithoutRefreshToken> {
    const result = await this.authService.register(dto);

    if (result.refreshToken) {
      this.setRefreshTokenCookie(res, result.refreshToken);
    }

    // Return response without refreshToken in body - it's sent via httpOnly cookie
    return stripRefreshToken(result);
  }

  /**
   * Combined registration + onboarding endpoint.
   * Creates a user account and immediately provisions their business.
   * Sends verification email - user must verify before logging in.
   */
  @Post('register-with-onboarding')
  @Public()
  @SkipRolesCheck()
  @UseGuards(AuthRateLimitGuard)
  @RateLimit({ limit: 3, ttl: 60 }) // 3 attempts per minute per IP
  async registerWithOnboarding(@Body() dto: RegisterWithOnboardingDto): Promise<RegisterResponse> {
    // Step 1: Register the user
    const registerResult = await this.authService.register({
      email: dto.email,
      password: dto.password,
      firstName: dto.firstName,
      lastName: dto.lastName,
    });

    // Step 2: Complete onboarding to create tenant and provision services
    try {
      await this.onboardingService.completeOnboarding(registerResult.user.id, {
        businessName: dto.businessName,
        industryId: dto.industryId,
        phoneNumber: dto.phone,
        address: dto.address,
        language: dto.language,
        tone: dto.tone,
        greeting: dto.greeting,
      });

      this.logger.log(`Combined registration+onboarding completed for ${maskEmail(dto.email)}`);
    } catch (error) {
      // Log error but don't fail the registration - user can complete onboarding later
      this.logger.error(
        `Onboarding failed after registration for ${maskEmail(dto.email)}: ${error}`,
      );
    }

    // Step 3: Generate verification token and send email
    const verificationToken = await this.emailVerificationService.generateVerificationToken(
      registerResult.user.id,
      dto.email,
    );

    // Build the verification link
    const frontendUrl = this.getRequiredUrl('FRONTEND_URL', 'Frontend URL');
    const verificationLink = `${frontendUrl}/verify-email?token=${verificationToken}`;

    // Send verification email
    try {
      await this.emailService.sendVerificationEmail(dto.email, {
        userName: `${dto.firstName} ${dto.lastName}`,
        verificationLink,
        expirationTime: '24 hours',
        companyName: 'VECTERAI',
      });
      this.logger.log(`Verification email sent to ${maskEmail(dto.email)}`);
    } catch (error) {
      this.logger.error(`Failed to send verification email to ${maskEmail(dto.email)}: ${error}`);
    }

    return {
      message: 'Please check your email to verify your account.',
      userId: registerResult.user.id,
    };
  }

  @Post('refresh')
  @Public()
  @SkipRolesCheck()
  @UseGuards(AuthRateLimitGuard)
  @RateLimit({ limit: 30, ttl: 60 })
  async refresh(
    @Request() req: { cookies?: Record<string, string> },
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponseWithoutRefreshToken> {
    const refreshToken = req.cookies?.refreshToken;
    if (!refreshToken) {
      throw new UnauthorizedException('No refresh token provided');
    }

    // SECURITY: Check if the refresh token has been blacklisted (e.g., after logout)
    const isBlacklisted = await this.tokenBlacklistService.isBlacklisted(refreshToken);
    if (isBlacklisted) {
      this.logger.warn('Attempted to use blacklisted refresh token');
      this.clearRefreshTokenCookie(res);
      throw new UnauthorizedException('Refresh token has been revoked');
    }

    const result = await this.authService.refreshTokens(refreshToken);

    if (result.refreshToken) {
      this.setRefreshTokenCookie(res, result.refreshToken);
    }

    // Return response without refreshToken in body - it's sent via httpOnly cookie
    return stripRefreshToken(result);
  }

  @UseGuards(JwtAuthGuard)
  @SkipRolesCheck()
  @Get('me')
  async getProfile(
    @Request()
    req: {
      user: { id: string; email: string; name: string; role: string; tenantId: string | null };
    },
  ) {
    const user = req.user;

    // Fetch tenant if user has one
    let tenant = null;
    if (user.tenantId) {
      tenant = await this.authService.getTenantById(user.tenantId);
    }

    return { user, tenant };
  }

  @Post('logout')
  @UseGuards(JwtAuthGuard)
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @HttpCode(HttpStatus.OK)
  async logout(
    @Headers('authorization') authHeader: string,
    @Request() req: { cookies?: Record<string, string> },
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ message: string }> {
    // Extract the access token from the Authorization header (format: "Bearer <token>")
    const accessToken = authHeader?.replace('Bearer ', '');

    if (accessToken) {
      // Blacklist the access token to prevent immediate reuse
      this.tokenBlacklistService.addToBlacklist(accessToken);
    }

    // Invalidate the refresh token from cookie
    const refreshToken = req.cookies?.refreshToken;
    if (refreshToken) {
      // SECURITY: Blacklist the refresh token to prevent reuse even if database invalidation fails
      await this.tokenBlacklistService.addToBlacklist(refreshToken);
      await this.authService.invalidateRefreshToken(refreshToken);
      this.logger.debug('Refresh token blacklisted and invalidated on logout');
    }

    // Clear the refresh token cookie
    this.clearRefreshTokenCookie(res);

    return { message: 'Successfully logged out' };
  }

  /**
   * Logs out a user from all devices by invalidating all their refresh tokens.
   * This forces re-authentication on all devices.
   */
  @Post('logout-all')
  @UseGuards(JwtAuthGuard)
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @HttpCode(HttpStatus.OK)
  async logoutAll(
    @Request() req: { user: AuthResponse['user'] },
    @Headers('authorization') authHeader: string,
  ): Promise<{ message: string }> {
    // Blacklist the current access token
    const accessToken = authHeader?.replace('Bearer ', '');
    if (accessToken) {
      this.tokenBlacklistService.addToBlacklist(accessToken);
    }

    // Invalidate all refresh tokens for this user
    await this.authService.invalidateAllRefreshTokens(req.user.id);

    this.logger.log(`User ${maskEmail(req.user.email)} logged out from all devices`);

    return { message: 'Successfully logged out from all devices' };
  }

  /**
   * Initiates the password reset flow by generating a reset token.
   * Always returns success for security reasons (prevents email enumeration).
   */
  @Post('forgot-password')
  @Public()
  @SkipRolesCheck()
  @UseGuards(AuthRateLimitGuard)
  @RateLimit({ limit: 3, ttl: 3600 }) // 3 attempts per hour per IP (stricter to prevent abuse)
  @HttpCode(HttpStatus.OK)
  async forgotPassword(@Body() dto: ResetPasswordDto): Promise<{ message: string }> {
    // Check if user exists and get user info (but always return same response for security)
    const user = await this.authService.getUserByEmail(dto.email);

    if (user) {
      // Generate reset token only if user exists
      const token = this.passwordResetService.generateResetToken(dto.email);

      // Build the password reset link
      const frontendUrl = this.getRequiredUrl('FRONTEND_URL', 'Frontend URL');
      const resetLink = `${frontendUrl}/reset-password?token=${token}`;

      // Send the password reset email
      try {
        await this.emailService.sendPasswordReset(dto.email, {
          userName: user.name || 'User',
          resetLink,
          expirationTime: '1 hour',
          companyName: 'VECTERAI',
        });
        this.logger.log(`Password reset email sent to ${maskEmail(dto.email)}`);
      } catch (error) {
        // Log error but don't expose to user for security
        this.logger.error(
          `Failed to send password reset email to ${maskEmail(dto.email)}: ${error}`,
        );
      }
    } else {
      // Log attempt for non-existent user (for monitoring purposes)
      this.logger.debug(`Password reset requested for non-existent email: ${maskEmail(dto.email)}`);
    }

    // Always return the same response to prevent email enumeration attacks
    return {
      message: 'If an account with that email exists, a password reset link has been sent.',
    };
  }

  /**
   * Resets the password using a valid reset token.
   */
  @Post('reset-password')
  @Public()
  @SkipRolesCheck()
  @UseGuards(AuthRateLimitGuard)
  @RateLimit({ limit: 5, ttl: 60 }) // 5 attempts per minute per IP
  @HttpCode(HttpStatus.OK)
  async resetPassword(@Body() dto: SetNewPasswordDto): Promise<{ message: string }> {
    // Validate the token and get the associated email
    const email = await this.passwordResetService.getEmailFromToken(dto.token);

    // Update the user's password
    const updated = await this.authService.updatePasswordByEmail(email, dto.password);

    if (!updated) {
      // This shouldn't happen if token was valid, but handle it gracefully
      this.logger.error(`Password update failed for valid token. Email: ${maskEmail(email)}`);
      throw new BadRequestException('Failed to update password. Please try again.');
    }

    // Invalidate the token so it can't be reused
    this.passwordResetService.invalidateToken(dto.token);

    this.logger.log(`Password successfully reset for user: ${maskEmail(email)}`);

    return { message: 'Password has been successfully reset.' };
  }

  /**
   * Changes the password for the currently authenticated user.
   * Requires the current password for verification.
   */
  @Post('change-password')
  @UseGuards(JwtAuthGuard)
  @UseGuards(AuthRateLimitGuard)
  @RateLimit({ limit: 3, ttl: 60 })
  @HttpCode(HttpStatus.OK)
  async changePassword(
    @Body() dto: ChangePasswordDto,
    @Request() req: { user: AuthResponse['user'] },
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ message: string }> {
    await this.authService.changePassword(req.user.id, dto.currentPassword, dto.newPassword);

    // Clear the refresh token cookie since all tokens are invalidated
    this.clearRefreshTokenCookie(res);

    return { message: 'Password changed successfully. Please log in again.' };
  }

  /**
   * Resends verification email to the user.
   * Rate limited to prevent abuse.
   */
  @Post('send-verification')
  @Public()
  @SkipRolesCheck()
  @UseGuards(AuthRateLimitGuard)
  @RateLimit({ limit: 3, ttl: 3600 }) // 3 attempts per hour per IP
  @HttpCode(HttpStatus.OK)
  async sendVerification(@Body() dto: SendVerificationDto): Promise<{ message: string }> {
    // Get user by email
    const user = await this.authService.getUserByEmail(dto.email);

    if (user) {
      // Generate new verification token
      const verificationToken = await this.emailVerificationService.generateVerificationToken(
        user.id,
        dto.email,
      );

      // Build the verification link
      const frontendUrl = this.getRequiredUrl('FRONTEND_URL', 'Frontend URL');
      const verificationLink = `${frontendUrl}/verify-email?token=${verificationToken}`;

      // Send verification email
      try {
        await this.emailService.sendVerificationEmail(dto.email, {
          userName: user.name || 'User',
          verificationLink,
          expirationTime: '24 hours',
          companyName: 'VECTERAI',
        });
        this.logger.log(`Verification email resent to ${maskEmail(dto.email)}`);
      } catch (error) {
        this.logger.error(`Failed to send verification email to ${maskEmail(dto.email)}: ${error}`);
      }
    } else {
      this.logger.debug(
        `Verification email requested for non-existent email: ${maskEmail(dto.email)}`,
      );
    }

    // Always return the same response to prevent email enumeration
    return {
      message: 'If an account with that email exists, a verification link has been sent.',
    };
  }

  /**
   * Verifies the user's email address using the verification token.
   */
  @Post('verify-email')
  @Public()
  @SkipRolesCheck()
  @UseGuards(AuthRateLimitGuard)
  @RateLimit({ limit: 10, ttl: 60 }) // 10 attempts per minute per IP
  @HttpCode(HttpStatus.OK)
  async verifyEmail(@Body() dto: VerifyEmailDto): Promise<{ message: string }> {
    // Validate the token
    const tokenData = await this.emailVerificationService.validateVerificationToken(dto.token);

    // Mark the user's email as verified
    await this.authService.markEmailVerified(tokenData.userId);

    // Invalidate the token
    await this.emailVerificationService.invalidateToken(dto.token);

    this.logger.log(`Email verified for user: ${maskEmail(tokenData.email)}`);

    return { message: 'Email verified successfully. You can now log in.' };
  }
}
