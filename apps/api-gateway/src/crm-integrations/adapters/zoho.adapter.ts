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

interface ZohoError {
  code?: string;
  message?: string;
  details?: Record<string, unknown>;
}

interface ZohoContact {
  id: string;
  First_Name?: string;
  Last_Name?: string;
  Email?: string;
  Phone?: string;
  Created_Time?: string;
  Modified_Time?: string;
  [key: string]: unknown;
}

interface ZohoContactsResponse {
  data?: ZohoContact[];
  info?: {
    more_records?: boolean;
    page?: number;
    per_page?: number;
  };
}

interface ZohoDeal {
  id: string;
  Deal_Name?: string;
  Amount?: number;
  Stage?: string;
  Contact_Name?: { id: string; name?: string };
  Created_Time?: string;
  Modified_Time?: string;
  [key: string]: unknown;
}

interface ZohoDealsResponse {
  data?: ZohoDeal[];
  info?: {
    more_records?: boolean;
    page?: number;
    per_page?: number;
  };
}

interface ZohoEvent {
  id: string;
  Event_Title?: string;
  What_Id?: { id: string; name?: string };
  Who_Id?: { id: string; name?: string };
  Start_DateTime?: string;
  End_DateTime?: string;
  Created_Time?: string;
  [key: string]: unknown;
}

interface ZohoEventsResponse {
  data?: ZohoEvent[];
  info?: {
    more_records?: boolean;
  };
}

interface ZohoCreateResponse {
  data?: Array<{ code: string; details: { id: string }; message: string; status: string }>;
}

interface ZohoOAuthTokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  token_type: string;
  api_domain?: string;
  error?: string;
}

interface ZohoDealData {
  id?: string;
  name: string;
  amount?: number;
  stage?: string;
  contactId?: string;
  properties?: Record<string, unknown>;
}

interface ZohoWebhookPayload {
  module?: string;
  operation?: string;
  data?: Record<string, unknown>;
  [key: string]: unknown;
}

/**
 * Zoho CRM Adapter
 *
 * Implements CRM sync operations for Zoho CRM using their REST API v2
 *
 * Required credentials:
 * - accessToken: OAuth access token
 * - refreshToken: OAuth refresh token (for token refresh)
 *
 * Environment variables:
 * - ZOHO_CLIENT_ID: OAuth client ID
 * - ZOHO_CLIENT_SECRET: OAuth client secret
 * - ZOHO_REDIRECT_URI: OAuth redirect URI
 */
@Injectable()
export class ZohoAdapter implements CrmAdapter {
  private readonly logger = new Logger(ZohoAdapter.name);
  readonly provider = 'zoho';
  private readonly baseUrl = 'https://www.zohoapis.com/crm/v2';
  private readonly accountsUrl = 'https://accounts.zoho.com';

  constructor(private readonly configService: ConfigService) {}

  /**
   * Generate OAuth URL for Zoho CRM authorization
   */
  getAuthUrl(state?: string): string {
    const clientId = this.configService.get<string>('ZOHO_CLIENT_ID');
    const redirectUri = this.configService.get<string>('ZOHO_REDIRECT_URI');
    const scope = 'ZohoCRM.modules.ALL,ZohoCRM.settings.ALL,ZohoCRM.users.READ';

    const params = new URLSearchParams({
      client_id: clientId || '',
      redirect_uri: redirectUri || '',
      response_type: 'code',
      access_type: 'offline',
      scope,
    });

    if (state) {
      params.set('state', state);
    }

    return `${this.accountsUrl}/oauth/v2/auth?${params.toString()}`;
  }

  /**
   * Handle OAuth callback and exchange code for tokens
   */
  async handleOAuthCallback(code: string): Promise<{
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
    apiDomain?: string;
  }> {
    const clientId = this.configService.get<string>('ZOHO_CLIENT_ID');
    const clientSecret = this.configService.get<string>('ZOHO_CLIENT_SECRET');
    const redirectUri = this.configService.get<string>('ZOHO_REDIRECT_URI');

    try {
      const params = new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: clientId || '',
        client_secret: clientSecret || '',
        redirect_uri: redirectUri || '',
        code,
      });

      const response = await fetch(`${this.accountsUrl}/oauth/v2/token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params.toString(),
      });

      const data = (await response.json()) as ZohoOAuthTokenResponse;

      if (data.error) {
        throw new ExternalServiceException('Zoho CRM', `OAuth error: ${data.error}`);
      }

      this.logger.log('Successfully exchanged OAuth code for tokens');

      return {
        accessToken: data.access_token,
        refreshToken: data.refresh_token || '',
        expiresIn: data.expires_in,
        apiDomain: data.api_domain,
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
    expiresIn: number;
  }> {
    const clientId = this.configService.get<string>('ZOHO_CLIENT_ID');
    const clientSecret = this.configService.get<string>('ZOHO_CLIENT_SECRET');

    try {
      const params = new URLSearchParams({
        grant_type: 'refresh_token',
        client_id: clientId || '',
        client_secret: clientSecret || '',
        refresh_token: refreshToken,
      });

      const response = await fetch(`${this.accountsUrl}/oauth/v2/token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params.toString(),
      });

      const data = (await response.json()) as ZohoOAuthTokenResponse;

      if (data.error) {
        throw new ExternalServiceException('Zoho CRM', `Token refresh error: ${data.error}`);
      }

      this.logger.log('Successfully refreshed access token');

      return {
        accessToken: data.access_token,
        expiresIn: data.expires_in,
      };
    } catch (error) {
      this.logger.error(`Failed to refresh access token: ${error}`);
      throw error;
    }
  }

  async testConnection(
    credentials: CrmCredentials,
  ): Promise<{ success: boolean; message: string }> {
    try {
      const response = await fetch(`${this.baseUrl}/Contacts?per_page=1`, {
        headers: this.getHeaders(credentials),
      });

      if (response.ok) {
        return { success: true, message: 'Successfully connected to Zoho CRM' };
      }

      const error = (await response.json()) as ZohoError;
      return {
        success: false,
        message: `Zoho CRM connection failed: ${error.message || response.statusText}`,
      };
    } catch (error) {
      return {
        success: false,
        message: `Zoho CRM connection error: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }

  async fetchContacts(
    credentials: CrmCredentials,
    since?: Date,
    limit = 100,
  ): Promise<CrmContact[]> {
    const contacts: CrmContact[] = [];
    let page = 1;
    const perPage = Math.min(limit, 200);
    let hasMore = true;

    try {
      while (hasMore && contacts.length < limit) {
        const params = new URLSearchParams({
          per_page: perPage.toString(),
          page: page.toString(),
        });

        if (since) {
          params.set('modified_since', since.toISOString());
        }

        const response = await fetch(`${this.baseUrl}/Contacts?${params}`, {
          headers: this.getHeaders(credentials),
        });

        if (!response.ok) {
          const error = (await response.json()) as ZohoError;
          throw new ExternalServiceException('Zoho CRM', error.message || response.statusText);
        }

        const data = (await response.json()) as ZohoContactsResponse;

        if (!data.data || data.data.length === 0) {
          break;
        }

        for (const contact of data.data) {
          if (contacts.length >= limit) break;

          contacts.push({
            externalId: contact.id,
            name: this.formatName(contact.First_Name, contact.Last_Name),
            email: contact.Email || null,
            phone: contact.Phone || null,
            properties: contact,
            createdAt: new Date(contact.Created_Time || ''),
            updatedAt: new Date(contact.Modified_Time || ''),
          });
        }

        hasMore = data.info?.more_records || false;
        page++;
      }

      this.logger.log(`Fetched ${contacts.length} contacts from Zoho CRM`);
      return contacts;
    } catch (error) {
      this.logger.error(`Failed to fetch Zoho CRM contacts: ${error}`);
      throw error;
    }
  }

  /**
   * Fetch a single contact by ID
   */
  async getContact(credentials: CrmCredentials, contactId: string): Promise<CrmContact | null> {
    try {
      const response = await fetch(`${this.baseUrl}/Contacts/${contactId}`, {
        headers: this.getHeaders(credentials),
      });

      if (response.status === 404) {
        return null;
      }

      if (!response.ok) {
        const error = (await response.json()) as ZohoError;
        throw new ExternalServiceException('Zoho CRM', error.message || response.statusText);
      }

      const data = (await response.json()) as ZohoContactsResponse;
      const contact = data.data?.[0];

      if (!contact) {
        return null;
      }

      return {
        externalId: contact.id,
        name: this.formatName(contact.First_Name, contact.Last_Name),
        email: contact.Email || null,
        phone: contact.Phone || null,
        properties: contact,
        createdAt: new Date(contact.Created_Time || ''),
        updatedAt: new Date(contact.Modified_Time || ''),
      };
    } catch (error) {
      this.logger.error(`Failed to fetch Zoho CRM contact: ${error}`);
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
        data: [
          {
            First_Name: firstName,
            Last_Name: lastName || firstName,
            Email: contact.email,
            Phone: contact.phone,
            ...this.mapPropertiesToZoho(contact.properties),
          },
        ],
      };

      const response = await fetch(`${this.baseUrl}/Contacts`, {
        method: 'POST',
        headers: this.getHeaders(credentials),
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const error = (await response.json()) as ZohoError;
        throw new ExternalServiceException('Zoho CRM', error.message || response.statusText);
      }

      const data = (await response.json()) as ZohoCreateResponse;
      const createdContact = data.data?.[0];

      if (!createdContact || createdContact.code !== 'SUCCESS') {
        throw new ExternalServiceException('Zoho CRM', createdContact?.message || 'Failed to create contact');
      }

      this.logger.log(`Created contact in Zoho CRM: ${createdContact.details.id}`);

      return {
        externalId: createdContact.details.id,
        name: contact.name,
        email: contact.email,
        phone: contact.phone,
        properties: { id: createdContact.details.id },
        createdAt: new Date(),
        updatedAt: new Date(),
      };
    } catch (error) {
      this.logger.error(`Failed to push contact to Zoho CRM: ${error}`);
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
      const updateData: Record<string, unknown> = {
        id: externalId,
        ...this.mapPropertiesToZoho(contact.properties),
      };

      if (contact.name) {
        const nameParts = contact.name.split(' ');
        updateData.First_Name = nameParts[0] || '';
        updateData.Last_Name = nameParts.slice(1).join(' ') || '';
      }
      if (contact.email !== undefined) {
        updateData.Email = contact.email;
      }
      if (contact.phone !== undefined) {
        updateData.Phone = contact.phone;
      }

      const payload = {
        data: [updateData],
      };

      const response = await fetch(`${this.baseUrl}/Contacts`, {
        method: 'PUT',
        headers: this.getHeaders(credentials),
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const error = (await response.json()) as ZohoError;
        throw new ExternalServiceException('Zoho CRM', error.message || response.statusText);
      }

      const data = (await response.json()) as ZohoCreateResponse;
      const updatedContact = data.data?.[0];

      if (!updatedContact || updatedContact.code !== 'SUCCESS') {
        throw new ExternalServiceException('Zoho CRM', updatedContact?.message || 'Failed to update contact');
      }

      this.logger.log(`Updated contact in Zoho CRM: ${externalId}`);

      // Fetch the updated contact to return full data
      const fetchedContact = await this.getContact(credentials, externalId);
      if (fetchedContact) {
        return fetchedContact;
      }

      return {
        externalId,
        name: contact.name || 'Unknown',
        email: contact.email ?? null,
        phone: contact.phone ?? null,
        properties: updateData,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
    } catch (error) {
      this.logger.error(`Failed to update Zoho CRM contact: ${error}`);
      throw error;
    }
  }

  /**
   * Delete a contact from Zoho CRM
   */
  async deleteContact(credentials: CrmCredentials, externalId: string): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseUrl}/Contacts?ids=${externalId}`, {
        method: 'DELETE',
        headers: this.getHeaders(credentials),
      });

      if (!response.ok) {
        const error = (await response.json()) as ZohoError;
        throw new ExternalServiceException('Zoho CRM', error.message || response.statusText);
      }

      this.logger.log(`Deleted contact from Zoho CRM: ${externalId}`);
      return true;
    } catch (error) {
      this.logger.error(`Failed to delete Zoho CRM contact: ${error}`);
      throw error;
    }
  }

  /**
   * Fetch deals from Zoho CRM
   */
  async getDeals(credentials: CrmCredentials, since?: Date, limit = 100): Promise<ZohoDealData[]> {
    const deals: ZohoDealData[] = [];
    let page = 1;
    const perPage = Math.min(limit, 200);
    let hasMore = true;

    try {
      while (hasMore && deals.length < limit) {
        const params = new URLSearchParams({
          per_page: perPage.toString(),
          page: page.toString(),
        });

        if (since) {
          params.set('modified_since', since.toISOString());
        }

        const response = await fetch(`${this.baseUrl}/Deals?${params}`, {
          headers: this.getHeaders(credentials),
        });

        if (!response.ok) {
          const error = (await response.json()) as ZohoError;
          throw new ExternalServiceException('Zoho CRM', error.message || response.statusText);
        }

        const data = (await response.json()) as ZohoDealsResponse;

        if (!data.data || data.data.length === 0) {
          break;
        }

        for (const deal of data.data) {
          if (deals.length >= limit) break;

          deals.push({
            id: deal.id,
            name: deal.Deal_Name || 'Untitled Deal',
            amount: deal.Amount,
            stage: deal.Stage,
            contactId: deal.Contact_Name?.id,
            properties: deal,
          });
        }

        hasMore = data.info?.more_records || false;
        page++;
      }

      this.logger.log(`Fetched ${deals.length} deals from Zoho CRM`);
      return deals;
    } catch (error) {
      this.logger.error(`Failed to fetch Zoho CRM deals: ${error}`);
      throw error;
    }
  }

  /**
   * Create a deal in Zoho CRM
   */
  async createDeal(
    credentials: CrmCredentials,
    deal: {
      name: string;
      amount?: number;
      stage?: string;
      contactId?: string;
      properties?: Record<string, unknown>;
    },
  ): Promise<ZohoDealData> {
    try {
      const dealData: Record<string, unknown> = {
        Deal_Name: deal.name,
        ...this.mapPropertiesToZoho(deal.properties),
      };

      if (deal.amount !== undefined) {
        dealData.Amount = deal.amount;
      }
      if (deal.stage) {
        dealData.Stage = deal.stage;
      }
      if (deal.contactId) {
        dealData.Contact_Name = deal.contactId;
      }

      const payload = {
        data: [dealData],
      };

      const response = await fetch(`${this.baseUrl}/Deals`, {
        method: 'POST',
        headers: this.getHeaders(credentials),
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const error = (await response.json()) as ZohoError;
        throw new ExternalServiceException('Zoho CRM', error.message || response.statusText);
      }

      const data = (await response.json()) as ZohoCreateResponse;
      const createdDeal = data.data?.[0];

      if (!createdDeal || createdDeal.code !== 'SUCCESS') {
        throw new ExternalServiceException('Zoho CRM', createdDeal?.message || 'Failed to create deal');
      }

      this.logger.log(`Created deal in Zoho CRM: ${createdDeal.details.id}`);

      return {
        id: createdDeal.details.id,
        name: deal.name,
        amount: deal.amount,
        stage: deal.stage,
        contactId: deal.contactId,
        properties: { id: createdDeal.details.id },
      };
    } catch (error) {
      this.logger.error(`Failed to create deal in Zoho CRM: ${error}`);
      throw error;
    }
  }

  /**
   * Update a deal in Zoho CRM
   */
  async updateDeal(
    credentials: CrmCredentials,
    dealId: string,
    deal: Partial<{
      name: string;
      amount: number;
      stage: string;
      contactId: string;
      properties: Record<string, unknown>;
    }>,
  ): Promise<ZohoDealData> {
    try {
      const updateData: Record<string, unknown> = {
        id: dealId,
        ...this.mapPropertiesToZoho(deal.properties),
      };

      if (deal.name) {
        updateData.Deal_Name = deal.name;
      }
      if (deal.amount !== undefined) {
        updateData.Amount = deal.amount;
      }
      if (deal.stage) {
        updateData.Stage = deal.stage;
      }
      if (deal.contactId) {
        updateData.Contact_Name = deal.contactId;
      }

      const payload = {
        data: [updateData],
      };

      const response = await fetch(`${this.baseUrl}/Deals`, {
        method: 'PUT',
        headers: this.getHeaders(credentials),
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const error = (await response.json()) as ZohoError;
        throw new ExternalServiceException('Zoho CRM', error.message || response.statusText);
      }

      const data = (await response.json()) as ZohoCreateResponse;
      const updatedDeal = data.data?.[0];

      if (!updatedDeal || updatedDeal.code !== 'SUCCESS') {
        throw new ExternalServiceException('Zoho CRM', updatedDeal?.message || 'Failed to update deal');
      }

      this.logger.log(`Updated deal in Zoho CRM: ${dealId}`);

      return {
        id: dealId,
        name: deal.name || 'Unknown',
        amount: deal.amount,
        stage: deal.stage,
        contactId: deal.contactId,
        properties: updateData,
      };
    } catch (error) {
      this.logger.error(`Failed to update deal in Zoho CRM: ${error}`);
      throw error;
    }
  }

  /**
   * Handle incoming webhook from Zoho CRM
   */
  async webhookHandler(
    payload: ZohoWebhookPayload,
  ): Promise<{ success: boolean; event?: string; data?: Record<string, unknown> }> {
    try {
      const module = payload.module;
      const operation = payload.operation;
      const data = payload.data;

      this.logger.log(`Received Zoho CRM webhook: ${module} - ${operation}`);

      return {
        success: true,
        event: `${module}.${operation}`,
        data: data as Record<string, unknown>,
      };
    } catch (error) {
      this.logger.error(`Failed to process Zoho CRM webhook: ${error}`);
      return { success: false };
    }
  }

  async fetchAppointments(
    credentials: CrmCredentials,
    contactId?: string,
    since?: Date,
  ): Promise<CrmAppointment[]> {
    const appointments: CrmAppointment[] = [];

    try {
      const params = new URLSearchParams({
        per_page: '100',
      });

      if (since) {
        params.set('modified_since', since.toISOString());
      }

      const response = await fetch(`${this.baseUrl}/Events?${params}`, {
        headers: this.getHeaders(credentials),
      });

      if (!response.ok) {
        const error = (await response.json()) as ZohoError;
        throw new ExternalServiceException('Zoho CRM', error.message || response.statusText);
      }

      const data = (await response.json()) as ZohoEventsResponse;

      if (!data.data) {
        return appointments;
      }

      for (const event of data.data) {
        // Filter by contact if specified
        if (contactId && event.Who_Id?.id !== contactId) {
          continue;
        }

        appointments.push({
          externalId: event.id,
          contactId: event.Who_Id?.id || '',
          subject: event.Event_Title || 'Event',
          startTime: new Date(event.Start_DateTime || ''),
          endTime: new Date(event.End_DateTime || ''),
          properties: event,
        });
      }

      this.logger.log(`Fetched ${appointments.length} events from Zoho CRM`);
      return appointments;
    } catch (error) {
      this.logger.error(`Failed to fetch Zoho CRM events: ${error}`);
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
      const eventData: Record<string, unknown> = {
        Event_Title: appointment.subject,
        Start_DateTime: appointment.startTime.toISOString(),
        End_DateTime: appointment.endTime.toISOString(),
        ...this.mapPropertiesToZoho(appointment.properties),
      };

      if (appointment.contactId) {
        eventData.Who_Id = appointment.contactId;
      }

      const payload = {
        data: [eventData],
      };

      const response = await fetch(`${this.baseUrl}/Events`, {
        method: 'POST',
        headers: this.getHeaders(credentials),
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const error = (await response.json()) as ZohoError;
        throw new ExternalServiceException('Zoho CRM', error.message || response.statusText);
      }

      const data = (await response.json()) as ZohoCreateResponse;
      const createdEvent = data.data?.[0];

      if (!createdEvent || createdEvent.code !== 'SUCCESS') {
        throw new ExternalServiceException('Zoho CRM', createdEvent?.message || 'Failed to create event');
      }

      this.logger.log(`Created event in Zoho CRM: ${createdEvent.details.id}`);

      return {
        externalId: createdEvent.details.id,
        contactId: appointment.contactId,
        subject: appointment.subject,
        startTime: appointment.startTime,
        endTime: appointment.endTime,
        properties: { id: createdEvent.details.id },
      };
    } catch (error) {
      this.logger.error(`Failed to push appointment to Zoho CRM: ${error}`);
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
          errors.push(`Failed to sync events: ${err}`);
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

  private getHeaders(credentials: CrmCredentials): Record<string, string> {
    return {
      'Content-Type': 'application/json',
      Authorization: `Zoho-oauthtoken ${credentials.accessToken}`,
    };
  }

  private formatName(firstName?: string, lastName?: string): string {
    return [firstName, lastName].filter(Boolean).join(' ') || 'Unknown';
  }

  private mapPropertiesToZoho(properties?: Record<string, unknown>): Record<string, unknown> {
    if (!properties) return {};

    // Filter out Zoho system fields that shouldn't be overwritten
    const excludeFields = [
      'id',
      'Created_Time',
      'Modified_Time',
      'Created_By',
      'Modified_By',
      '$currency_symbol',
      '$editable',
    ];
    const mapped: Record<string, unknown> = {};

    for (const [key, value] of Object.entries(properties)) {
      if (!excludeFields.includes(key) && !key.startsWith('$')) {
        mapped[key] = value;
      }
    }

    return mapped;
  }
}
