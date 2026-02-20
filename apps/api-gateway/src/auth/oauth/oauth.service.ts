import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { PrismaService } from '../../database/prisma.service.js';
import { GoogleCalendarAdapter } from '../../calendar-sync/adapters/google-calendar.adapter.js';
import { MicrosoftCalendarAdapter } from '../../calendar-sync/adapters/microsoft-calendar.adapter.js';
import { RefreshTokenService } from '../services/refresh-token.service.js';
import { maskEmail } from '../../common/utils/pii-mask.util.js';
import type { AuthResponse, JwtPayload } from '../dto/auth.dto.js';

export type OAuthProvider = 'google' | 'microsoft';

interface OAuthState {
  provider: OAuthProvider;
  redirect?: string;
  timestamp: number;
  nonce: string;
}

interface OAuthUserInfo {
  email: string;
  name?: string;
  providerId: string;
}

@Injectable()
export class OAuthService {
  private readonly logger = new Logger(OAuthService.name);
  private readonly stateSecret: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly googleAdapter: GoogleCalendarAdapter,
    private readonly microsoftAdapter: MicrosoftCalendarAdapter,
    private readonly refreshTokenService: RefreshTokenService,
  ) {
    // Use JWT_SECRET for signing state tokens
    this.stateSecret = this.configService.get<string>('JWT_SECRET') || '';
  }

  /**
   * Generates a signed state token for CSRF protection
   */
  generateStateToken(provider: OAuthProvider, redirect?: string): string {
    const state: OAuthState = {
      provider,
      redirect,
      timestamp: Date.now(),
      nonce: crypto.randomBytes(16).toString('hex'),
    };

    const payload = Buffer.from(JSON.stringify(state)).toString('base64url');
    const signature = crypto
      .createHmac('sha256', this.stateSecret)
      .update(payload)
      .digest('base64url');

    return `${payload}.${signature}`;
  }

  /**
   * Validates and decodes a state token
   */
  validateStateToken(stateToken: string): OAuthState {
    const parts = stateToken.split('.');
    if (parts.length !== 2) {
      throw new BadRequestException('Invalid state parameter format');
    }

    const [payload, signature] = parts;
    const expectedSignature = crypto
      .createHmac('sha256', this.stateSecret)
      .update(payload)
      .digest('base64url');

    if (signature !== expectedSignature) {
      throw new BadRequestException('Invalid state parameter signature');
    }

    try {
      const state = JSON.parse(Buffer.from(payload, 'base64url').toString()) as OAuthState;

      // Check if state is not too old (15 minutes max)
      const maxAge = 15 * 60 * 1000;
      if (Date.now() - state.timestamp > maxAge) {
        throw new BadRequestException('OAuth state expired. Please try again.');
      }

      return state;
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new BadRequestException('Invalid state parameter');
    }
  }

  /**
   * Generates OAuth authorization URL for the given provider
   */
  getAuthorizationUrl(provider: OAuthProvider, redirect?: string): string {
    const state = this.generateStateToken(provider, redirect);
    const apiBaseUrl = this.configService.get<string>('API_BASE_URL') || 'http://localhost:3000';

    // Use auth-specific redirect URIs
    if (provider === 'google') {
      const redirectUri = `${apiBaseUrl}/api/v1/auth/oauth/google/callback`;
      return this.googleAdapter.generateAuthUrl(state, redirectUri);
    } else {
      const redirectUri = `${apiBaseUrl}/api/v1/auth/oauth/microsoft/callback`;
      return this.microsoftAdapter.generateAuthUrl(state, redirectUri);
    }
  }

  /**
   * Handles OAuth callback for Google
   */
  async handleGoogleCallback(code: string, stateToken: string): Promise<AuthResponse> {
    const state = this.validateStateToken(stateToken);

    if (state.provider !== 'google') {
      throw new BadRequestException('Invalid provider in state');
    }

    // Exchange code for tokens
    const tokens = await this.googleAdapter.exchangeCodeForTokens(code);

    // Get user info from Google
    const googleUser = await this.googleAdapter.getUserInfo(tokens.accessToken);

    if (!googleUser.email) {
      throw new BadRequestException('Unable to retrieve email from Google account');
    }

    // Find or create user
    const user = await this.findOrCreateOAuthUser(
      {
        email: googleUser.email,
        name: googleUser.name,
        providerId: googleUser.email, // Google uses email as unique identifier
      },
      'google',
      tokens.accessToken,
      tokens.refreshToken,
      tokens.expiryDate,
    );

    return this.generateTokensForUser(user);
  }

  /**
   * Handles OAuth callback for Microsoft
   */
  async handleMicrosoftCallback(code: string, stateToken: string): Promise<AuthResponse> {
    const state = this.validateStateToken(stateToken);

    if (state.provider !== 'microsoft') {
      throw new BadRequestException('Invalid provider in state');
    }

    // Exchange code for tokens
    const tokens = await this.microsoftAdapter.exchangeCodeForTokens(code);

    // Get user info from Microsoft
    const microsoftUser = await this.microsoftAdapter.getUserInfo(tokens.accessToken);

    if (!microsoftUser.email) {
      throw new BadRequestException('Unable to retrieve email from Microsoft account');
    }

    // Find or create user
    const user = await this.findOrCreateOAuthUser(
      {
        email: microsoftUser.email,
        name: microsoftUser.name,
        providerId: microsoftUser.email, // Microsoft uses email as unique identifier
      },
      'microsoft',
      tokens.accessToken,
      tokens.refreshToken,
      tokens.expiryDate,
    );

    return this.generateTokensForUser(user);
  }

  /**
   * Finds an existing user or creates a new one based on OAuth provider info
   */
  private async findOrCreateOAuthUser(
    userInfo: OAuthUserInfo,
    provider: OAuthProvider,
    accessToken: string,
    refreshToken: string,
    expiresAt: number,
  ): Promise<{
    id: string;
    email: string;
    name: string | null;
    role: string;
    tenantId: string | null;
  }> {
    const email = userInfo.email.toLowerCase();

    // First, check if we have an existing OAuth connection
    const existingConnection = await this.prisma.oAuthConnection.findUnique({
      where: {
        provider_providerId: {
          provider,
          providerId: userInfo.providerId,
        },
      },
      include: {
        user: true,
      },
    });

    if (existingConnection) {
      // Update tokens
      await this.prisma.oAuthConnection.update({
        where: { id: existingConnection.id },
        data: {
          accessToken,
          refreshToken,
          expiresAt: new Date(expiresAt),
        },
      });

      const user = existingConnection.user;

      // Update last login
      await this.prisma.user.update({
        where: { id: user.id },
        data: { lastLogin: new Date() },
      });

      this.logger.log(`OAuth login: existing user ${maskEmail(user.email)} via ${provider}`);

      return {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        tenantId: user.tenantId,
      };
    }

    // Check if user exists with this email (account linking)
    const existingUser = await this.prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      // Link OAuth provider to existing account
      await this.prisma.oAuthConnection.create({
        data: {
          userId: existingUser.id,
          provider,
          providerId: userInfo.providerId,
          email,
          accessToken,
          refreshToken,
          expiresAt: new Date(expiresAt),
        },
      });

      // Update last login
      await this.prisma.user.update({
        where: { id: existingUser.id },
        data: { lastLogin: new Date() },
      });

      this.logger.log(`OAuth login: linked ${provider} to existing user ${maskEmail(email)}`);

      return {
        id: existingUser.id,
        email: existingUser.email,
        name: existingUser.name,
        role: existingUser.role,
        tenantId: existingUser.tenantId,
      };
    }

    // Create new user
    const newUser = await this.prisma.user.create({
      data: {
        email,
        name: userInfo.name || email.split('@')[0],
        role: 'business_owner', // Default role for new OAuth users
        emailVerified: true, // OAuth-authenticated emails are verified by the provider
        emailVerifiedAt: new Date(),
        lastLogin: new Date(),
        oauthConnections: {
          create: {
            provider,
            providerId: userInfo.providerId,
            email,
            accessToken,
            refreshToken,
            expiresAt: new Date(expiresAt),
          },
        },
      },
    });

    this.logger.log(`OAuth login: created new user ${maskEmail(email)} via ${provider}`);

    return {
      id: newUser.id,
      email: newUser.email,
      name: newUser.name,
      role: newUser.role,
      tenantId: newUser.tenantId,
    };
  }

  /**
   * Generates access and refresh tokens for a user
   */
  private async generateTokensForUser(user: {
    id: string;
    email: string;
    name: string | null;
    role: string;
    tenantId: string | null;
  }): Promise<AuthResponse> {
    const payload: JwtPayload = {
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

    // Create new token family for OAuth login
    const tokenFamilyId = this.refreshTokenService.createTokenFamily();

    // Store the refresh token
    await this.refreshTokenService.storeRefreshToken(
      refreshToken,
      {
        familyId: tokenFamilyId,
        userId: user.id,
        email: user.email,
      },
      refreshExpiresInSeconds,
    );

    // Fetch tenant if user has one
    let tenant = null;
    if (user.tenantId) {
      const tenantData = await this.prisma.tenant.findUnique({
        where: { id: user.tenantId },
      });
      if (tenantData) {
        tenant = {
          id: tenantData.id,
          name: tenantData.name,
          subdomain: tenantData.subdomain,
          industryId: tenantData.industryId,
          phoneNumber: tenantData.phoneNumber,
          whatsappNumber: tenantData.whatsappNumber,
          settings: tenantData.settings,
          active: tenantData.active,
          createdAt: tenantData.createdAt.toISOString(),
          updatedAt: tenantData.updatedAt.toISOString(),
        };
      }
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
    if (!match) return 900;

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
   * Gets the redirect URL from state or returns default
   */
  getRedirectUrl(stateToken: string): string {
    try {
      const state = this.validateStateToken(stateToken);
      return state.redirect || '/dashboard';
    } catch {
      return '/dashboard';
    }
  }
}
