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

interface PipedriveError {
  success: boolean;
  error?: string;
  error_info?: string;
}

interface PipedriveOrganization {
  id: number;
  name?: string;
}

interface PipedrivePhone {
  value: string;
  primary: boolean;
  label?: string;
}

interface PipedriveEmail {
  value: string;
  primary: boolean;
  label?: string;
}

interface PipedrivePerson {
  id: number;
  name?: string;
  first_name?: string;
  last_name?: string;
  email?: PipedriveEmail[];
  phone?: PipedrivePhone[];
  org_id?: PipedriveOrganization | number;
  add_time?: string;
  update_time?: string;
  [key: string]: unknown;
}

interface PipedrivePersonResponse {
  success: boolean;
  data?: PipedrivePerson;
}

interface PipedrivePersonsResponse {
  success: boolean;
  data?: PipedrivePerson[];
  additional_data?: {
    pagination?: {
      start?: number;
      limit?: number;
      more_items_in_collection?: boolean;
      next_start?: number;
    };
  };
}

interface PipedriveDeal {
  id: number;
  title?: string;
  value?: number;
  currency?: string;
  status?: string;
  stage_id?: number;
  person_id?: { value: number; name?: string } | number;
  org_id?: { value: number; name?: string } | number;
  add_time?: string;
  update_time?: string;
  [key: string]: unknown;
}

interface PipedriveDealResponse {
  success: boolean;
  data?: PipedriveDeal;
}

interface PipedriveDealsResponse {
  success: boolean;
  data?: PipedriveDeal[];
  additional_data?: {
    pagination?: {
      start?: number;
      limit?: number;
      more_items_in_collection?: boolean;
      next_start?: number;
    };
  };
}

interface PipedriveActivity {
  id: number;
  subject?: string;
  type?: string;
  due_date?: string;
  due_time?: string;
  duration?: string;
  person_id?: number;
  deal_id?: number;
  org_id?: number;
  add_time?: string;
  update_time?: string;
  done?: boolean;
  [key: string]: unknown;
}

interface PipedriveActivityResponse {
  success: boolean;
  data?: PipedriveActivity;
}

interface PipedriveActivitiesResponse {
  success: boolean;
  data?: PipedriveActivity[];
  additional_data?: {
    pagination?: {
      start?: number;
      limit?: number;
      more_items_in_collection?: boolean;
      next_start?: number;
    };
  };
}

interface PipedriveOAuthTokenResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  token_type: string;
  scope: string;
  api_domain: string;
  error?: string;
  error_description?: string;
}

interface PipedriveDealData {
  id?: string;
  name: string;
  value?: number;
  currency?: string;
  status?: string;
  stageId?: number;
  personId?: number;
  organizationId?: number;
  properties?: Record<string, unknown>;
}

interface PipedriveWebhookPayload {
  v: number;
  matches_filters?: { current?: unknown[] };
  meta?: {
    action?: string;
    object?: string;
    id?: number;
    company_id?: number;
    user_id?: number;
    host?: string;
    timestamp?: number;
    timestamp_micro?: number;
    permitted_user_ids?: number[];
    trans_pending?: boolean;
    is_bulk_update?: boolean;
    pipedrive_service_name?: string;
    change_source?: string;
    change_source_user_agent?: string;
    additional_meta?: unknown;
  };
  current?: Record<string, unknown>;
  previous?: Record<string, unknown>;
  event?: string;
  retry?: number;
}

/**
 * Pipedrive CRM Adapter
 *
 * Implements CRM sync operations for Pipedrive using their REST API
 *
 * Required credentials:
 * - accessToken: OAuth access token
 * - apiDomain: Pipedrive API domain (e.g., https://company.pipedrive.com)
 *
 * Environment variables:
 * - PIPEDRIVE_CLIENT_ID: OAuth client ID
 * - PIPEDRIVE_CLIENT_SECRET: OAuth client secret
 * - PIPEDRIVE_REDIRECT_URI: OAuth redirect URI
 */
@Injectable()
export class PipedriveAdapter implements CrmAdapter {
  private readonly logger = new Logger(PipedriveAdapter.name);
  readonly provider = 'pipedrive';
  private readonly oauthUrl = 'https://oauth.pipedrive.com';

  constructor(private readonly configService: ConfigService) {}

  /**
   * Generate OAuth URL for Pipedrive authorization
   */
  getAuthUrl(state?: string): string {
    const clientId = this.configService.get<string>('PIPEDRIVE_CLIENT_ID');
    const redirectUri = this.configService.get<string>('PIPEDRIVE_REDIRECT_URI');

    const params = new URLSearchParams({
      client_id: clientId || '',
      redirect_uri: redirectUri || '',
      response_type: 'code',
    });

    if (state) {
      params.set('state', state);
    }

    return `${this.oauthUrl}/oauth/authorize?${params.toString()}`;
  }

  /**
   * Handle OAuth callback and exchange code for tokens
   */
  async handleOAuthCallback(code: string): Promise<{
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
    apiDomain: string;
  }> {
    const clientId = this.configService.get<string>('PIPEDRIVE_CLIENT_ID');
    const clientSecret = this.configService.get<string>('PIPEDRIVE_CLIENT_SECRET');
    const redirectUri = this.configService.get<string>('PIPEDRIVE_REDIRECT_URI');

    try {
      const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');

      const params = new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri || '',
      });

      const response = await fetch(`${this.oauthUrl}/oauth/token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Authorization: `Basic ${basicAuth}`,
        },
        body: params.toString(),
      });

      const data = (await response.json()) as PipedriveOAuthTokenResponse;

      if (data.error) {
        throw new ExternalServiceException('Pipedrive', `OAuth error: ${data.error_description || data.error}`);
      }

      this.logger.log('Successfully exchanged OAuth code for tokens');

      return {
        accessToken: data.access_token,
        refreshToken: data.refresh_token,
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
    refreshToken: string;
    expiresIn: number;
  }> {
    const clientId = this.configService.get<string>('PIPEDRIVE_CLIENT_ID');
    const clientSecret = this.configService.get<string>('PIPEDRIVE_CLIENT_SECRET');

    try {
      const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');

      const params = new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
      });

      const response = await fetch(`${this.oauthUrl}/oauth/token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Authorization: `Basic ${basicAuth}`,
        },
        body: params.toString(),
      });

      const data = (await response.json()) as PipedriveOAuthTokenResponse;

      if (data.error) {
        throw new ExternalServiceException('Pipedrive', `Token refresh error: ${data.error_description || data.error}`);
      }

      this.logger.log('Successfully refreshed access token');

      return {
        accessToken: data.access_token,
        refreshToken: data.refresh_token,
        expiresIn: data.expires_in,
      };
    } catch (error) {
      this.logger.error(`Failed to refresh access token: ${error}`);
      throw error;
    }
  }

  private getApiBaseUrl(credentials: CrmCredentials): string {
    // Use instanceUrl for the API domain if provided
    return credentials.instanceUrl || 'https://api.pipedrive.com';
  }

  async testConnection(
    credentials: CrmCredentials,
  ): Promise<{ success: boolean; message: string }> {
    try {
      const baseUrl = this.getApiBaseUrl(credentials);
      const response = await fetch(`${baseUrl}/v1/users/me`, {
        headers: this.getHeaders(credentials),
      });

      if (response.ok) {
        return { success: true, message: 'Successfully connected to Pipedrive' };
      }

      const error = (await response.json()) as PipedriveError;
      return {
        success: false,
        message: `Pipedrive connection failed: ${error.error || response.statusText}`,
      };
    } catch (error) {
      return {
        success: false,
        message: `Pipedrive connection error: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }

  async fetchContacts(
    credentials: CrmCredentials,
    since?: Date,
    limit = 100,
  ): Promise<CrmContact[]> {
    const contacts: CrmContact[] = [];
    let start = 0;
    const perPage = Math.min(limit, 500);
    let hasMore = true;
    const baseUrl = this.getApiBaseUrl(credentials);

    try {
      while (hasMore && contacts.length < limit) {
        const params = new URLSearchParams({
          start: start.toString(),
          limit: perPage.toString(),
        });

        if (since) {
          // Pipedrive uses Unix timestamp for filtering
          params.set('since_timestamp', Math.floor(since.getTime() / 1000).toString());
        }

        const response = await fetch(`${baseUrl}/v1/persons?${params}`, {
          headers: this.getHeaders(credentials),
        });

        if (!response.ok) {
          const error = (await response.json()) as PipedriveError;
          throw new ExternalServiceException('Pipedrive', error.error || response.statusText);
        }

        const data = (await response.json()) as PipedrivePersonsResponse;

        if (!data.success || !data.data || data.data.length === 0) {
          break;
        }

        for (const person of data.data) {
          if (contacts.length >= limit) break;

          const primaryEmail =
            person.email?.find((e) => e.primary)?.value || person.email?.[0]?.value || null;
          const primaryPhone =
            person.phone?.find((p) => p.primary)?.value || person.phone?.[0]?.value || null;

          contacts.push({
            externalId: person.id.toString(),
            name: person.name || this.formatName(person.first_name, person.last_name),
            email: primaryEmail,
            phone: primaryPhone,
            properties: person,
            createdAt: new Date(person.add_time || ''),
            updatedAt: new Date(person.update_time || ''),
          });
        }

        hasMore = data.additional_data?.pagination?.more_items_in_collection || false;
        start = data.additional_data?.pagination?.next_start || start + perPage;
      }

      this.logger.log(`Fetched ${contacts.length} contacts from Pipedrive`);
      return contacts;
    } catch (error) {
      this.logger.error(`Failed to fetch Pipedrive contacts: ${error}`);
      throw error;
    }
  }

  /**
   * Fetch a single contact by ID
   */
  async getContact(credentials: CrmCredentials, contactId: string): Promise<CrmContact | null> {
    const baseUrl = this.getApiBaseUrl(credentials);

    try {
      const response = await fetch(`${baseUrl}/v1/persons/${contactId}`, {
        headers: this.getHeaders(credentials),
      });

      if (response.status === 404) {
        return null;
      }

      if (!response.ok) {
        const error = (await response.json()) as PipedriveError;
        throw new ExternalServiceException('Pipedrive', error.error || response.statusText);
      }

      const data = (await response.json()) as PipedrivePersonResponse;

      if (!data.success || !data.data) {
        return null;
      }

      const person = data.data;
      const primaryEmail =
        person.email?.find((e) => e.primary)?.value || person.email?.[0]?.value || null;
      const primaryPhone =
        person.phone?.find((p) => p.primary)?.value || person.phone?.[0]?.value || null;

      return {
        externalId: person.id.toString(),
        name: person.name || this.formatName(person.first_name, person.last_name),
        email: primaryEmail,
        phone: primaryPhone,
        properties: person,
        createdAt: new Date(person.add_time || ''),
        updatedAt: new Date(person.update_time || ''),
      };
    } catch (error) {
      this.logger.error(`Failed to fetch Pipedrive contact: ${error}`);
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
    const baseUrl = this.getApiBaseUrl(credentials);

    try {
      const payload: Record<string, unknown> = {
        name: contact.name,
        ...this.mapPropertiesToPipedrive(contact.properties),
      };

      if (contact.email) {
        payload.email = [{ value: contact.email, primary: true, label: 'work' }];
      }
      if (contact.phone) {
        payload.phone = [{ value: contact.phone, primary: true, label: 'work' }];
      }

      const response = await fetch(`${baseUrl}/v1/persons`, {
        method: 'POST',
        headers: this.getHeaders(credentials),
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const error = (await response.json()) as PipedriveError;
        throw new ExternalServiceException('Pipedrive', error.error || response.statusText);
      }

      const data = (await response.json()) as PipedrivePersonResponse;

      if (!data.success || !data.data) {
        throw new ExternalServiceException('Pipedrive', 'Failed to create contact');
      }

      const person = data.data;

      this.logger.log(`Created contact in Pipedrive: ${person.id}`);

      return {
        externalId: person.id.toString(),
        name: contact.name,
        email: contact.email,
        phone: contact.phone,
        properties: person,
        createdAt: new Date(person.add_time || ''),
        updatedAt: new Date(person.update_time || ''),
      };
    } catch (error) {
      this.logger.error(`Failed to push contact to Pipedrive: ${error}`);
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
    const baseUrl = this.getApiBaseUrl(credentials);

    try {
      const payload: Record<string, unknown> = {
        ...this.mapPropertiesToPipedrive(contact.properties),
      };

      if (contact.name) {
        payload.name = contact.name;
      }
      if (contact.email !== undefined) {
        payload.email = contact.email
          ? [{ value: contact.email, primary: true, label: 'work' }]
          : [];
      }
      if (contact.phone !== undefined) {
        payload.phone = contact.phone
          ? [{ value: contact.phone, primary: true, label: 'work' }]
          : [];
      }

      const response = await fetch(`${baseUrl}/v1/persons/${externalId}`, {
        method: 'PUT',
        headers: this.getHeaders(credentials),
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const error = (await response.json()) as PipedriveError;
        throw new ExternalServiceException('Pipedrive', error.error || response.statusText);
      }

      const data = (await response.json()) as PipedrivePersonResponse;

      if (!data.success || !data.data) {
        throw new ExternalServiceException('Pipedrive', 'Failed to update contact');
      }

      const person = data.data;
      const primaryEmail =
        person.email?.find((e) => e.primary)?.value || person.email?.[0]?.value || null;
      const primaryPhone =
        person.phone?.find((p) => p.primary)?.value || person.phone?.[0]?.value || null;

      this.logger.log(`Updated contact in Pipedrive: ${externalId}`);

      return {
        externalId: person.id.toString(),
        name: person.name || 'Unknown',
        email: primaryEmail,
        phone: primaryPhone,
        properties: person,
        createdAt: new Date(person.add_time || ''),
        updatedAt: new Date(person.update_time || ''),
      };
    } catch (error) {
      this.logger.error(`Failed to update Pipedrive contact: ${error}`);
      throw error;
    }
  }

  /**
   * Delete a contact from Pipedrive
   */
  async deleteContact(credentials: CrmCredentials, externalId: string): Promise<boolean> {
    const baseUrl = this.getApiBaseUrl(credentials);

    try {
      const response = await fetch(`${baseUrl}/v1/persons/${externalId}`, {
        method: 'DELETE',
        headers: this.getHeaders(credentials),
      });

      if (!response.ok) {
        const error = (await response.json()) as PipedriveError;
        throw new ExternalServiceException('Pipedrive', error.error || response.statusText);
      }

      this.logger.log(`Deleted contact from Pipedrive: ${externalId}`);
      return true;
    } catch (error) {
      this.logger.error(`Failed to delete Pipedrive contact: ${error}`);
      throw error;
    }
  }

  /**
   * Fetch deals from Pipedrive
   */
  async getDeals(
    credentials: CrmCredentials,
    since?: Date,
    limit = 100,
  ): Promise<PipedriveDealData[]> {
    const deals: PipedriveDealData[] = [];
    let start = 0;
    const perPage = Math.min(limit, 500);
    let hasMore = true;
    const baseUrl = this.getApiBaseUrl(credentials);

    try {
      while (hasMore && deals.length < limit) {
        const params = new URLSearchParams({
          start: start.toString(),
          limit: perPage.toString(),
        });

        if (since) {
          params.set('since_timestamp', Math.floor(since.getTime() / 1000).toString());
        }

        const response = await fetch(`${baseUrl}/v1/deals?${params}`, {
          headers: this.getHeaders(credentials),
        });

        if (!response.ok) {
          const error = (await response.json()) as PipedriveError;
          throw new ExternalServiceException('Pipedrive', error.error || response.statusText);
        }

        const data = (await response.json()) as PipedriveDealsResponse;

        if (!data.success || !data.data || data.data.length === 0) {
          break;
        }

        for (const deal of data.data) {
          if (deals.length >= limit) break;

          const personId =
            typeof deal.person_id === 'object' ? deal.person_id?.value : deal.person_id;
          const orgId = typeof deal.org_id === 'object' ? deal.org_id?.value : deal.org_id;

          deals.push({
            id: deal.id.toString(),
            name: deal.title || 'Untitled Deal',
            value: deal.value,
            currency: deal.currency,
            status: deal.status,
            stageId: deal.stage_id,
            personId: personId,
            organizationId: orgId,
            properties: deal,
          });
        }

        hasMore = data.additional_data?.pagination?.more_items_in_collection || false;
        start = data.additional_data?.pagination?.next_start || start + perPage;
      }

      this.logger.log(`Fetched ${deals.length} deals from Pipedrive`);
      return deals;
    } catch (error) {
      this.logger.error(`Failed to fetch Pipedrive deals: ${error}`);
      throw error;
    }
  }

  /**
   * Create a deal in Pipedrive
   */
  async createDeal(
    credentials: CrmCredentials,
    deal: {
      name: string;
      value?: number;
      currency?: string;
      status?: string;
      stageId?: number;
      personId?: number;
      organizationId?: number;
      properties?: Record<string, unknown>;
    },
  ): Promise<PipedriveDealData> {
    const baseUrl = this.getApiBaseUrl(credentials);

    try {
      const payload: Record<string, unknown> = {
        title: deal.name,
        ...this.mapPropertiesToPipedrive(deal.properties),
      };

      if (deal.value !== undefined) {
        payload.value = deal.value;
      }
      if (deal.currency) {
        payload.currency = deal.currency;
      }
      if (deal.status) {
        payload.status = deal.status;
      }
      if (deal.stageId !== undefined) {
        payload.stage_id = deal.stageId;
      }
      if (deal.personId !== undefined) {
        payload.person_id = deal.personId;
      }
      if (deal.organizationId !== undefined) {
        payload.org_id = deal.organizationId;
      }

      const response = await fetch(`${baseUrl}/v1/deals`, {
        method: 'POST',
        headers: this.getHeaders(credentials),
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const error = (await response.json()) as PipedriveError;
        throw new ExternalServiceException('Pipedrive', error.error || response.statusText);
      }

      const data = (await response.json()) as PipedriveDealResponse;

      if (!data.success || !data.data) {
        throw new ExternalServiceException('Pipedrive', 'Failed to create deal');
      }

      const createdDeal = data.data;

      this.logger.log(`Created deal in Pipedrive: ${createdDeal.id}`);

      return {
        id: createdDeal.id.toString(),
        name: createdDeal.title || deal.name,
        value: createdDeal.value,
        currency: createdDeal.currency,
        status: createdDeal.status,
        stageId: createdDeal.stage_id,
        properties: createdDeal,
      };
    } catch (error) {
      this.logger.error(`Failed to create deal in Pipedrive: ${error}`);
      throw error;
    }
  }

  /**
   * Update a deal in Pipedrive
   */
  async updateDeal(
    credentials: CrmCredentials,
    dealId: string,
    deal: Partial<{
      name: string;
      value: number;
      currency: string;
      status: string;
      stageId: number;
      personId: number;
      organizationId: number;
      properties: Record<string, unknown>;
    }>,
  ): Promise<PipedriveDealData> {
    const baseUrl = this.getApiBaseUrl(credentials);

    try {
      const payload: Record<string, unknown> = {
        ...this.mapPropertiesToPipedrive(deal.properties),
      };

      if (deal.name) {
        payload.title = deal.name;
      }
      if (deal.value !== undefined) {
        payload.value = deal.value;
      }
      if (deal.currency) {
        payload.currency = deal.currency;
      }
      if (deal.status) {
        payload.status = deal.status;
      }
      if (deal.stageId !== undefined) {
        payload.stage_id = deal.stageId;
      }
      if (deal.personId !== undefined) {
        payload.person_id = deal.personId;
      }
      if (deal.organizationId !== undefined) {
        payload.org_id = deal.organizationId;
      }

      const response = await fetch(`${baseUrl}/v1/deals/${dealId}`, {
        method: 'PUT',
        headers: this.getHeaders(credentials),
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const error = (await response.json()) as PipedriveError;
        throw new ExternalServiceException('Pipedrive', error.error || response.statusText);
      }

      const data = (await response.json()) as PipedriveDealResponse;

      if (!data.success || !data.data) {
        throw new ExternalServiceException('Pipedrive', 'Failed to update deal');
      }

      const updatedDeal = data.data;

      this.logger.log(`Updated deal in Pipedrive: ${dealId}`);

      return {
        id: updatedDeal.id.toString(),
        name: updatedDeal.title || 'Unknown',
        value: updatedDeal.value,
        currency: updatedDeal.currency,
        status: updatedDeal.status,
        stageId: updatedDeal.stage_id,
        properties: updatedDeal,
      };
    } catch (error) {
      this.logger.error(`Failed to update deal in Pipedrive: ${error}`);
      throw error;
    }
  }

  /**
   * Handle incoming webhook from Pipedrive
   */
  async webhookHandler(
    payload: PipedriveWebhookPayload,
  ): Promise<{ success: boolean; event?: string; data?: Record<string, unknown> }> {
    try {
      const meta = payload.meta;
      const event = payload.event || `${meta?.object}.${meta?.action}`;
      const current = payload.current;

      this.logger.log(`Received Pipedrive webhook: ${event}`);

      return {
        success: true,
        event,
        data: current,
      };
    } catch (error) {
      this.logger.error(`Failed to process Pipedrive webhook: ${error}`);
      return { success: false };
    }
  }

  async fetchAppointments(
    credentials: CrmCredentials,
    contactId?: string,
    since?: Date,
  ): Promise<CrmAppointment[]> {
    const appointments: CrmAppointment[] = [];
    let start = 0;
    const perPage = 100;
    let hasMore = true;
    const baseUrl = this.getApiBaseUrl(credentials);

    try {
      while (hasMore && appointments.length < 500) {
        const params = new URLSearchParams({
          start: start.toString(),
          limit: perPage.toString(),
          done: '0', // Only fetch non-completed activities
        });

        if (contactId) {
          params.set('person_id', contactId);
        }

        if (since) {
          // Pipedrive activities use date format YYYY-MM-DD
          const sinceDate = since.toISOString().split('T')[0];
          params.set('start_date', sinceDate);
        }

        const response = await fetch(`${baseUrl}/v1/activities?${params}`, {
          headers: this.getHeaders(credentials),
        });

        if (!response.ok) {
          const error = (await response.json()) as PipedriveError;
          throw new ExternalServiceException('Pipedrive', error.error || response.statusText);
        }

        const data = (await response.json()) as PipedriveActivitiesResponse;

        if (!data.success || !data.data || data.data.length === 0) {
          break;
        }

        for (const activity of data.data) {
          // Parse duration to calculate end time (format: "HH:MM:SS")
          let endTime = new Date(`${activity.due_date}T${activity.due_time || '00:00'}:00`);
          const startTime = new Date(`${activity.due_date}T${activity.due_time || '00:00'}:00`);

          if (activity.duration) {
            const [hours, minutes] = activity.duration.split(':').map(Number);
            endTime = new Date(startTime.getTime() + (hours * 60 + minutes) * 60000);
          } else {
            // Default 1 hour duration
            endTime = new Date(startTime.getTime() + 60 * 60000);
          }

          appointments.push({
            externalId: activity.id.toString(),
            contactId: activity.person_id?.toString() || '',
            subject: activity.subject || 'Activity',
            startTime,
            endTime,
            properties: activity,
          });
        }

        hasMore = data.additional_data?.pagination?.more_items_in_collection || false;
        start = data.additional_data?.pagination?.next_start || start + perPage;
      }

      this.logger.log(`Fetched ${appointments.length} activities from Pipedrive`);
      return appointments;
    } catch (error) {
      this.logger.error(`Failed to fetch Pipedrive activities: ${error}`);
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
    const baseUrl = this.getApiBaseUrl(credentials);

    try {
      // Calculate duration in HH:MM format
      const durationMs = appointment.endTime.getTime() - appointment.startTime.getTime();
      const durationMinutes = Math.floor(durationMs / 60000);
      const hours = Math.floor(durationMinutes / 60);
      const minutes = durationMinutes % 60;
      const duration = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;

      const payload: Record<string, unknown> = {
        subject: appointment.subject,
        due_date: appointment.startTime.toISOString().split('T')[0],
        due_time: appointment.startTime.toISOString().split('T')[1].substring(0, 5),
        duration,
        type: 'meeting',
        ...this.mapPropertiesToPipedrive(appointment.properties),
      };

      if (appointment.contactId) {
        payload.person_id = parseInt(appointment.contactId, 10);
      }

      const response = await fetch(`${baseUrl}/v1/activities`, {
        method: 'POST',
        headers: this.getHeaders(credentials),
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const error = (await response.json()) as PipedriveError;
        throw new ExternalServiceException('Pipedrive', error.error || response.statusText);
      }

      const data = (await response.json()) as PipedriveActivityResponse;

      if (!data.success || !data.data) {
        throw new ExternalServiceException('Pipedrive', 'Failed to create activity');
      }

      const activity = data.data;

      this.logger.log(`Created activity in Pipedrive: ${activity.id}`);

      return {
        externalId: activity.id.toString(),
        contactId: appointment.contactId,
        subject: appointment.subject,
        startTime: appointment.startTime,
        endTime: appointment.endTime,
        properties: activity,
      };
    } catch (error) {
      this.logger.error(`Failed to push appointment to Pipedrive: ${error}`);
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
          errors.push(`Failed to sync activities: ${err}`);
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
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    // Support both OAuth token and API key authentication
    if (credentials.accessToken) {
      headers['Authorization'] = `Bearer ${credentials.accessToken}`;
    } else if (credentials.apiKey) {
      // API key is passed as a query parameter, but we can also use it in headers
      headers['Authorization'] = `Bearer ${credentials.apiKey}`;
    }

    return headers;
  }

  private formatName(firstName?: string, lastName?: string): string {
    return [firstName, lastName].filter(Boolean).join(' ') || 'Unknown';
  }

  private mapPropertiesToPipedrive(properties?: Record<string, unknown>): Record<string, unknown> {
    if (!properties) return {};

    // Filter out Pipedrive system fields that shouldn't be overwritten
    const excludeFields = [
      'id',
      'add_time',
      'update_time',
      'creator_user_id',
      'owner_id',
      'org_id',
      'person_id',
      'stage_id',
      'pipeline_id',
    ];
    const mapped: Record<string, unknown> = {};

    for (const [key, value] of Object.entries(properties)) {
      if (!excludeFields.includes(key)) {
        mapped[key] = value;
      }
    }

    return mapped;
  }
}
