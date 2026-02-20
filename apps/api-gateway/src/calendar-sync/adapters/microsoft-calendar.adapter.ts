import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ConfidentialClientApplication,
  Configuration,
  AuthorizationCodeRequest,
  AuthorizationUrlRequest,
  RefreshTokenRequest,
} from '@azure/msal-node';
import { Client, PageCollection } from '@microsoft/microsoft-graph-client';
import {
  CalendarDto,
  GoogleEventResponse,
  CreateGoogleEventDto,
  UpdateGoogleEventDto,
  EventAttendee,
} from '../dto/calendar-sync.dto.js';

// Using GoogleEventResponse as a common event response interface
// In a more complete implementation, you might want to create a common EventResponse type

export interface MicrosoftTokens {
  accessToken: string;
  refreshToken: string;
  expiryDate: number;
  tokenType: string;
  scope: string;
}

export interface MicrosoftUserInfo {
  email: string;
  name?: string;
  picture?: string;
}

interface MicrosoftCalendar {
  id?: string;
  name?: string;
  color?: string;
  isDefaultCalendar?: boolean;
  canEdit?: boolean;
  owner?: {
    name?: string;
    address?: string;
  };
}

interface MicrosoftEvent {
  id?: string;
  subject?: string;
  body?: {
    contentType?: string;
    content?: string;
  };
  start?: {
    dateTime?: string;
    timeZone?: string;
  };
  end?: {
    dateTime?: string;
    timeZone?: string;
  };
  location?: {
    displayName?: string;
  };
  attendees?: Array<{
    emailAddress?: {
      address?: string;
      name?: string;
    };
    status?: {
      response?: string;
    };
  }>;
  webLink?: string;
  createdDateTime?: string;
  lastModifiedDateTime?: string;
  isCancelled?: boolean;
  organizer?: {
    emailAddress?: {
      address?: string;
    };
  };
}

interface MicrosoftSubscription {
  id?: string;
  resource?: string;
  expirationDateTime?: string;
}

interface DeltaResponse {
  value?: MicrosoftEvent[];
  '@odata.deltaLink'?: string;
  '@odata.nextLink'?: string;
}

@Injectable()
export class MicrosoftCalendarAdapter {
  private readonly logger = new Logger(MicrosoftCalendarAdapter.name);
  private readonly msalClient: ConfidentialClientApplication | null = null;
  private readonly scopes = ['Calendars.ReadWrite', 'User.Read', 'offline_access'];
  private readonly redirectUri: string;
  private readonly isConfigured: boolean = false;

  constructor(private readonly configService: ConfigService) {
    const clientId = this.configService.get<string>('MICROSOFT_CLIENT_ID');
    const clientSecret = this.configService.get<string>('MICROSOFT_CLIENT_SECRET');
    this.redirectUri = this.configService.get<string>('MICROSOFT_REDIRECT_URI') || '';

    if (!clientId || !clientSecret) {
      this.logger.warn('Microsoft OAuth credentials not configured');
      this.isConfigured = false;
      return;
    }

    this.isConfigured = true;

    const msalConfig: Configuration = {
      auth: {
        clientId,
        clientSecret,
        authority: 'https://login.microsoftonline.com/common',
      },
    };

    this.msalClient = new ConfidentialClientApplication(msalConfig);
  }

  /**
   * Check if the adapter is properly configured
   */
  isEnabled(): boolean {
    return this.isConfigured && this.msalClient !== null;
  }

  // ============================================================================
  // OAUTH METHODS
  // ============================================================================

  /**
   * Generates an OAuth URL for Microsoft Calendar authorization
   */
  generateAuthUrl(state?: string, redirectUri?: string): string {
    const authCodeUrlParameters: AuthorizationUrlRequest = {
      scopes: this.scopes,
      redirectUri: redirectUri || this.redirectUri,
      prompt: 'consent',
    };

    if (state) {
      authCodeUrlParameters.state = state;
    }

    // Build the authorization URL synchronously
    // MSAL's getAuthCodeUrl is async, so we construct manually for sync compatibility
    const clientId = this.configService.get<string>('MICROSOFT_CLIENT_ID');
    const params = new URLSearchParams({
      client_id: clientId || '',
      response_type: 'code',
      redirect_uri: redirectUri || this.redirectUri,
      scope: this.scopes.join(' '),
      response_mode: 'query',
      prompt: 'consent',
    });

    if (state) {
      params.set('state', state);
    }

    return `https://login.microsoftonline.com/common/oauth2/v2.0/authorize?${params.toString()}`;
  }

  /**
   * Exchanges an authorization code for tokens
   */
  async exchangeCodeForTokens(code: string): Promise<MicrosoftTokens> {
    if (!this.msalClient) {
      throw new Error('Microsoft OAuth not configured');
    }

    try {
      const tokenRequest: AuthorizationCodeRequest = {
        code,
        scopes: this.scopes,
        redirectUri: this.redirectUri,
      };

      const response = await this.msalClient.acquireTokenByCode(tokenRequest);

      // Calculate expiry time
      const expiresOn = response.expiresOn ? response.expiresOn.getTime() : Date.now() + 3600000;

      return {
        accessToken: response.accessToken || '',
        refreshToken: '', // MSAL handles refresh tokens internally, but we can extract from cache if needed
        expiryDate: expiresOn,
        tokenType: 'Bearer',
        scope: this.scopes.join(' '),
      };
    } catch (error) {
      this.logger.error(`Failed to exchange code for tokens: ${error}`);
      throw error;
    }
  }

  /**
   * Refreshes an expired access token
   */
  async refreshAccessToken(refreshToken: string): Promise<MicrosoftTokens> {
    if (!this.msalClient) {
      throw new Error('Microsoft OAuth not configured');
    }

    try {
      const refreshTokenRequest: RefreshTokenRequest = {
        refreshToken,
        scopes: this.scopes,
      };

      const response = await this.msalClient.acquireTokenByRefreshToken(refreshTokenRequest);

      const expiresOn = response?.expiresOn ? response.expiresOn.getTime() : Date.now() + 3600000;

      return {
        accessToken: response?.accessToken || '',
        refreshToken: refreshToken, // Keep the same refresh token
        expiryDate: expiresOn,
        tokenType: 'Bearer',
        scope: this.scopes.join(' '),
      };
    } catch (error) {
      this.logger.error(`Failed to refresh access token: ${error}`);
      throw error;
    }
  }

  /**
   * Gets user info from Microsoft Graph
   */
  async getUserInfo(accessToken: string): Promise<MicrosoftUserInfo> {
    try {
      const client = this.getGraphClient(accessToken);
      const user = await client.api('/me').select('mail,displayName,userPrincipalName').get();

      return {
        email: user.mail || user.userPrincipalName || '',
        name: user.displayName || undefined,
        picture: undefined, // Microsoft Graph requires a separate call for photo
      };
    } catch (error) {
      this.logger.error(`Failed to get user info: ${error}`);
      throw error;
    }
  }

  /**
   * Revokes access tokens (Microsoft doesn't support true token revocation via API)
   * Instead, we just log the disconnection - the user should revoke from their Microsoft account
   */
  async revokeTokens(_accessToken: string): Promise<void> {
    try {
      // Microsoft doesn't provide a direct token revocation endpoint
      // The best practice is to clear local token storage and advise user to revoke from Microsoft account
      this.logger.log(
        'Microsoft OAuth tokens cleared locally. User should revoke access from Microsoft account if needed.',
      );
    } catch (error) {
      this.logger.error(`Failed to revoke tokens: ${error}`);
      throw error;
    }
  }

  // ============================================================================
  // CALENDAR METHODS
  // ============================================================================

  /**
   * Gets the Microsoft Graph client with authenticated credentials
   */
  private getGraphClient(accessToken: string): Client {
    return Client.init({
      authProvider: (done: (error: Error | null, token: string | null) => void) => {
        done(null, accessToken);
      },
    });
  }

  /**
   * Lists all calendars for the user
   */
  async listCalendars(accessToken: string): Promise<CalendarDto[]> {
    try {
      const client = this.getGraphClient(accessToken);
      const response: PageCollection = await client.api('/me/calendars').get();

      return (response.value || []).map((item: MicrosoftCalendar) => ({
        id: item.id || '',
        summary: item.name || '',
        description: undefined,
        timeZone: undefined, // Microsoft calendars don't have timezone at calendar level
        backgroundColor: item.color || undefined,
        primary: item.isDefaultCalendar || false,
        accessRole: item.canEdit ? 'writer' : 'reader',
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
      const client = this.getGraphClient(accessToken);
      const calendar: MicrosoftCalendar = await client.api(`/me/calendars/${calendarId}`).get();

      if (!calendar) return null;

      return {
        id: calendar.id || '',
        summary: calendar.name || '',
        description: undefined,
        timeZone: undefined,
        backgroundColor: calendar.color || undefined,
        primary: calendar.isDefaultCalendar || false,
        accessRole: calendar.canEdit ? 'writer' : 'reader',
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
      const client = this.getGraphClient(accessToken);

      let apiUrl = `/me/calendars/${calendarId}/events`;
      const queryParams: string[] = [`$top=${maxResults}`, '$orderby=start/dateTime'];

      if (timeMin || timeMax) {
        const filters: string[] = [];
        if (timeMin) {
          filters.push(`start/dateTime ge '${timeMin.toISOString()}'`);
        }
        if (timeMax) {
          filters.push(`end/dateTime le '${timeMax.toISOString()}'`);
        }
        queryParams.push(`$filter=${filters.join(' and ')}`);
      }

      if (pageToken) {
        // For Microsoft Graph, pageToken is the full nextLink URL
        apiUrl = pageToken;
      } else {
        apiUrl = `${apiUrl}?${queryParams.join('&')}`;
      }

      const response: PageCollection = await client.api(apiUrl).get();

      const events = (response.value || []).map((item: MicrosoftEvent) =>
        this.mapEventToResponse(item, calendarId),
      );

      return {
        events,
        nextPageToken: response['@odata.nextLink'] || undefined,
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
      const client = this.getGraphClient(accessToken);
      const event: MicrosoftEvent = await client
        .api(`/me/calendars/${calendarId}/events/${eventId}`)
        .get();

      if (!event) return null;

      return this.mapEventToResponse(event, calendarId);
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
      const client = this.getGraphClient(accessToken);

      const eventData: Record<string, unknown> = {
        subject: dto.summary,
        body: {
          contentType: 'text',
          content: dto.description || '',
        },
        start: {
          dateTime: new Date(dto.startTime).toISOString(),
          timeZone: 'UTC',
        },
        end: {
          dateTime: new Date(dto.endTime).toISOString(),
          timeZone: 'UTC',
        },
        location: dto.location
          ? {
              displayName: dto.location,
            }
          : undefined,
        attendees: dto.attendeeEmails?.map((email) => ({
          emailAddress: {
            address: email,
          },
          type: 'required',
        })),
      };

      // Store metadata as single-value extended properties if provided
      if (metadata && Object.keys(metadata).length > 0) {
        eventData.singleValueExtendedProperties = Object.entries(metadata).map(([key, value]) => ({
          id: `String {66f5a359-4659-4830-9070-00047ec6ac6e} Name ${key}`,
          value,
        }));
      }

      const response: MicrosoftEvent = await client
        .api(`/me/calendars/${calendarId}/events`)
        .post(eventData);

      this.logger.log(`Created Microsoft Calendar event: ${response.id}`);
      return this.mapEventToResponse(response, calendarId);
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
      const client = this.getGraphClient(accessToken);

      const eventData: Record<string, unknown> = {};

      if (dto.summary !== undefined) {
        eventData.subject = dto.summary;
      }

      if (dto.description !== undefined) {
        eventData.body = {
          contentType: 'text',
          content: dto.description,
        };
      }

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

      if (dto.location !== undefined) {
        eventData.location = {
          displayName: dto.location,
        };
      }

      if (dto.attendeeEmails) {
        eventData.attendees = dto.attendeeEmails.map((email) => ({
          emailAddress: {
            address: email,
          },
          type: 'required',
        }));
      }

      // Store metadata as single-value extended properties if provided
      if (metadata && Object.keys(metadata).length > 0) {
        eventData.singleValueExtendedProperties = Object.entries(metadata).map(([key, value]) => ({
          id: `String {66f5a359-4659-4830-9070-00047ec6ac6e} Name ${key}`,
          value,
        }));
      }

      const response: MicrosoftEvent = await client
        .api(`/me/calendars/${calendarId}/events/${eventId}`)
        .patch(eventData);

      this.logger.log(`Updated Microsoft Calendar event: ${eventId}`);
      return this.mapEventToResponse(response, calendarId);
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
      const client = this.getGraphClient(accessToken);

      await client.api(`/me/calendars/${calendarId}/events/${eventId}`).delete();

      this.logger.log(`Deleted Microsoft Calendar event: ${eventId}`);
    } catch (error) {
      this.logger.error(`Failed to delete event: ${error}`);
      throw error;
    }
  }

  // ============================================================================
  // WEBHOOK / PUSH NOTIFICATIONS (Microsoft Graph Subscriptions)
  // ============================================================================

  /**
   * Sets up push notifications for calendar changes using Microsoft Graph subscriptions
   */
  async setupWebhook(
    accessToken: string,
    calendarId: string,
    webhookUrl: string,
    channelId: string,
  ): Promise<{ channelId: string; resourceId: string; expiration: Date }> {
    try {
      const client = this.getGraphClient(accessToken);

      // Microsoft Graph subscriptions have a maximum of 4230 minutes (about 3 days) for calendar resources
      const expirationDateTime = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);

      const subscription = {
        changeType: 'created,updated,deleted',
        notificationUrl: webhookUrl,
        resource: `/me/calendars/${calendarId}/events`,
        expirationDateTime: expirationDateTime.toISOString(),
        clientState: channelId, // Use channelId as client state for verification
      };

      const response: MicrosoftSubscription = await client.api('/subscriptions').post(subscription);

      this.logger.log(`Set up webhook for calendar ${calendarId} with subscription ${response.id}`);

      return {
        channelId: channelId,
        resourceId: response.id || '',
        expiration: new Date(response.expirationDateTime || expirationDateTime.toISOString()),
      };
    } catch (error) {
      this.logger.error(`Failed to setup webhook: ${error}`);
      throw error;
    }
  }

  /**
   * Stops push notifications by deleting the subscription
   */
  async stopWebhook(accessToken: string, channelId: string, resourceId: string): Promise<void> {
    try {
      const client = this.getGraphClient(accessToken);

      // resourceId in Microsoft Graph context is the subscription ID
      await client.api(`/subscriptions/${resourceId}`).delete();

      this.logger.log(`Stopped webhook subscription: ${resourceId}`);
    } catch (error) {
      this.logger.error(`Failed to stop webhook: ${error}`);
      throw error;
    }
  }

  // ============================================================================
  // SYNC HELPERS
  // ============================================================================

  /**
   * Gets incremental changes since last sync using delta tokens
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
      const client = this.getGraphClient(accessToken);

      const events: GoogleEventResponse[] = [];
      const deletedEventIds: string[] = [];
      let nextSyncToken = '';
      let nextLink: string | undefined;

      // If we have a sync token (delta link), use it
      // Otherwise, start a fresh delta query
      let apiUrl = syncToken || `/me/calendars/${calendarId}/events/delta`;

      if (!syncToken) {
        // For initial sync, get events from the last 30 days
        const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
        apiUrl = `${apiUrl}?$filter=start/dateTime ge '${thirtyDaysAgo.toISOString()}'`;
      }

      do {
        const response: DeltaResponse = await client.api(nextLink || apiUrl).get();

        for (const item of response.value || []) {
          if (item.isCancelled) {
            if (item.id) deletedEventIds.push(item.id);
          } else {
            events.push(this.mapEventToResponse(item, calendarId));
          }
        }

        nextLink = response['@odata.nextLink'];

        // The deltaLink is returned when there are no more pages
        if (response['@odata.deltaLink']) {
          nextSyncToken = response['@odata.deltaLink'];
        }
      } while (nextLink);

      return { events, deletedEventIds, nextSyncToken };
    } catch (error) {
      // If delta token is invalid, do a full sync
      const errorObj = error as { statusCode?: number } | null;
      if (errorObj?.statusCode === 410 || errorObj?.statusCode === 404) {
        this.logger.warn('Delta token expired or invalid, performing full sync');
        return this.getChanges(accessToken, calendarId);
      }
      this.logger.error(`Failed to get changes: ${error}`);
      throw error;
    }
  }

  // ============================================================================
  // PRIVATE HELPERS
  // ============================================================================

  private mapEventToResponse(event: MicrosoftEvent, calendarId: string): GoogleEventResponse {
    const startTime = event.start?.dateTime ? new Date(event.start.dateTime) : new Date();

    const endTime = event.end?.dateTime ? new Date(event.end.dateTime) : new Date();

    const attendees: EventAttendee[] = (event.attendees || []).map((a) => ({
      email: a.emailAddress?.address || '',
      displayName: a.emailAddress?.name || undefined,
      responseStatus: this.mapResponseStatus(a.status?.response),
    }));

    return {
      id: event.id || '',
      calendarId: calendarId,
      summary: event.subject || '',
      description: event.body?.content || null,
      startTime,
      endTime,
      location: event.location?.displayName || null,
      status: event.isCancelled ? 'cancelled' : 'confirmed',
      htmlLink: event.webLink || '',
      attendees,
      created: event.createdDateTime ? new Date(event.createdDateTime) : new Date(),
      updated: event.lastModifiedDateTime ? new Date(event.lastModifiedDateTime) : new Date(),
    };
  }

  /**
   * Maps Microsoft response status to Google-style response status
   */
  private mapResponseStatus(microsoftStatus?: string): string | undefined {
    if (!microsoftStatus) return undefined;

    const statusMap: Record<string, string> = {
      none: 'needsAction',
      organizer: 'accepted',
      tentativelyAccepted: 'tentative',
      accepted: 'accepted',
      declined: 'declined',
      notResponded: 'needsAction',
    };

    return statusMap[microsoftStatus] || microsoftStatus;
  }
}
