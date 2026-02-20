import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { google, calendar_v3 } from 'googleapis';
import { OAuth2Client } from 'google-auth-library';
import {
  CalendarDto,
  GoogleEventResponse,
  CreateGoogleEventDto,
  UpdateGoogleEventDto,
  EventAttendee,
} from '../dto/calendar-sync.dto.js';

export interface GoogleTokens {
  accessToken: string;
  refreshToken: string;
  expiryDate: number;
  tokenType: string;
  scope: string;
}

export interface GoogleUserInfo {
  email: string;
  name?: string;
  picture?: string;
}

@Injectable()
export class GoogleCalendarAdapter {
  private readonly logger = new Logger(GoogleCalendarAdapter.name);
  private readonly oauth2Client: OAuth2Client;
  private readonly isConfigured: boolean = false;
  private readonly scopes = [
    'https://www.googleapis.com/auth/calendar',
    'https://www.googleapis.com/auth/calendar.events',
    'https://www.googleapis.com/auth/userinfo.email',
    'https://www.googleapis.com/auth/userinfo.profile',
  ];

  constructor(private readonly configService: ConfigService) {
    const clientId = this.configService.get<string>('GOOGLE_CLIENT_ID');
    const clientSecret = this.configService.get<string>('GOOGLE_CLIENT_SECRET');
    const redirectUri = this.configService.get<string>('GOOGLE_REDIRECT_URI');

    if (clientId && clientSecret) {
      this.isConfigured = true;
    } else {
      this.logger.warn('Google OAuth credentials not configured');
    }

    this.oauth2Client = new google.auth.OAuth2(clientId, clientSecret, redirectUri);
  }

  /**
   * Check if the adapter is properly configured
   */
  isEnabled(): boolean {
    return this.isConfigured;
  }

  // ============================================================================
  // OAUTH METHODS
  // ============================================================================

  /**
   * Generates an OAuth URL for Google Calendar authorization
   */
  generateAuthUrl(state?: string, redirectUri?: string): string {
    const options: {
      access_type: 'offline';
      scope: string[];
      prompt: 'consent';
      state?: string;
      redirect_uri?: string;
    } = {
      access_type: 'offline',
      scope: this.scopes,
      prompt: 'consent',
    };

    if (state) {
      options.state = state;
    }

    if (redirectUri) {
      options.redirect_uri = redirectUri;
    }

    return this.oauth2Client.generateAuthUrl(options);
  }

  /**
   * Exchanges an authorization code for tokens
   */
  async exchangeCodeForTokens(code: string): Promise<GoogleTokens> {
    try {
      const { tokens } = await this.oauth2Client.getToken(code);

      return {
        accessToken: tokens.access_token || '',
        refreshToken: tokens.refresh_token || '',
        expiryDate: tokens.expiry_date || Date.now() + 3600000,
        tokenType: tokens.token_type || 'Bearer',
        scope: tokens.scope || this.scopes.join(' '),
      };
    } catch (error) {
      this.logger.error(`Failed to exchange code for tokens: ${error}`);
      throw error;
    }
  }

  /**
   * Refreshes an expired access token
   */
  async refreshAccessToken(refreshToken: string): Promise<GoogleTokens> {
    try {
      this.oauth2Client.setCredentials({ refresh_token: refreshToken });
      const { credentials } = await this.oauth2Client.refreshAccessToken();

      return {
        accessToken: credentials.access_token || '',
        refreshToken: credentials.refresh_token || refreshToken,
        expiryDate: credentials.expiry_date || Date.now() + 3600000,
        tokenType: credentials.token_type || 'Bearer',
        scope: credentials.scope || this.scopes.join(' '),
      };
    } catch (error) {
      this.logger.error(`Failed to refresh access token: ${error}`);
      throw error;
    }
  }

  /**
   * Gets user info from Google
   */
  async getUserInfo(accessToken: string): Promise<GoogleUserInfo> {
    try {
      this.oauth2Client.setCredentials({ access_token: accessToken });
      const oauth2 = google.oauth2({ version: 'v2', auth: this.oauth2Client });
      const { data } = await oauth2.userinfo.get();

      return {
        email: data.email || '',
        name: data.name || undefined,
        picture: data.picture || undefined,
      };
    } catch (error) {
      this.logger.error(`Failed to get user info: ${error}`);
      throw error;
    }
  }

  /**
   * Revokes access tokens (for disconnecting)
   */
  async revokeTokens(accessToken: string): Promise<void> {
    try {
      await this.oauth2Client.revokeToken(accessToken);
      this.logger.log('Successfully revoked Google OAuth tokens');
    } catch (error) {
      this.logger.error(`Failed to revoke tokens: ${error}`);
      throw error;
    }
  }

  // ============================================================================
  // CALENDAR METHODS
  // ============================================================================

  /**
   * Gets the Calendar API client with authenticated credentials
   */
  private getCalendarClient(accessToken: string): calendar_v3.Calendar {
    this.oauth2Client.setCredentials({ access_token: accessToken });
    return google.calendar({ version: 'v3', auth: this.oauth2Client });
  }

  /**
   * Lists all calendars for the user
   */
  async listCalendars(accessToken: string): Promise<CalendarDto[]> {
    try {
      const calendar = this.getCalendarClient(accessToken);
      const response = await calendar.calendarList.list();

      return (response.data.items || []).map((item) => ({
        id: item.id || '',
        summary: item.summary || '',
        description: item.description || undefined,
        timeZone: item.timeZone || undefined,
        backgroundColor: item.backgroundColor || undefined,
        primary: item.primary || false,
        accessRole: item.accessRole || undefined,
      }));
    } catch (error) {
      this.logger.error(`Failed to list calendars: ${error}`);
      throw error;
    }
  }

  /**
   * Gets a specific calendar by ID
   */
  async getCalendar(accessToken: string, calendarId: string): Promise<CalendarDto | null> {
    try {
      const calendar = this.getCalendarClient(accessToken);
      const response = await calendar.calendarList.get({ calendarId });

      if (!response.data) return null;

      return {
        id: response.data.id || '',
        summary: response.data.summary || '',
        description: response.data.description || undefined,
        timeZone: response.data.timeZone || undefined,
        backgroundColor: response.data.backgroundColor || undefined,
        primary: response.data.primary || false,
        accessRole: response.data.accessRole || undefined,
      };
    } catch (error) {
      this.logger.error(`Failed to get calendar: ${error}`);
      return null;
    }
  }

  // ============================================================================
  // EVENT METHODS
  // ============================================================================

  /**
   * Lists events from a calendar within a time range
   */
  async listEvents(
    accessToken: string,
    calendarId: string,
    timeMin?: Date,
    timeMax?: Date,
    maxResults = 250,
    pageToken?: string,
  ): Promise<{ events: GoogleEventResponse[]; nextPageToken?: string }> {
    try {
      const calendar = this.getCalendarClient(accessToken);

      const params: calendar_v3.Params$Resource$Events$List = {
        calendarId,
        maxResults,
        singleEvents: true,
        orderBy: 'startTime',
      };

      if (timeMin) params.timeMin = timeMin.toISOString();
      if (timeMax) params.timeMax = timeMax.toISOString();
      if (pageToken) params.pageToken = pageToken;

      const response = await calendar.events.list(params);

      const events = (response.data.items || []).map(this.mapEventToResponse);

      return {
        events,
        nextPageToken: response.data.nextPageToken || undefined,
      };
    } catch (error) {
      this.logger.error(`Failed to list events: ${error}`);
      throw error;
    }
  }

  /**
   * Gets a specific event by ID
   */
  async getEvent(
    accessToken: string,
    calendarId: string,
    eventId: string,
  ): Promise<GoogleEventResponse | null> {
    try {
      const calendar = this.getCalendarClient(accessToken);
      const response = await calendar.events.get({ calendarId, eventId });

      if (!response.data) return null;

      return this.mapEventToResponse(response.data);
    } catch (error) {
      this.logger.error(`Failed to get event: ${error}`);
      return null;
    }
  }

  /**
   * Creates a new event in a calendar
   */
  async createEvent(
    accessToken: string,
    calendarId: string,
    dto: CreateGoogleEventDto,
    metadata?: Record<string, string>,
  ): Promise<GoogleEventResponse> {
    try {
      const calendar = this.getCalendarClient(accessToken);

      const eventData: calendar_v3.Schema$Event = {
        summary: dto.summary,
        description: dto.description,
        location: dto.location,
        start: {
          dateTime: new Date(dto.startTime).toISOString(),
          timeZone: 'UTC',
        },
        end: {
          dateTime: new Date(dto.endTime).toISOString(),
          timeZone: 'UTC',
        },
        attendees: dto.attendeeEmails?.map((email) => ({ email })),
        reminders: dto.reminders,
        extendedProperties: metadata ? { private: metadata } : undefined,
      };

      const response = await calendar.events.insert({
        calendarId,
        requestBody: eventData,
        sendUpdates: 'none',
      });

      this.logger.log(`Created Google Calendar event: ${response.data.id}`);
      return this.mapEventToResponse(response.data);
    } catch (error) {
      this.logger.error(`Failed to create event: ${error}`);
      throw error;
    }
  }

  /**
   * Updates an existing event
   */
  async updateEvent(
    accessToken: string,
    calendarId: string,
    eventId: string,
    dto: UpdateGoogleEventDto,
    metadata?: Record<string, string>,
  ): Promise<GoogleEventResponse> {
    try {
      const calendar = this.getCalendarClient(accessToken);

      // First get the existing event
      const existing = await calendar.events.get({ calendarId, eventId });

      const eventData: calendar_v3.Schema$Event = {
        ...existing.data,
        summary: dto.summary ?? existing.data.summary,
        description: dto.description ?? existing.data.description,
        location: dto.location ?? existing.data.location,
      };

      if (dto.startTime) {
        eventData.start = {
          dateTime: new Date(dto.startTime).toISOString(),
          timeZone: 'UTC',
        };
      }

      if (dto.endTime) {
        eventData.end = {
          dateTime: new Date(dto.endTime).toISOString(),
          timeZone: 'UTC',
        };
      }

      if (dto.attendeeEmails) {
        eventData.attendees = dto.attendeeEmails.map((email) => ({ email }));
      }

      if (metadata) {
        eventData.extendedProperties = {
          ...eventData.extendedProperties,
          private: {
            ...eventData.extendedProperties?.private,
            ...metadata,
          },
        };
      }

      const response = await calendar.events.update({
        calendarId,
        eventId,
        requestBody: eventData,
        sendUpdates: 'none',
      });

      this.logger.log(`Updated Google Calendar event: ${eventId}`);
      return this.mapEventToResponse(response.data);
    } catch (error) {
      this.logger.error(`Failed to update event: ${error}`);
      throw error;
    }
  }

  /**
   * Deletes an event from a calendar
   */
  async deleteEvent(accessToken: string, calendarId: string, eventId: string): Promise<void> {
    try {
      const calendar = this.getCalendarClient(accessToken);

      await calendar.events.delete({
        calendarId,
        eventId,
        sendUpdates: 'none',
      });

      this.logger.log(`Deleted Google Calendar event: ${eventId}`);
    } catch (error) {
      this.logger.error(`Failed to delete event: ${error}`);
      throw error;
    }
  }

  // ============================================================================
  // WEBHOOK / PUSH NOTIFICATIONS
  // ============================================================================

  /**
   * Sets up push notifications for calendar changes
   */
  async setupWebhook(
    accessToken: string,
    calendarId: string,
    webhookUrl: string,
    channelId: string,
  ): Promise<{ channelId: string; resourceId: string; expiration: Date }> {
    try {
      const calendar = this.getCalendarClient(accessToken);

      // Webhook expires in 7 days (maximum allowed by Google)
      const expiration = Date.now() + 7 * 24 * 60 * 60 * 1000;

      const response = await calendar.events.watch({
        calendarId,
        requestBody: {
          id: channelId,
          type: 'web_hook',
          address: webhookUrl,
          expiration: expiration.toString(),
        },
      });

      this.logger.log(`Set up webhook for calendar ${calendarId} with channel ${channelId}`);

      return {
        channelId: response.data.id || channelId,
        resourceId: response.data.resourceId || '',
        expiration: new Date(parseInt(response.data.expiration || expiration.toString(), 10)),
      };
    } catch (error) {
      this.logger.error(`Failed to setup webhook: ${error}`);
      throw error;
    }
  }

  /**
   * Stops push notifications for a channel
   */
  async stopWebhook(accessToken: string, channelId: string, resourceId: string): Promise<void> {
    try {
      const calendar = this.getCalendarClient(accessToken);

      await calendar.channels.stop({
        requestBody: {
          id: channelId,
          resourceId,
        },
      });

      this.logger.log(`Stopped webhook channel: ${channelId}`);
    } catch (error) {
      this.logger.error(`Failed to stop webhook: ${error}`);
      throw error;
    }
  }

  // ============================================================================
  // SYNC HELPERS
  // ============================================================================

  /**
   * Gets incremental changes since last sync using sync tokens
   */
  async getChanges(
    accessToken: string,
    calendarId: string,
    syncToken?: string,
  ): Promise<{
    events: GoogleEventResponse[];
    deletedEventIds: string[];
    nextSyncToken: string;
  }> {
    try {
      const calendar = this.getCalendarClient(accessToken);

      const params: calendar_v3.Params$Resource$Events$List = {
        calendarId,
        showDeleted: true,
        singleEvents: true,
      };

      if (syncToken) {
        params.syncToken = syncToken;
      } else {
        // For initial sync, get events from the last 30 days
        params.timeMin = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
      }

      const events: GoogleEventResponse[] = [];
      const deletedEventIds: string[] = [];
      let pageToken: string | undefined;
      let nextSyncToken = '';

      do {
        if (pageToken) params.pageToken = pageToken;

        const response = await calendar.events.list(params);

        for (const item of response.data.items || []) {
          if (item.status === 'cancelled') {
            if (item.id) deletedEventIds.push(item.id);
          } else {
            events.push(this.mapEventToResponse(item));
          }
        }

        pageToken = response.data.nextPageToken || undefined;
        if (response.data.nextSyncToken) {
          nextSyncToken = response.data.nextSyncToken;
        }
      } while (pageToken);

      return { events, deletedEventIds, nextSyncToken };
    } catch (error) {
      // If sync token is invalid, do a full sync
      const errorObj = error as { code?: number } | null;
      if (errorObj?.code === 410) {
        this.logger.warn('Sync token expired, performing full sync');
        return this.getChanges(accessToken, calendarId);
      }
      this.logger.error(`Failed to get changes: ${error}`);
      throw error;
    }
  }

  // ============================================================================
  // PRIVATE HELPERS
  // ============================================================================

  private mapEventToResponse(event: calendar_v3.Schema$Event): GoogleEventResponse {
    const startTime = event.start?.dateTime
      ? new Date(event.start.dateTime)
      : event.start?.date
        ? new Date(event.start.date)
        : new Date();

    const endTime = event.end?.dateTime
      ? new Date(event.end.dateTime)
      : event.end?.date
        ? new Date(event.end.date)
        : new Date();

    const attendees: EventAttendee[] = (event.attendees || []).map((a) => ({
      email: a.email || '',
      displayName: a.displayName || undefined,
      responseStatus: a.responseStatus || undefined,
    }));

    return {
      id: event.id || '',
      calendarId: event.organizer?.email || '',
      summary: event.summary || '',
      description: event.description || null,
      startTime,
      endTime,
      location: event.location || null,
      status: event.status || 'confirmed',
      htmlLink: event.htmlLink || '',
      attendees,
      created: event.created ? new Date(event.created) : new Date(),
      updated: event.updated ? new Date(event.updated) : new Date(),
    };
  }
}
