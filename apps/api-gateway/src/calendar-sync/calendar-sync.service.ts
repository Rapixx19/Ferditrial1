import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { PrismaService } from '../database/prisma.service.js';
import { GoogleCalendarAdapter, GoogleTokens } from './adapters/google-calendar.adapter.js';
import {
  MicrosoftCalendarAdapter,
  MicrosoftTokens,
} from './adapters/microsoft-calendar.adapter.js';
import { SyncStatus } from './dto/calendar-sync.dto.js';
import type {
  OAuthUrlResponse,
  OAuthTokenResponse,
  CalendarConnectionStatus,
  DisconnectResponse,
} from './dto/calendar-sync.dto.js';
import { encryptString, decryptString } from '../common/utils/encryption.util.js';

/** Summary of a calendar integration for listing */
export interface CalendarIntegrationSummary {
  id: string;
  userId: string;
  provider: string;
  calendarId: string | null;
  calendarName: string | null;
  syncEnabled: boolean;
  syncDirection: string;
  lastSyncAt: Date | null;
  lastSyncStatus: string | null;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class CalendarSyncService {
  private readonly logger = new Logger(CalendarSyncService.name);
  private readonly encryptionKey: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly googleAdapter: GoogleCalendarAdapter,
    private readonly microsoftAdapter: MicrosoftCalendarAdapter,
    private readonly configService: ConfigService,
  ) {
    // SECURITY: Encryption key must be set via environment variable
    const envKey =
      this.configService.get<string>('CALENDAR_ENCRYPTION_KEY') ||
      this.configService.get<string>('CRM_ENCRYPTION_KEY');

    if (!envKey) {
      const nodeEnv = this.configService.get<string>('NODE_ENV');
      if (nodeEnv === 'production') {
        throw new Error('CALENDAR_ENCRYPTION_KEY or CRM_ENCRYPTION_KEY is required in production');
      }
      const randomKey = crypto.randomBytes(32).toString('hex');
      this.logger.warn(
        'Encryption key not set - using random per-session key. Calendar tokens will NOT persist across restarts.',
      );
      this.encryptionKey = randomKey;
    } else {
      if (envKey.length < 32) {
        throw new Error('Encryption key must be at least 32 characters');
      }
      this.encryptionKey = envKey;
    }
  }

  // ============================================================================
  // OAUTH FLOW
  // ============================================================================

  /**
   * Initiates OAuth flow for calendar integration
   */
  async initiateOAuth(
    tenantId: string,
    userId: string,
    provider: string,
  ): Promise<OAuthUrlResponse> {
    // Generate a state token to prevent CSRF
    const state = this.generateStateToken(tenantId, userId, provider);

    const redirectUri = this.configService.get<string>('GOOGLE_REDIRECT_URI');
    const url = this.googleAdapter.generateAuthUrl(state, redirectUri);

    this.logger.log(`Generated OAuth URL for user ${userId}, tenant ${tenantId}`);

    return { url, state };
  }

  /**
   * Handles OAuth callback and stores tokens
   */
  async handleOAuthCallback(code: string, state: string): Promise<OAuthTokenResponse> {
    // Decode and validate state
    const { tenantId, userId, provider } = this.decodeStateToken(state);

    if (!tenantId || !userId) {
      throw new BadRequestException('Invalid state parameter');
    }

    // Exchange code for tokens
    const tokens = await this.googleAdapter.exchangeCodeForTokens(code);

    // Get user info
    const userInfo = await this.googleAdapter.getUserInfo(tokens.accessToken);

    // Store or update the calendar integration
    await this.upsertCalendarIntegration(tenantId, userId, provider || 'google', tokens);

    this.logger.log(`OAuth completed for user ${userId}, email: ${userInfo.email}`);

    return {
      success: true,
      message: 'Google Calendar connected successfully',
      userId,
      email: userInfo.email,
    };
  }

  /**
   * Refreshes tokens if expired
   */
  async refreshTokensIfNeeded(integration: {
    id: string;
    userId: string;
    accessToken: string;
    refreshToken: string | null;
    tokenExpiresAt: Date | null;
  }): Promise<string> {
    // Check if token is about to expire (within 5 minutes)
    if (
      integration.tokenExpiresAt &&
      integration.tokenExpiresAt > new Date(Date.now() + 5 * 60 * 1000)
    ) {
      return this.decryptToken(integration.accessToken);
    }

    this.logger.log(`Refreshing tokens for user ${integration.userId}`);

    if (!integration.refreshToken) {
      throw new BadRequestException('No refresh token available for this integration');
    }
    const refreshToken = this.decryptToken(integration.refreshToken);
    const newTokens = await this.googleAdapter.refreshAccessToken(refreshToken);

    // Update stored tokens
    await this.updateTokens(integration.id, newTokens);

    return newTokens.accessToken;
  }

  // ============================================================================
  // SYNC OPERATIONS - Required methods from user spec
  // ============================================================================

  /**
   * Syncs appointments to Google Calendar
   */
  async syncAppointmentsToCalendar(tenantId: string): Promise<void> {
    this.logger.log(`Syncing appointments to calendar for tenant ${tenantId}`);

    // Get all integrations for this tenant
    const integrations = await this.prisma.calendarIntegration.findMany({
      where: {
        tenantId,
        syncEnabled: true,
        provider: 'google',
      },
    });

    for (const integration of integrations) {
      if (!integration.calendarId) {
        this.logger.warn(`No calendar selected for integration ${integration.id}`);
        continue;
      }

      try {
        const accessToken = await this.refreshTokensIfNeeded(integration);

        // Get appointments for this tenant
        const appointments = await this.prisma.appointment.findMany({
          where: {
            tenantId,
            startTime: { gte: new Date() },
            deletedAt: null,
          },
          include: {
            customer: true,
            service: true,
            staff: true,
            location: true,
          },
        });

        for (const appointment of appointments) {
          try {
            const eventSummary = this.buildEventSummary(appointment);
            const eventDescription = this.buildEventDescription(appointment);

            await this.googleAdapter.createEvent(
              accessToken,
              integration.calendarId,
              {
                summary: eventSummary,
                description: eventDescription,
                startTime: appointment.startTime.toISOString(),
                endTime: appointment.endTime.toISOString(),
                location: appointment.location?.address || undefined,
                attendeeEmails: appointment.customer?.email
                  ? [appointment.customer.email]
                  : undefined,
              },
              { appointmentId: appointment.id, tenantId },
            );
          } catch (error) {
            this.logger.error(`Failed to sync appointment ${appointment.id}: ${error}`);
          }
        }

        // Update last sync timestamp
        await this.prisma.calendarIntegration.update({
          where: { id: integration.id },
          data: {
            lastSyncAt: new Date(),
            lastSyncStatus: 'completed',
          },
        });
      } catch (error) {
        this.logger.error(`Failed to sync for integration ${integration.id}: ${error}`);

        await this.prisma.calendarIntegration.update({
          where: { id: integration.id },
          data: {
            lastSyncAt: new Date(),
            lastSyncStatus: 'failed',
          },
        });
      }
    }
  }

  /**
   * Syncs calendar events to appointments
   */
  async syncCalendarToAppointments(tenantId: string): Promise<void> {
    this.logger.log(`Syncing calendar to appointments for tenant ${tenantId}`);

    // Get all integrations for this tenant
    const integrations = await this.prisma.calendarIntegration.findMany({
      where: {
        tenantId,
        syncEnabled: true,
        provider: 'google',
      },
    });

    for (const integration of integrations) {
      if (!integration.calendarId) {
        this.logger.warn(`No calendar selected for integration ${integration.id}`);
        continue;
      }

      try {
        const accessToken = await this.refreshTokensIfNeeded(integration);

        // List events from Google Calendar
        const { events } = await this.googleAdapter.listEvents(
          accessToken,
          integration.calendarId,
          new Date(),
          new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days ahead
        );

        for (const event of events) {
          try {
            // Check if this event already exists as an appointment
            const existingAppointment = await this.prisma.appointment.findFirst({
              where: {
                tenantId,
                metadata: {
                  path: ['googleCalendarEventId'],
                  equals: event.id,
                },
              },
            });

            if (!existingAppointment) {
              // Create new appointment from calendar event
              await this.prisma.appointment.create({
                data: {
                  tenantId,
                  startTime: event.startTime,
                  endTime: event.endTime,
                  notes: `[From Google Calendar] ${event.description || ''}`,
                  status: 'scheduled',
                  metadata: {
                    googleCalendarEventId: event.id,
                    googleCalendarId: integration.calendarId,
                    importedAt: new Date().toISOString(),
                  },
                },
              });
            }
          } catch (error) {
            this.logger.error(`Failed to import event ${event.id}: ${error}`);
          }
        }

        // Update last sync timestamp
        await this.prisma.calendarIntegration.update({
          where: { id: integration.id },
          data: {
            lastSyncAt: new Date(),
            lastSyncStatus: 'completed',
          },
        });
      } catch (error) {
        this.logger.error(`Failed to sync for integration ${integration.id}: ${error}`);

        await this.prisma.calendarIntegration.update({
          where: { id: integration.id },
          data: {
            lastSyncAt: new Date(),
            lastSyncStatus: 'failed',
          },
        });
      }
    }
  }

  /**
   * Disconnects a calendar integration
   */
  async disconnectCalendar(tenantId: string, userId: string): Promise<DisconnectResponse> {
    const integration = await this.prisma.calendarIntegration.findFirst({
      where: {
        tenantId,
        userId,
        provider: 'google',
      },
    });

    if (!integration) {
      throw new NotFoundException('No Google Calendar connection found');
    }

    try {
      // Revoke tokens
      const accessToken = this.decryptToken(integration.accessToken);
      await this.googleAdapter.revokeTokens(accessToken);
    } catch (error) {
      this.logger.warn(`Error revoking tokens during disconnect: ${error}`);
    }

    // Delete the integration
    await this.prisma.calendarIntegration.delete({
      where: { id: integration.id },
    });

    this.logger.log(`Disconnected Google Calendar for user ${userId}`);

    return {
      success: true,
      message: 'Google Calendar disconnected successfully',
    };
  }

  // ============================================================================
  // MICROSOFT OUTLOOK OAUTH FLOW
  // ============================================================================

  /**
   * Initiates OAuth flow for Microsoft Outlook calendar integration
   */
  async initiateOAuthMicrosoft(tenantId: string, userId: string): Promise<OAuthUrlResponse> {
    // Generate a state token to prevent CSRF (includes provider info)
    const state = this.generateStateToken(tenantId, userId, 'microsoft');

    const redirectUri = this.configService.get<string>('MICROSOFT_REDIRECT_URI');
    const url = this.microsoftAdapter.generateAuthUrl(state, redirectUri);

    this.logger.log(`Generated Microsoft OAuth URL for user ${userId}, tenant ${tenantId}`);

    return { url, state };
  }

  /**
   * Handles Microsoft OAuth callback and stores tokens
   */
  async handleMicrosoftOAuthCallback(code: string, state: string): Promise<OAuthTokenResponse> {
    // Decode and validate state
    const { tenantId, userId, provider } = this.decodeStateToken(state);

    if (!tenantId || !userId) {
      throw new BadRequestException('Invalid state parameter');
    }

    if (provider !== 'microsoft') {
      throw new BadRequestException('Invalid provider in state parameter');
    }

    // Exchange code for tokens
    const tokens = await this.microsoftAdapter.exchangeCodeForTokens(code);

    // Get user info
    const userInfo = await this.microsoftAdapter.getUserInfo(tokens.accessToken);

    // Store or update the calendar integration
    await this.upsertMicrosoftCalendarIntegration(tenantId, userId, tokens);

    this.logger.log(`Microsoft OAuth completed for user ${userId}, email: ${userInfo.email}`);

    return {
      success: true,
      message: 'Microsoft Outlook Calendar connected successfully',
      userId,
      email: userInfo.email,
    };
  }

  /**
   * Syncs appointments to Microsoft Outlook calendars
   */
  async syncAppointmentsToMicrosoftCalendar(tenantId: string): Promise<void> {
    this.logger.log(`Syncing appointments to Microsoft Calendar for tenant ${tenantId}`);

    // Get all Microsoft integrations for this tenant
    const integrations = await this.prisma.calendarIntegration.findMany({
      where: {
        tenantId,
        syncEnabled: true,
        provider: 'microsoft',
      },
    });

    for (const integration of integrations) {
      if (!integration.calendarId) {
        this.logger.warn(`No calendar selected for integration ${integration.id}`);
        continue;
      }

      try {
        const accessToken = await this.refreshMicrosoftTokensIfNeeded(integration);

        // Get appointments for this tenant
        const appointments = await this.prisma.appointment.findMany({
          where: {
            tenantId,
            startTime: { gte: new Date() },
            deletedAt: null,
          },
          include: {
            customer: true,
            service: true,
            staff: true,
            location: true,
          },
        });

        for (const appointment of appointments) {
          try {
            const eventSummary = this.buildEventSummary(appointment);
            const eventDescription = this.buildEventDescription(appointment);

            await this.microsoftAdapter.createEvent(
              accessToken,
              integration.calendarId,
              {
                summary: eventSummary,
                description: eventDescription,
                startTime: appointment.startTime.toISOString(),
                endTime: appointment.endTime.toISOString(),
                location: appointment.location?.address || undefined,
                attendeeEmails: appointment.customer?.email
                  ? [appointment.customer.email]
                  : undefined,
              },
              { appointmentId: appointment.id, tenantId },
            );
          } catch (error) {
            this.logger.error(
              `Failed to sync appointment ${appointment.id} to Microsoft: ${error}`,
            );
          }
        }

        // Update last sync timestamp
        await this.prisma.calendarIntegration.update({
          where: { id: integration.id },
          data: {
            lastSyncAt: new Date(),
            lastSyncStatus: 'completed',
          },
        });
      } catch (error) {
        this.logger.error(`Failed to sync for Microsoft integration ${integration.id}: ${error}`);

        await this.prisma.calendarIntegration.update({
          where: { id: integration.id },
          data: {
            lastSyncAt: new Date(),
            lastSyncStatus: 'failed',
          },
        });
      }
    }
  }

  /**
   * Disconnects a Microsoft Outlook calendar integration
   */
  async disconnectMicrosoftCalendar(tenantId: string, userId: string): Promise<DisconnectResponse> {
    const integration = await this.prisma.calendarIntegration.findFirst({
      where: {
        tenantId,
        userId,
        provider: 'microsoft',
      },
    });

    if (!integration) {
      throw new NotFoundException('No Microsoft Outlook Calendar connection found');
    }

    try {
      // Revoke tokens (Microsoft doesn't support true revocation, but this clears local state)
      const accessToken = this.decryptToken(integration.accessToken);
      await this.microsoftAdapter.revokeTokens(accessToken);
    } catch (error) {
      this.logger.warn(`Error revoking Microsoft tokens during disconnect: ${error}`);
    }

    // Delete the integration
    await this.prisma.calendarIntegration.delete({
      where: { id: integration.id },
    });

    this.logger.log(`Disconnected Microsoft Outlook Calendar for user ${userId}`);

    return {
      success: true,
      message: 'Microsoft Outlook Calendar disconnected successfully',
    };
  }

  /**
   * Refreshes Microsoft tokens if expired
   */
  async refreshMicrosoftTokensIfNeeded(integration: {
    id: string;
    userId: string;
    accessToken: string;
    refreshToken: string | null;
    tokenExpiresAt: Date | null;
  }): Promise<string> {
    // Check if token is about to expire (within 5 minutes)
    if (
      integration.tokenExpiresAt &&
      integration.tokenExpiresAt > new Date(Date.now() + 5 * 60 * 1000)
    ) {
      return this.decryptToken(integration.accessToken);
    }

    this.logger.log(`Refreshing Microsoft tokens for user ${integration.userId}`);

    if (!integration.refreshToken) {
      throw new BadRequestException('No refresh token available for this Microsoft integration');
    }
    const refreshToken = this.decryptToken(integration.refreshToken);
    const newTokens = await this.microsoftAdapter.refreshAccessToken(refreshToken);

    // Update stored tokens
    await this.updateMicrosoftTokens(integration.id, newTokens);

    return newTokens.accessToken;
  }

  /**
   * Gets all calendar integrations for a tenant
   */
  async getIntegrations(tenantId: string): Promise<CalendarIntegrationSummary[]> {
    const integrations = await this.prisma.calendarIntegration.findMany({
      where: { tenantId },
      select: {
        id: true,
        userId: true,
        provider: true,
        calendarId: true,
        calendarName: true,
        syncEnabled: true,
        syncDirection: true,
        lastSyncAt: true,
        lastSyncStatus: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return integrations;
  }

  // ============================================================================
  // STATUS & CONNECTION
  // ============================================================================

  /**
   * Gets the connection status for a user
   */
  async getConnectionStatus(userId: string, tenantId: string): Promise<CalendarConnectionStatus> {
    const integration = await this.prisma.calendarIntegration.findFirst({
      where: {
        tenantId,
        userId,
        provider: 'google',
      },
    });

    if (!integration) {
      return {
        connected: false,
        email: null,
        calendarId: null,
        calendarName: null,
        syncEnabled: false,
        lastSyncAt: null,
        lastSyncStatus: SyncStatus.IDLE,
        webhookActive: false,
        webhookExpiration: null,
      };
    }

    return {
      connected: true,
      email: null, // Email not stored in new model
      calendarId: integration.calendarId,
      calendarName: integration.calendarName,
      syncEnabled: integration.syncEnabled,
      lastSyncAt: integration.lastSyncAt,
      lastSyncStatus: (integration.lastSyncStatus as SyncStatus) || SyncStatus.IDLE,
      webhookActive: false,
      webhookExpiration: null,
    };
  }

  // ============================================================================
  // WEBHOOK HANDLING
  // ============================================================================

  /**
   * Handles incoming webhook notifications from Google
   */
  async handleWebhookNotification(
    channelId: string,
    resourceId: string,
    resourceState: string,
  ): Promise<void> {
    this.logger.log(`Received webhook notification: channel=${channelId}, state=${resourceState}`);

    // Handle different resource states
    if (resourceState === 'sync') {
      // Initial sync notification - just acknowledge
      this.logger.log(`Webhook sync notification for channel ${channelId}`);
      return;
    }

    if (resourceState === 'exists' || resourceState === 'update') {
      // Calendar has changes - could trigger sync here
      this.logger.log(`Calendar changes detected for channel ${channelId}`);
    }
  }

  // ============================================================================
  // PRIVATE HELPERS
  // ============================================================================

  private async upsertCalendarIntegration(
    tenantId: string,
    userId: string,
    provider: string,
    tokens: GoogleTokens,
  ): Promise<void> {
    const encryptedAccessToken = this.encryptToken(tokens.accessToken);
    const encryptedRefreshToken = this.encryptToken(tokens.refreshToken);
    const tokenExpiresAt = new Date(tokens.expiryDate);

    await this.prisma.calendarIntegration.upsert({
      where: {
        tenantId_userId_provider: {
          tenantId,
          userId,
          provider,
        },
      },
      update: {
        accessToken: encryptedAccessToken,
        refreshToken: encryptedRefreshToken,
        tokenExpiresAt,
        scope: tokens.scope,
      },
      create: {
        tenantId,
        userId,
        provider,
        accessToken: encryptedAccessToken,
        refreshToken: encryptedRefreshToken,
        tokenExpiresAt,
        scope: tokens.scope,
        syncEnabled: true,
        syncDirection: 'both',
      },
    });
  }

  private async updateTokens(integrationId: string, tokens: GoogleTokens): Promise<void> {
    const encryptedAccessToken = this.encryptToken(tokens.accessToken);
    const encryptedRefreshToken = this.encryptToken(tokens.refreshToken);
    const tokenExpiresAt = new Date(tokens.expiryDate);

    await this.prisma.calendarIntegration.update({
      where: { id: integrationId },
      data: {
        accessToken: encryptedAccessToken,
        refreshToken: encryptedRefreshToken,
        tokenExpiresAt,
      },
    });
  }

  private async upsertMicrosoftCalendarIntegration(
    tenantId: string,
    userId: string,
    tokens: MicrosoftTokens,
  ): Promise<void> {
    const encryptedAccessToken = this.encryptToken(tokens.accessToken);
    const encryptedRefreshToken = this.encryptToken(tokens.refreshToken);
    const tokenExpiresAt = new Date(tokens.expiryDate);

    await this.prisma.calendarIntegration.upsert({
      where: {
        tenantId_userId_provider: {
          tenantId,
          userId,
          provider: 'microsoft',
        },
      },
      update: {
        accessToken: encryptedAccessToken,
        refreshToken: encryptedRefreshToken,
        tokenExpiresAt,
        scope: tokens.scope,
      },
      create: {
        tenantId,
        userId,
        provider: 'microsoft',
        accessToken: encryptedAccessToken,
        refreshToken: encryptedRefreshToken,
        tokenExpiresAt,
        scope: tokens.scope,
        syncEnabled: true,
        syncDirection: 'both',
      },
    });
  }

  private async updateMicrosoftTokens(
    integrationId: string,
    tokens: MicrosoftTokens,
  ): Promise<void> {
    const encryptedAccessToken = this.encryptToken(tokens.accessToken);
    const encryptedRefreshToken = this.encryptToken(tokens.refreshToken);
    const tokenExpiresAt = new Date(tokens.expiryDate);

    await this.prisma.calendarIntegration.update({
      where: { id: integrationId },
      data: {
        accessToken: encryptedAccessToken,
        refreshToken: encryptedRefreshToken,
        tokenExpiresAt,
      },
    });
  }

  private generateStateToken(tenantId: string, userId: string, provider: string): string {
    const payload = JSON.stringify({ tenantId, userId, provider, timestamp: Date.now() });
    return Buffer.from(payload).toString('base64url');
  }

  private decodeStateToken(state: string): { tenantId: string; userId: string; provider: string } {
    try {
      const payload = JSON.parse(Buffer.from(state, 'base64url').toString());
      return { tenantId: payload.tenantId, userId: payload.userId, provider: payload.provider };
    } catch {
      return { tenantId: '', userId: '', provider: '' };
    }
  }

  private encryptToken(token: string): string {
    // Use the shared encryption utility with random salt per encryption
    return encryptString(token, this.encryptionKey);
  }

  private decryptToken(encryptedToken: string): string {
    // Shared utility handles both new format (salt:iv:ciphertext) and legacy format (iv:ciphertext)
    return decryptString(encryptedToken, this.encryptionKey);
  }

  private buildEventSummary(appointment: {
    service?: { name?: string | null } | null;
    customer?: { name?: string | null } | null;
  }): string {
    const parts: string[] = [];

    if (appointment.service?.name) {
      parts.push(appointment.service.name);
    } else {
      parts.push('Appointment');
    }

    if (appointment.customer?.name) {
      parts.push(`- ${appointment.customer.name}`);
    }

    return parts.join(' ');
  }

  private buildEventDescription(appointment: {
    id: string;
    status: string;
    customer?: { name?: string | null; phone?: string | null; email?: string | null } | null;
    service?: { name?: string | null; durationMinutes?: number | null } | null;
    staff?: { name?: string | null } | null;
    notes?: string | null;
  }): string {
    const lines: string[] = [];

    if (appointment.customer) {
      lines.push(`Customer: ${appointment.customer.name || 'Unknown'}`);
      if (appointment.customer.phone) lines.push(`Phone: ${appointment.customer.phone}`);
      if (appointment.customer.email) lines.push(`Email: ${appointment.customer.email}`);
    }

    if (appointment.service) {
      lines.push(`Service: ${appointment.service.name}`);
      if (appointment.service.durationMinutes) {
        lines.push(`Duration: ${appointment.service.durationMinutes} minutes`);
      }
    }

    if (appointment.staff) {
      lines.push(`Staff: ${appointment.staff.name}`);
    }

    if (appointment.notes) {
      lines.push('');
      lines.push(`Notes: ${appointment.notes}`);
    }

    lines.push('');
    lines.push(`Status: ${appointment.status}`);
    lines.push(`Appointment ID: ${appointment.id}`);

    return lines.join('\n');
  }
}
