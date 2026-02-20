import 'reflect-metadata';
import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  Query,
  Headers,
  UseGuards,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
  Req,
  Res,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { Request } from 'express';
import { CalendarSyncService, CalendarIntegrationSummary } from './calendar-sync.service.js';
import {
  InitiateOAuthDto,
  OAuthCallbackDto,
  TriggerSyncDto,
  SyncDirection,
} from './dto/calendar-sync.dto.js';
import type {
  OAuthUrlResponse,
  SyncResultResponse,
  CalendarConnectionStatus,
  DisconnectResponse,
} from './dto/calendar-sync.dto.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Roles, UserRoles } from '../common/decorators/roles.decorator.js';

// Extended request type with user info
interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    tenantId?: string;
    role?: string;
  };
}

@ApiTags('Calendar')
@ApiBearerAuth()
@Controller('tenants/:tenantId/calendar-sync')
@UseGuards(JwtAuthGuard)
export class CalendarSyncController {
  private readonly logger = new Logger(CalendarSyncController.name);

  constructor(private readonly calendarSyncService: CalendarSyncService) {}

  // ============================================================================
  // OAUTH ENDPOINTS
  // ============================================================================

  /**
   * GET /api/tenants/:tenantId/calendar/auth/google
   * Initiates Google OAuth flow - returns the OAuth URL to redirect the user to
   */
  @Get('auth/google')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @ApiOperation({ summary: 'Start Google Calendar OAuth flow' })
  @ApiParam({ name: 'tenantId', description: 'Tenant ID' })
  @ApiResponse({ status: 200, description: 'OAuth URL generated successfully' })
  async initiateGoogleOAuth(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Query() _dto: InitiateOAuthDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<OAuthUrlResponse> {
    const userId = req.user?.id;
    if (!userId) {
      throw new UnauthorizedException('User not authenticated');
    }

    this.logger.log(`Initiating Google OAuth for user ${userId}, tenant ${tenantId}`);
    return this.calendarSyncService.initiateOAuth(tenantId, userId, 'google');
  }

  /**
   * GET /api/tenants/:tenantId/calendar/callback
   * Handles OAuth callback from Google
   */
  @Get('callback')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @ApiOperation({ summary: 'Handle OAuth callback' })
  @ApiParam({ name: 'tenantId', description: 'Tenant ID' })
  @ApiQuery({ name: 'code', description: 'OAuth authorization code' })
  @ApiQuery({ name: 'state', description: 'OAuth state parameter' })
  async handleOAuthCallback(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Query() dto: OAuthCallbackDto,
    @Res() res: Response,
  ): Promise<void> {
    this.logger.log('Handling OAuth callback');

    if (dto.error) {
      this.logger.error(`OAuth error: ${dto.error} - ${dto.errorDescription}`);
      res.redirect(`/calendar/error?error=${encodeURIComponent(dto.error)}`);
      return;
    }

    try {
      const result = await this.calendarSyncService.handleOAuthCallback(dto.code, dto.state || '');
      res.redirect(`/calendar/success?email=${encodeURIComponent(result.email || '')}`);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(`OAuth callback failed: ${errorMessage}`);
      res.redirect(`/calendar/error?error=${encodeURIComponent(errorMessage)}`);
    }
  }

  // ============================================================================
  // MICROSOFT OAUTH ENDPOINTS
  // ============================================================================

  /**
   * GET /api/tenants/:tenantId/calendar-sync/microsoft/auth
   * Initiates Microsoft OAuth flow - returns the OAuth URL to redirect the user to
   */
  @Get('microsoft/auth')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @ApiOperation({ summary: 'Start Microsoft Calendar OAuth flow' })
  @ApiParam({ name: 'tenantId', description: 'Tenant ID' })
  @ApiResponse({ status: 200, description: 'OAuth URL generated successfully' })
  async initiateMicrosoftOAuth(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Query() _dto: InitiateOAuthDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<OAuthUrlResponse> {
    const userId = req.user?.id;
    if (!userId) {
      throw new UnauthorizedException('User not authenticated');
    }

    this.logger.log(`Initiating Microsoft OAuth for user ${userId}, tenant ${tenantId}`);
    return this.calendarSyncService.initiateOAuth(tenantId, userId, 'microsoft');
  }

  /**
   * GET /api/tenants/:tenantId/calendar-sync/microsoft/callback
   * Handles OAuth callback from Microsoft
   */
  @Get('microsoft/callback')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @ApiOperation({ summary: 'Handle Microsoft OAuth callback' })
  @ApiParam({ name: 'tenantId', description: 'Tenant ID' })
  @ApiQuery({ name: 'code', description: 'OAuth authorization code' })
  @ApiQuery({ name: 'state', description: 'OAuth state parameter' })
  @ApiResponse({ status: 200, description: 'Microsoft Calendar connected successfully' })
  async handleMicrosoftOAuthCallback(
    @Param('tenantId', ParseUUIDPipe) _tenantId: string,
    @Query() dto: OAuthCallbackDto,
  ): Promise<{ success: boolean; message: string; email?: string }> {
    this.logger.log('Handling Microsoft OAuth callback');

    if (dto.error) {
      this.logger.error(`Microsoft OAuth error: ${dto.error} - ${dto.errorDescription}`);
      throw new UnauthorizedException(dto.error);
    }

    const result = await this.calendarSyncService.handleMicrosoftOAuthCallback(
      dto.code,
      dto.state || '',
    );

    return {
      success: true,
      message: 'Microsoft Calendar connected successfully',
      email: result.email,
    };
  }

  /**
   * DELETE /api/tenants/:tenantId/calendar-sync/microsoft/disconnect
   * Disconnects Microsoft calendar integration
   */
  @Delete('microsoft/disconnect')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @ApiOperation({ summary: 'Disconnect Microsoft Calendar integration' })
  @ApiParam({ name: 'tenantId', description: 'Tenant ID' })
  @ApiResponse({ status: 200, description: 'Microsoft Calendar disconnected successfully' })
  async disconnectMicrosoftCalendar(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<DisconnectResponse> {
    const userId = req.user?.id;
    if (!userId) {
      throw new UnauthorizedException('User not authenticated');
    }

    this.logger.log(`Disconnecting Microsoft Calendar for user ${userId}, tenant ${tenantId}`);
    return this.calendarSyncService.disconnectMicrosoftCalendar(tenantId, userId);
  }

  /**
   * POST /api/tenants/:tenantId/calendar-sync/microsoft/sync
   * Triggers a manual sync to Microsoft Calendar
   */
  @Post('microsoft/sync')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @ApiOperation({ summary: 'Trigger manual sync to Microsoft Calendar' })
  @ApiParam({ name: 'tenantId', description: 'Tenant ID' })
  @ApiResponse({ status: 200, description: 'Sync to Microsoft Calendar triggered successfully' })
  async syncToMicrosoftCalendar(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<SyncResultResponse> {
    const userId = req.user?.id;
    if (!userId) {
      throw new UnauthorizedException('User not authenticated');
    }

    this.logger.log(`Triggering Microsoft Calendar sync for tenant ${tenantId}`);
    await this.calendarSyncService.syncAppointmentsToMicrosoftCalendar(tenantId);

    return {
      success: true,
      message: 'Sync to Microsoft Calendar completed successfully',
      direction: SyncDirection.BIDIRECTIONAL,
      stats: {
        appointmentsCreated: 0,
        appointmentsUpdated: 0,
        appointmentsDeleted: 0,
        eventsCreated: 0,
        eventsUpdated: 0,
        eventsDeleted: 0,
        conflictsResolved: 0,
        skipped: 0,
      },
      errors: [],
      startedAt: new Date(),
      completedAt: new Date(),
    };
  }

  // ============================================================================
  // INTEGRATIONS ENDPOINTS
  // ============================================================================

  /**
   * GET /api/tenants/:tenantId/calendar/integrations
   * Lists all calendar integrations for the tenant
   */
  @Get('integrations')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @ApiOperation({ summary: 'List calendar integrations' })
  @ApiParam({ name: 'tenantId', description: 'Tenant ID' })
  @ApiResponse({ status: 200, description: 'List of calendar integrations' })
  async getIntegrations(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
  ): Promise<CalendarIntegrationSummary[]> {
    this.logger.log(`Getting integrations for tenant ${tenantId}`);
    return this.calendarSyncService.getIntegrations(tenantId);
  }

  /**
   * DELETE /api/tenants/:tenantId/calendar/:integrationId
   * Disconnects a calendar integration
   */
  @Delete(':integrationId')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @ApiOperation({ summary: 'Disconnect calendar integration' })
  @ApiParam({ name: 'tenantId', description: 'Tenant ID' })
  @ApiParam({ name: 'integrationId', description: 'Integration ID' })
  @ApiResponse({ status: 200, description: 'Calendar disconnected successfully' })
  async disconnectCalendar(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('integrationId', ParseUUIDPipe) integrationId: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<DisconnectResponse> {
    const userId = req.user?.id;
    if (!userId) {
      throw new UnauthorizedException('User not authenticated');
    }

    this.logger.log(`Disconnecting calendar integration ${integrationId} for tenant ${tenantId}`);
    return this.calendarSyncService.disconnectCalendar(tenantId, userId);
  }

  // ============================================================================
  // SYNC ENDPOINTS
  // ============================================================================

  /**
   * POST /api/tenants/:tenantId/calendar/sync
   * Triggers a manual calendar sync
   */
  @Post('sync')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @ApiOperation({ summary: 'Trigger manual calendar sync' })
  @ApiParam({ name: 'tenantId', description: 'Tenant ID' })
  @ApiResponse({ status: 200, description: 'Sync triggered successfully' })
  async triggerSync(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: TriggerSyncDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<SyncResultResponse> {
    const userId = req.user?.id;
    if (!userId) {
      throw new UnauthorizedException('User not authenticated');
    }

    this.logger.log(`Triggering sync for tenant ${tenantId}`);

    // Sync appointments to calendar
    if (dto.direction === 'to_google' || dto.direction === 'bidirectional') {
      await this.calendarSyncService.syncAppointmentsToCalendar(tenantId);
    }

    // Sync calendar to appointments
    if (dto.direction === 'from_google' || dto.direction === 'bidirectional') {
      await this.calendarSyncService.syncCalendarToAppointments(tenantId);
    }

    return {
      success: true,
      message: 'Sync completed successfully',
      direction: dto.direction || SyncDirection.BIDIRECTIONAL,
      stats: {
        appointmentsCreated: 0,
        appointmentsUpdated: 0,
        appointmentsDeleted: 0,
        eventsCreated: 0,
        eventsUpdated: 0,
        eventsDeleted: 0,
        conflictsResolved: 0,
        skipped: 0,
      },
      errors: [],
      startedAt: new Date(),
      completedAt: new Date(),
    };
  }

  /**
   * GET /api/tenants/:tenantId/calendar/sync/status
   * Gets the sync status
   */
  @Get('sync/status')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @ApiOperation({ summary: 'Get calendar sync status' })
  @ApiParam({ name: 'tenantId', description: 'Tenant ID' })
  @ApiResponse({ status: 200, description: 'Sync status retrieved' })
  async getSyncStatus(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<CalendarConnectionStatus> {
    const userId = req.user?.id;
    if (!userId) {
      throw new UnauthorizedException('User not authenticated');
    }

    return this.calendarSyncService.getConnectionStatus(userId, tenantId);
  }
}

/**
 * Separate controller for the webhook endpoint that receives notifications from Google
 * This needs to be outside the tenant path and not require authentication
 */
@Controller('calendar-sync')
export class CalendarSyncWebhookController {
  private readonly logger = new Logger(CalendarSyncWebhookController.name);

  constructor(private readonly calendarSyncService: CalendarSyncService) {}

  /**
   * Receives push notifications from Google Calendar
   * Google sends notifications via POST with headers containing the notification info
   */
  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  async handleWebhook(
    @Headers('x-goog-channel-id') channelId: string,
    @Headers('x-goog-resource-id') resourceId: string,
    @Headers('x-goog-resource-state') resourceState: string,
    @Headers('x-goog-message-number') messageNumber: string,
  ): Promise<{ received: boolean }> {
    this.logger.log(
      `Webhook notification received: channel=${channelId}, state=${resourceState}, message=${messageNumber}`,
    );

    if (!channelId || !resourceId) {
      this.logger.warn('Missing channel ID or resource ID in webhook');
      return { received: false };
    }

    try {
      await this.calendarSyncService.handleWebhookNotification(
        channelId,
        resourceId,
        resourceState,
      );
      return { received: true };
    } catch (error) {
      this.logger.error(`Error handling webhook: ${error}`);
      // Return success to prevent Google from retrying
      return { received: true };
    }
  }

  /**
   * OAuth callback endpoint (alternative path without tenant)
   */
  @Get('oauth/google/callback')
  async handleOAuthCallbackAlternate(
    @Query('code') code: string,
    @Query('state') state: string,
    @Query('error') error: string,
    @Query('error_description') errorDescription: string,
    @Res() res: Response,
  ): Promise<void> {
    this.logger.log('Handling OAuth callback (alternate path)');

    if (error) {
      this.logger.error(`OAuth error: ${error} - ${errorDescription}`);
      res.redirect(`/calendar/error?error=${encodeURIComponent(error)}`);
      return;
    }

    try {
      const result = await this.calendarSyncService.handleOAuthCallback(code, state);
      res.redirect(`/calendar/success?email=${encodeURIComponent(result.email || '')}`);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      this.logger.error(`OAuth callback failed: ${errorMessage}`);
      res.redirect(`/calendar/error?error=${encodeURIComponent(errorMessage)}`);
    }
  }
}
