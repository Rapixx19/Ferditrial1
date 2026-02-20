import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  CrmAdapter,
  CrmCredentials,
  CrmContact,
  CrmAppointment,
  SyncResult,
} from './crm-adapter.interface.js';
import { ExternalServiceException } from '../../common/exceptions/business.exception.js';

interface HubSpotContactProperties {
  firstname?: string;
  lastname?: string;
  email?: string;
  phone?: string;
  createdate?: string;
  lastmodifieddate?: string;
  [key: string]: unknown;
}

interface HubSpotContact {
  id: string;
  properties: HubSpotContactProperties;
  createdAt: string;
  updatedAt: string;
}

interface HubSpotPaging {
  next?: { after: string };
}

interface HubSpotContactsResponse {
  results: HubSpotContact[];
  paging?: HubSpotPaging;
}

interface HubSpotMeetingProperties {
  hs_meeting_title?: string;
  hs_meeting_start_time?: string;
  hs_meeting_end_time?: string;
  [key: string]: unknown;
}

interface HubSpotMeeting {
  id: string;
  properties: HubSpotMeetingProperties;
}

interface HubSpotMeetingsResponse {
  results: HubSpotMeeting[];
  paging?: HubSpotPaging;
}

interface HubSpotError {
  message?: string;
  category?: string;
  correlationId?: string;
  status?: string;
}

interface HubSpotOAuthTokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  token_type: string;
  error?: string;
  error_description?: string;
}

interface HubSpotWebhookPayload {
  subscriptionType?: string;
  objectId?: number;
  propertyName?: string;
  propertyValue?: string;
  changeSource?: string;
  eventId?: number;
  subscriptionId?: number;
  portalId?: number;
  occurredAt?: number;
  [key: string]: unknown;
}

/**
 * Custom error class for HubSpot rate limit errors
 */
class HubSpotRateLimitError extends Error {
  public retryAfter: number;

  constructor(message: string, retryAfter: number) {
    super(message);
    this.name = 'HubSpotRateLimitError';
    this.retryAfter = retryAfter;
  }
}

/**
 * HubSpot CRM Adapter
 *
 * Implements CRM sync operations for HubSpot using their v3 API
 *
 * Required credentials:
 * - accessToken: OAuth access token or Private App token
 * - refreshToken: OAuth refresh token (for token refresh)
 *
 * Environment variables:
 * - HUBSPOT_CLIENT_ID: OAuth client ID
 * - HUBSPOT_CLIENT_SECRET: OAuth client secret
 * - HUBSPOT_REDIRECT_URI: OAuth redirect URI
 */
@Injectable()
export class HubSpotAdapter implements CrmAdapter {
  private readonly logger = new Logger(HubSpotAdapter.name);
  readonly provider = 'hubspot';
  private readonly baseUrl = 'https://api.hubapi.com';
  private readonly oauthUrl = 'https://api.hubapi.com/oauth/v1';
  private readonly maxRetries = 3;
  private readonly baseRetryDelay = 1000; // 1 second

  constructor(private readonly configService: ConfigService) {}

  async testConnection(
    credentials: CrmCredentials,
  ): Promise<{ success: boolean; message: string }> {
    try {
      const response = await fetch(`${this.baseUrl}/crm/v3/objects/contacts?limit=1`, {
        headers: this.getHeaders(credentials),
      });

      if (response.ok) {
        return { success: true, message: 'Successfully connected to HubSpot' };
      }

      const error = (await response.json()) as HubSpotError;
      return {
        success: false,
        message: `HubSpot connection failed: ${error.message || response.statusText}`,
      };
    } catch (error) {
      return {
        success: false,
        message: `HubSpot connection error: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }

  /**
   * Generate OAuth URL for HubSpot authorization
   */
  getAuthUrl(state?: string): string {
    const clientId = this.configService.get<string>('HUBSPOT_CLIENT_ID');
    const redirectUri = this.configService.get<string>('HUBSPOT_REDIRECT_URI');
    const scope =
      'crm.objects.contacts.read crm.objects.contacts.write crm.objects.deals.read crm.objects.deals.write';

    const params = new URLSearchParams({
      client_id: clientId || '',
      redirect_uri: redirectUri || '',
      scope,
      response_type: 'code',
    });

    if (state) {
      params.set('state', state);
    }

    return `https://app.hubspot.com/oauth/authorize?${params.toString()}`;
  }

  /**
   * Handle OAuth callback and exchange code for tokens
   */
  async handleOAuthCallback(code: string): Promise<{
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
  }> {
    const clientId = this.configService.get<string>('HUBSPOT_CLIENT_ID');
    const clientSecret = this.configService.get<string>('HUBSPOT_CLIENT_SECRET');
    const redirectUri = this.configService.get<string>('HUBSPOT_REDIRECT_URI');

    try {
      const params = new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: clientId || '',
        client_secret: clientSecret || '',
        redirect_uri: redirectUri || '',
        code,
      });

      const response = await fetch(`${this.oauthUrl}/token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params.toString(),
      });

      const data = (await response.json()) as HubSpotOAuthTokenResponse;

      if (data.error) {
        throw new ExternalServiceException('HubSpot', `OAuth error: ${data.error_description || data.error}`);
      }

      this.logger.log('Successfully exchanged OAuth code for tokens');

      return {
        accessToken: data.access_token,
        refreshToken: data.refresh_token || '',
        expiresIn: data.expires_in,
      };
    } catch (error) {
      this.logger.error(`Failed to exchange OAuth code: ${error}`);
      throw error;
    }
  }

  /**
   * Refresh access token using refresh token
   */
  async refreshAccessToken(refreshToken: string): Promise<{
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
  }> {
    const clientId = this.configService.get<string>('HUBSPOT_CLIENT_ID');
    const clientSecret = this.configService.get<string>('HUBSPOT_CLIENT_SECRET');

    try {
      const params = new URLSearchParams({
        grant_type: 'refresh_token',
        client_id: clientId || '',
        client_secret: clientSecret || '',
        refresh_token: refreshToken,
      });

      const response = await fetch(`${this.oauthUrl}/token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params.toString(),
      });

      const data = (await response.json()) as HubSpotOAuthTokenResponse;

      if (data.error) {
        throw new ExternalServiceException('HubSpot', `Token refresh error: ${data.error_description || data.error}`);
      }

      this.logger.log('Successfully refreshed access token');

      return {
        accessToken: data.access_token,
        refreshToken: data.refresh_token || refreshToken,
        expiresIn: data.expires_in,
      };
    } catch (error) {
      this.logger.error(`Failed to refresh access token: ${error}`);
      throw error;
    }
  }

  async fetchContacts(
    credentials: CrmCredentials,
    since?: Date,
    limit = 100,
  ): Promise<CrmContact[]> {
    const contacts: CrmContact[] = [];
    let after: string | undefined;
    const properties = [
      'firstname',
      'lastname',
      'email',
      'phone',
      'createdate',
      'lastmodifieddate',
    ];

    try {
      do {
        const params = new URLSearchParams({
          limit: Math.min(limit - contacts.length, 100).toString(),
          properties: properties.join(','),
        });

        if (after) {
          params.set('after', after);
        }

        const response = await this.makeRequestWithRetry(
          `${this.baseUrl}/crm/v3/objects/contacts?${params}`,
          { headers: this.getHeaders(credentials) },
          credentials,
        );

        if (!response.ok) {
          const error = (await response.json()) as HubSpotError;
          throw new ExternalServiceException('HubSpot', error.message || response.statusText);
        }

        const data = (await response.json()) as HubSpotContactsResponse;

        for (const contact of data.results || []) {
          const updatedAt = new Date(contact.properties.lastmodifieddate || contact.updatedAt);

          // Filter by since date if provided
          if (since && updatedAt < since) {
            continue;
          }

          contacts.push({
            externalId: contact.id,
            name: this.formatName(contact.properties.firstname, contact.properties.lastname),
            email: contact.properties.email || null,
            phone: contact.properties.phone || null,
            properties: contact.properties,
            createdAt: new Date(contact.properties.createdate || contact.createdAt),
            updatedAt,
          });
        }

        after = data.paging?.next?.after;
      } while (after && contacts.length < limit);

      this.logger.log(`Fetched ${contacts.length} contacts from HubSpot`);
      return contacts;
    } catch (error) {
      this.logger.error(`Failed to fetch HubSpot contacts: ${error}`);
      throw error;
    }
  }

  async pushContact(
    credentials: CrmCredentials,
    contact: {
      name: string;
      email: string | null;
      phone: string | null;
      properties?: Record<string, unknown>;
    },
  ): Promise<CrmContact> {
    try {
      const nameParts = contact.name.split(' ');
      const firstName = nameParts[0] || '';
      const lastName = nameParts.slice(1).join(' ') || '';

      const payload = {
        properties: {
          firstname: firstName,
          lastname: lastName,
          email: contact.email,
          phone: contact.phone,
          ...this.mapPropertiesToHubSpot(contact.properties),
        },
      };

      const response = await this.makeRequestWithRetry(
        `${this.baseUrl}/crm/v3/objects/contacts`,
        {
          method: 'POST',
          headers: this.getHeaders(credentials),
          body: JSON.stringify(payload),
        },
        credentials,
      );

      if (!response.ok) {
        const error = (await response.json()) as HubSpotError;
        throw new ExternalServiceException('HubSpot', error.message || response.statusText);
      }

      const data = (await response.json()) as HubSpotContact;

      this.logger.log(`Created contact in HubSpot: ${data.id}`);
      return {
        externalId: data.id,
        name: contact.name,
        email: contact.email,
        phone: contact.phone,
        properties: data.properties,
        createdAt: new Date(data.createdAt),
        updatedAt: new Date(data.updatedAt),
      };
    } catch (error) {
      this.logger.error(`Failed to push contact to HubSpot: ${error}`);
      throw error;
    }
  }

  async updateContact(
    credentials: CrmCredentials,
    externalId: string,
    contact: Partial<{
      name: string;
      email: string | null;
      phone: string | null;
      properties: Record<string, unknown>;
    }>,
  ): Promise<CrmContact> {
    try {
      const properties: Record<string, unknown> = {
        ...this.mapPropertiesToHubSpot(contact.properties),
      };

      if (contact.name) {
        const nameParts = contact.name.split(' ');
        properties.firstname = nameParts[0] || '';
        properties.lastname = nameParts.slice(1).join(' ') || '';
      }
      if (contact.email !== undefined) {
        properties.email = contact.email;
      }
      if (contact.phone !== undefined) {
        properties.phone = contact.phone;
      }

      const response = await this.makeRequestWithRetry(
        `${this.baseUrl}/crm/v3/objects/contacts/${externalId}`,
        {
          method: 'PATCH',
          headers: this.getHeaders(credentials),
          body: JSON.stringify({ properties }),
        },
        credentials,
      );

      if (!response.ok) {
        const error = (await response.json()) as HubSpotError;
        throw new ExternalServiceException('HubSpot', error.message || response.statusText);
      }

      const data = (await response.json()) as HubSpotContact;

      this.logger.log(`Updated contact in HubSpot: ${externalId}`);
      return {
        externalId: data.id,
        name: this.formatName(data.properties.firstname, data.properties.lastname),
        email: data.properties.email || null,
        phone: data.properties.phone || null,
        properties: data.properties,
        createdAt: new Date(data.createdAt),
        updatedAt: new Date(data.updatedAt),
      };
    } catch (error) {
      this.logger.error(`Failed to update HubSpot contact: ${error}`);
      throw error;
    }
  }

  async fetchAppointments(
    credentials: CrmCredentials,
    contactId?: string,
    since?: Date,
  ): Promise<CrmAppointment[]> {
    const appointments: CrmAppointment[] = [];
    const properties = ['hs_meeting_title', 'hs_meeting_start_time', 'hs_meeting_end_time'];
    let after: string | undefined;

    try {
      do {
        const params = new URLSearchParams({
          limit: '100',
          properties: properties.join(','),
        });

        if (after) {
          params.set('after', after);
        }

        const response = await this.makeRequestWithRetry(
          `${this.baseUrl}/crm/v3/objects/meetings?${params}`,
          { headers: this.getHeaders(credentials) },
          credentials,
        );

        if (!response.ok) {
          const error = (await response.json()) as HubSpotError;
          throw new ExternalServiceException('HubSpot', error.message || response.statusText);
        }

        const data = (await response.json()) as HubSpotMeetingsResponse;

        for (const meeting of data.results || []) {
          const startTime = new Date(meeting.properties.hs_meeting_start_time || '');

          if (since && startTime < since) {
            continue;
          }

          appointments.push({
            externalId: meeting.id,
            contactId: contactId || '',
            subject: meeting.properties.hs_meeting_title || 'Meeting',
            startTime,
            endTime: new Date(meeting.properties.hs_meeting_end_time || ''),
            properties: meeting.properties,
          });
        }

        after = data.paging?.next?.after;
      } while (after);

      this.logger.log(`Fetched ${appointments.length} meetings from HubSpot`);
      return appointments;
    } catch (error) {
      this.logger.error(`Failed to fetch HubSpot meetings: ${error}`);
      throw error;
    }
  }

  async pushAppointment(
    credentials: CrmCredentials,
    appointment: {
      contactId: string;
      subject: string;
      startTime: Date;
      endTime: Date;
      properties?: Record<string, unknown>;
    },
  ): Promise<CrmAppointment> {
    try {
      const payload = {
        properties: {
          hs_meeting_title: appointment.subject,
          hs_meeting_start_time: appointment.startTime.toISOString(),
          hs_meeting_end_time: appointment.endTime.toISOString(),
          ...this.mapPropertiesToHubSpot(appointment.properties),
        },
      };

      const response = await this.makeRequestWithRetry(
        `${this.baseUrl}/crm/v3/objects/meetings`,
        {
          method: 'POST',
          headers: this.getHeaders(credentials),
          body: JSON.stringify(payload),
        },
        credentials,
      );

      if (!response.ok) {
        const error = (await response.json()) as HubSpotError;
        throw new ExternalServiceException('HubSpot', error.message || response.statusText);
      }

      const data = (await response.json()) as HubSpotMeeting;

      // Associate meeting with contact
      if (appointment.contactId) {
        await this.associateMeetingWithContact(credentials, data.id, appointment.contactId);
      }

      this.logger.log(`Created meeting in HubSpot: ${data.id}`);
      return {
        externalId: data.id,
        contactId: appointment.contactId,
        subject: appointment.subject,
        startTime: appointment.startTime,
        endTime: appointment.endTime,
        properties: data.properties,
      };
    } catch (error) {
      this.logger.error(`Failed to push appointment to HubSpot: ${error}`);
      throw error;
    }
  }

  async sync(
    credentials: CrmCredentials,
    options?: {
      direction?: 'push' | 'pull' | 'bidirectional';
      since?: Date;
      fieldMappings?: Record<string, string>;
    },
  ): Promise<SyncResult> {
    const startTime = Date.now();
    const errors: string[] = [];
    let syncedContacts = 0;
    let syncedAppointments = 0;

    try {
      const direction = options?.direction || 'pull';

      if (direction === 'pull' || direction === 'bidirectional') {
        const contacts = await this.fetchContacts(credentials, options?.since);
        syncedContacts = contacts.length;

        try {
          const appointments = await this.fetchAppointments(credentials, undefined, options?.since);
          syncedAppointments = appointments.length;
        } catch (err) {
          errors.push(`Failed to sync appointments: ${err}`);
        }
      }

      return {
        success: errors.length === 0,
        syncedContacts,
        syncedAppointments,
        errors,
        duration: Date.now() - startTime,
      };
    } catch (error) {
      return {
        success: false,
        syncedContacts,
        syncedAppointments,
        errors: [
          ...errors,
          `Sync failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        ],
        duration: Date.now() - startTime,
      };
    }
  }

  /**
   * Fetch a single contact by ID
   */
  async getContact(credentials: CrmCredentials, contactId: string): Promise<CrmContact | null> {
    try {
      const properties = [
        'firstname',
        'lastname',
        'email',
        'phone',
        'createdate',
        'lastmodifieddate',
      ];
      const params = new URLSearchParams({
        properties: properties.join(','),
      });

      const response = await this.makeRequestWithRetry(
        `${this.baseUrl}/crm/v3/objects/contacts/${contactId}?${params}`,
        { headers: this.getHeaders(credentials) },
        credentials,
      );

      if (response.status === 404) {
        return null;
      }

      if (!response.ok) {
        const error = (await response.json()) as HubSpotError;
        throw new ExternalServiceException('HubSpot', error.message || response.statusText);
      }

      const contact = (await response.json()) as HubSpotContact;

      return {
        externalId: contact.id,
        name: this.formatName(contact.properties.firstname, contact.properties.lastname),
        email: contact.properties.email || null,
        phone: contact.properties.phone || null,
        properties: contact.properties,
        createdAt: new Date(contact.properties.createdate || contact.createdAt),
        updatedAt: new Date(contact.properties.lastmodifieddate || contact.updatedAt),
      };
    } catch (error) {
      this.logger.error(`Failed to fetch HubSpot contact: ${error}`);
      throw error;
    }
  }

  /**
   * Delete a contact from HubSpot
   */
  async deleteContact(credentials: CrmCredentials, externalId: string): Promise<boolean> {
    try {
      const response = await this.makeRequestWithRetry(
        `${this.baseUrl}/crm/v3/objects/contacts/${externalId}`,
        {
          method: 'DELETE',
          headers: this.getHeaders(credentials),
        },
        credentials,
      );

      if (!response.ok && response.status !== 204) {
        const error = (await response.json()) as HubSpotError;
        throw new ExternalServiceException('HubSpot', error.message || response.statusText);
      }

      this.logger.log(`Deleted contact from HubSpot: ${externalId}`);
      return true;
    } catch (error) {
      this.logger.error(`Failed to delete HubSpot contact: ${error}`);
      throw error;
    }
  }

  /**
   * Batch sync contacts to HubSpot
   * Creates or updates contacts in batch for better performance
   */
  async syncContacts(
    credentials: CrmCredentials,
    contacts: Array<{
      externalId?: string;
      name: string;
      email: string | null;
      phone: string | null;
      properties?: Record<string, unknown>;
    }>,
  ): Promise<{
    created: number;
    updated: number;
    errors: string[];
  }> {
    const result = {
      created: 0,
      updated: 0,
      errors: [] as string[],
    };

    // Separate contacts into create and update batches
    const toCreate = contacts.filter((c) => !c.externalId);
    const toUpdate = contacts.filter((c) => c.externalId);

    // Process creates in batches of 100 (HubSpot batch limit)
    const createBatchSize = 100;
    for (let i = 0; i < toCreate.length; i += createBatchSize) {
      const batch = toCreate.slice(i, i + createBatchSize);
      try {
        const payload = {
          inputs: batch.map((contact) => {
            const nameParts = contact.name.split(' ');
            return {
              properties: {
                firstname: nameParts[0] || '',
                lastname: nameParts.slice(1).join(' ') || '',
                email: contact.email,
                phone: contact.phone,
                ...this.mapPropertiesToHubSpot(contact.properties),
              },
            };
          }),
        };

        const response = await this.makeRequestWithRetry(
          `${this.baseUrl}/crm/v3/objects/contacts/batch/create`,
          {
            method: 'POST',
            headers: this.getHeaders(credentials),
            body: JSON.stringify(payload),
          },
          credentials,
        );

        if (!response.ok) {
          const error = (await response.json()) as HubSpotError;
          result.errors.push(`Batch create failed: ${error.message || response.statusText}`);
        } else {
          result.created += batch.length;
        }
      } catch (error) {
        result.errors.push(
          `Batch create error: ${error instanceof Error ? error.message : 'Unknown error'}`,
        );
      }
    }

    // Process updates in batches of 100
    const updateBatchSize = 100;
    for (let i = 0; i < toUpdate.length; i += updateBatchSize) {
      const batch = toUpdate.slice(i, i + updateBatchSize);
      try {
        const payload = {
          inputs: batch.map((contact) => {
            const nameParts = contact.name.split(' ');
            return {
              id: contact.externalId,
              properties: {
                firstname: nameParts[0] || '',
                lastname: nameParts.slice(1).join(' ') || '',
                email: contact.email,
                phone: contact.phone,
                ...this.mapPropertiesToHubSpot(contact.properties),
              },
            };
          }),
        };

        const response = await this.makeRequestWithRetry(
          `${this.baseUrl}/crm/v3/objects/contacts/batch/update`,
          {
            method: 'POST',
            headers: this.getHeaders(credentials),
            body: JSON.stringify(payload),
          },
          credentials,
        );

        if (!response.ok) {
          const error = (await response.json()) as HubSpotError;
          result.errors.push(`Batch update failed: ${error.message || response.statusText}`);
        } else {
          result.updated += batch.length;
        }
      } catch (error) {
        result.errors.push(
          `Batch update error: ${error instanceof Error ? error.message : 'Unknown error'}`,
        );
      }
    }

    this.logger.log(
      `Synced contacts to HubSpot: ${result.created} created, ${result.updated} updated`,
    );
    return result;
  }

  /**
   * Handle incoming webhook from HubSpot
   */
  async webhookHandler(payload: HubSpotWebhookPayload | HubSpotWebhookPayload[]): Promise<{
    success: boolean;
    events?: Array<{ type: string; objectId: number; data?: Record<string, unknown> }>;
  }> {
    try {
      const events = Array.isArray(payload) ? payload : [payload];
      const processedEvents: Array<{
        type: string;
        objectId: number;
        data?: Record<string, unknown>;
      }> = [];

      for (const event of events) {
        const subscriptionType = event.subscriptionType || 'unknown';
        const objectId = event.objectId || 0;

        this.logger.log(`Received HubSpot webhook: ${subscriptionType} for object ${objectId}`);

        processedEvents.push({
          type: subscriptionType,
          objectId,
          data: event as Record<string, unknown>,
        });
      }

      return {
        success: true,
        events: processedEvents,
      };
    } catch (error) {
      this.logger.error(`Failed to process HubSpot webhook: ${error}`);
      return { success: false };
    }
  }

  /**
   * Search contacts by query
   */
  async searchContacts(
    credentials: CrmCredentials,
    query: string,
    limit = 10,
  ): Promise<CrmContact[]> {
    try {
      const payload = {
        filterGroups: [
          {
            filters: [
              {
                propertyName: 'email',
                operator: 'CONTAINS_TOKEN',
                value: query,
              },
            ],
          },
          {
            filters: [
              {
                propertyName: 'firstname',
                operator: 'CONTAINS_TOKEN',
                value: query,
              },
            ],
          },
          {
            filters: [
              {
                propertyName: 'lastname',
                operator: 'CONTAINS_TOKEN',
                value: query,
              },
            ],
          },
        ],
        properties: ['firstname', 'lastname', 'email', 'phone', 'createdate', 'lastmodifieddate'],
        limit,
      };

      const response = await this.makeRequestWithRetry(
        `${this.baseUrl}/crm/v3/objects/contacts/search`,
        {
          method: 'POST',
          headers: this.getHeaders(credentials),
          body: JSON.stringify(payload),
        },
        credentials,
      );

      if (!response.ok) {
        const error = (await response.json()) as HubSpotError;
        throw new ExternalServiceException('HubSpot', error.message || response.statusText);
      }

      const data = (await response.json()) as HubSpotContactsResponse;
      const contacts: CrmContact[] = [];

      for (const contact of data.results || []) {
        contacts.push({
          externalId: contact.id,
          name: this.formatName(contact.properties.firstname, contact.properties.lastname),
          email: contact.properties.email || null,
          phone: contact.properties.phone || null,
          properties: contact.properties,
          createdAt: new Date(contact.properties.createdate || contact.createdAt),
          updatedAt: new Date(contact.properties.lastmodifieddate || contact.updatedAt),
        });
      }

      this.logger.log(`Found ${contacts.length} contacts matching query: ${query}`);
      return contacts;
    } catch (error) {
      this.logger.error(`Failed to search HubSpot contacts: ${error}`);
      throw error;
    }
  }

  private getHeaders(credentials: CrmCredentials): Record<string, string> {
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${credentials.accessToken || credentials.apiKey}`,
    };
  }

  private formatName(firstName?: string, lastName?: string): string {
    return [firstName, lastName].filter(Boolean).join(' ') || 'Unknown';
  }

  /**
   * Make an HTTP request with automatic retry on rate limit errors
   */
  private async makeRequestWithRetry(
    url: string,
    options: RequestInit,
    credentials: CrmCredentials,
    retryCount = 0,
  ): Promise<Response> {
    const response = await fetch(url, options);

    // Handle rate limiting (HTTP 429)
    if (response.status === 429) {
      if (retryCount >= this.maxRetries) {
        const retryAfter = parseInt(response.headers.get('Retry-After') || '10', 10);
        throw new HubSpotRateLimitError(
          `HubSpot rate limit exceeded after ${this.maxRetries} retries`,
          retryAfter,
        );
      }

      // Get retry-after header or use exponential backoff
      const retryAfter = parseInt(response.headers.get('Retry-After') || '0', 10) * 1000;
      const backoffDelay = retryAfter || this.baseRetryDelay * Math.pow(2, retryCount);

      this.logger.warn(
        `HubSpot rate limit hit. Retrying in ${backoffDelay}ms (attempt ${retryCount + 1}/${this.maxRetries})`,
      );

      await this.sleep(backoffDelay);
      return this.makeRequestWithRetry(url, options, credentials, retryCount + 1);
    }

    // Handle token expiration (HTTP 401)
    if (response.status === 401 && credentials.refreshToken && retryCount === 0) {
      this.logger.warn('HubSpot access token expired. Attempting to refresh...');

      try {
        const newTokens = await this.refreshAccessToken(credentials.refreshToken);

        // Update credentials with new token
        credentials.accessToken = newTokens.accessToken;
        if (newTokens.refreshToken) {
          credentials.refreshToken = newTokens.refreshToken;
        }

        // Update authorization header with new token
        const newOptions = {
          ...options,
          headers: {
            ...options.headers,
            Authorization: `Bearer ${newTokens.accessToken}`,
          },
        };

        return this.makeRequestWithRetry(url, newOptions, credentials, retryCount + 1);
      } catch (refreshError) {
        this.logger.error(`Failed to refresh token: ${refreshError}`);
        throw new ExternalServiceException('HubSpot', 'Authentication failed. Please re-authenticate with HubSpot.');
      }
    }

    return response;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private mapPropertiesToHubSpot(properties?: Record<string, unknown>): Record<string, unknown> {
    if (!properties) return {};

    // Filter out HubSpot system fields that shouldn't be overwritten
    // Note: hs_meeting_* properties are allowed as they are user-settable meeting properties
    const excludeFields = [
      'id',
      'hs_object_id',
      'createdate',
      'lastmodifieddate',
      'createdAt',
      'updatedAt',
      'hs_createdate',
      'hs_lastmodifieddate',
    ];
    const mapped: Record<string, unknown> = {};

    for (const [key, value] of Object.entries(properties)) {
      if (!excludeFields.includes(key)) {
        mapped[key] = value;
      }
    }

    return mapped;
  }

  private async associateMeetingWithContact(
    credentials: CrmCredentials,
    meetingId: string,
    contactId: string,
  ): Promise<void> {
    try {
      await this.makeRequestWithRetry(
        `${this.baseUrl}/crm/v3/objects/meetings/${meetingId}/associations/contacts/${contactId}/meeting_to_contact`,
        {
          method: 'PUT',
          headers: this.getHeaders(credentials),
        },
        credentials,
      );
    } catch (error) {
      this.logger.warn(`Failed to associate meeting with contact: ${error}`);
    }
  }
}
