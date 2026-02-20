import 'reflect-metadata';
import { Controller, Get, Query, Res, Logger } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiQuery } from '@nestjs/swagger';
import type { Response } from 'express';
import { OAuthService } from './oauth.service.js';
import { Public } from '../decorators/public.decorator.js';

@ApiTags('OAuth')
@Controller('auth/oauth')
export class OAuthController {
  private readonly logger = new Logger(OAuthController.name);

  constructor(private readonly oauthService: OAuthService) {}

  // ============================================================================
  // GOOGLE OAUTH
  // ============================================================================

  /**
   * GET /api/v1/auth/oauth/google
   * Initiates Google OAuth flow - redirects user to Google consent screen
   */
  @Get('google')
  @Public()
  @ApiOperation({ summary: 'Initiate Google OAuth login' })
  @ApiQuery({ name: 'redirect', required: false, description: 'URL to redirect after login' })
  @ApiResponse({ status: 302, description: 'Redirects to Google OAuth consent screen' })
  async initiateGoogleOAuth(
    @Query('redirect') redirect: string | undefined,
    @Res() res: Response,
  ): Promise<void> {
    this.logger.log('Initiating Google OAuth login flow');

    const authUrl = this.oauthService.getAuthorizationUrl('google', redirect);
    res.redirect(authUrl);
  }

  /**
   * GET /api/v1/auth/oauth/google/callback
   * Handles Google OAuth callback - exchanges code for tokens and logs in user
   */
  @Get('google/callback')
  @Public()
  @ApiOperation({ summary: 'Handle Google OAuth callback' })
  @ApiQuery({ name: 'code', description: 'Authorization code from Google' })
  @ApiQuery({ name: 'state', description: 'State parameter for CSRF protection' })
  @ApiQuery({ name: 'error', required: false, description: 'Error from Google OAuth' })
  @ApiResponse({ status: 302, description: 'Redirects to frontend with token' })
  async handleGoogleCallback(
    @Query('code') code: string,
    @Query('state') state: string,
    @Query('error') error: string | undefined,
    @Query('error_description') errorDescription: string | undefined,
    @Res() res: Response,
  ): Promise<void> {
    const frontendUrl = this.getFrontendUrl();

    if (error) {
      this.logger.error(`Google OAuth error: ${error} - ${errorDescription}`);
      res.redirect(`${frontendUrl}/login?error=${encodeURIComponent(error)}`);
      return;
    }

    if (!code || !state) {
      this.logger.error('Missing code or state in Google OAuth callback');
      res.redirect(`${frontendUrl}/login?error=missing_params`);
      return;
    }

    try {
      const authResponse = await this.oauthService.handleGoogleCallback(code, state);

      // Get the original redirect URL from state
      const redirectPath = this.oauthService.getRedirectUrl(state);

      // Redirect to frontend with tokens
      const redirectUrl = new URL(`${frontendUrl}/oauth/callback`);
      redirectUrl.searchParams.set('token', authResponse.accessToken);
      redirectUrl.searchParams.set('refresh', authResponse.refreshToken);
      redirectUrl.searchParams.set('redirect', redirectPath);

      this.logger.log(`Google OAuth login successful for user ${authResponse.user.email}`);
      res.redirect(redirectUrl.toString());
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Authentication failed';
      this.logger.error(`Google OAuth callback failed: ${errorMessage}`);
      res.redirect(`${frontendUrl}/login?error=${encodeURIComponent(errorMessage)}`);
    }
  }

  // ============================================================================
  // MICROSOFT OAUTH
  // ============================================================================

  /**
   * GET /api/v1/auth/oauth/microsoft
   * Initiates Microsoft OAuth flow - redirects user to Microsoft consent screen
   */
  @Get('microsoft')
  @Public()
  @ApiOperation({ summary: 'Initiate Microsoft OAuth login' })
  @ApiQuery({ name: 'redirect', required: false, description: 'URL to redirect after login' })
  @ApiResponse({ status: 302, description: 'Redirects to Microsoft OAuth consent screen' })
  async initiateMicrosoftOAuth(
    @Query('redirect') redirect: string | undefined,
    @Res() res: Response,
  ): Promise<void> {
    this.logger.log('Initiating Microsoft OAuth login flow');

    const authUrl = this.oauthService.getAuthorizationUrl('microsoft', redirect);
    res.redirect(authUrl);
  }

  /**
   * GET /api/v1/auth/oauth/microsoft/callback
   * Handles Microsoft OAuth callback - exchanges code for tokens and logs in user
   */
  @Get('microsoft/callback')
  @Public()
  @ApiOperation({ summary: 'Handle Microsoft OAuth callback' })
  @ApiQuery({ name: 'code', description: 'Authorization code from Microsoft' })
  @ApiQuery({ name: 'state', description: 'State parameter for CSRF protection' })
  @ApiQuery({ name: 'error', required: false, description: 'Error from Microsoft OAuth' })
  @ApiResponse({ status: 302, description: 'Redirects to frontend with token' })
  async handleMicrosoftCallback(
    @Query('code') code: string,
    @Query('state') state: string,
    @Query('error') error: string | undefined,
    @Query('error_description') errorDescription: string | undefined,
    @Res() res: Response,
  ): Promise<void> {
    const frontendUrl = this.getFrontendUrl();

    if (error) {
      this.logger.error(`Microsoft OAuth error: ${error} - ${errorDescription}`);
      res.redirect(`${frontendUrl}/login?error=${encodeURIComponent(error)}`);
      return;
    }

    if (!code || !state) {
      this.logger.error('Missing code or state in Microsoft OAuth callback');
      res.redirect(`${frontendUrl}/login?error=missing_params`);
      return;
    }

    try {
      const authResponse = await this.oauthService.handleMicrosoftCallback(code, state);

      // Get the original redirect URL from state
      const redirectPath = this.oauthService.getRedirectUrl(state);

      // Redirect to frontend with tokens
      const redirectUrl = new URL(`${frontendUrl}/oauth/callback`);
      redirectUrl.searchParams.set('token', authResponse.accessToken);
      redirectUrl.searchParams.set('refresh', authResponse.refreshToken);
      redirectUrl.searchParams.set('redirect', redirectPath);

      this.logger.log(`Microsoft OAuth login successful for user ${authResponse.user.email}`);
      res.redirect(redirectUrl.toString());
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Authentication failed';
      this.logger.error(`Microsoft OAuth callback failed: ${errorMessage}`);
      res.redirect(`${frontendUrl}/login?error=${encodeURIComponent(errorMessage)}`);
    }
  }

  // ============================================================================
  // HELPERS
  // ============================================================================

  private getFrontendUrl(): string {
    // This would come from ConfigService in production
    return process.env.FRONTEND_URL || 'http://localhost:3001';
  }
}
