import { Injectable, Logger } from '@nestjs/common';
import {
  CrmAdapter,
  CrmCredentials,
  CrmContact,
  CrmAppointment,
  SyncResult,
} from './crm-adapter.interface.js';
import { ExternalServiceException } from '../../common/exceptions/business.exception.js';

interface SalesforceError {
  message?: string;
  errorCode?: string;
}

interface SalesforceContact {
  Id: string;
  Name?: string;
  Email?: string;
  Phone?: string;
  CreatedDate: string;
  LastModifiedDate: string;
  [key: string]: unknown;
}

interface SalesforceQueryResponse<T> {
  records: T[];
  totalSize: number;
  done: boolean;
  nextRecordsUrl?: string;
}

interface SalesforceCreateResponse {
  id: string;
  success: boolean;
}

interface SalesforceEvent {
  Id: string;
  Subject?: string;
  WhoId?: string;
  StartDateTime: string;
  EndDateTime: string;
  CreatedDate: string;
  [key: string]: unknown;
}

interface SalesforceTokenResponse {
  access_token: string;
  instance_url: string;
  token_type: string;
  issued_at: string;
  refresh_token?: string;
}

interface RateLimitInfo {
  retryAfter: number;
  remaining: number;
}

/**
 * Custom error class for Salesforce rate limit errors
 */
export class SalesforceRateLimitError extends Error {
  constructor(
    message: string,
    public readonly retryAfter: number,
  ) {
    super(message);
    this.name = 'SalesforceRateLimitError';
  }
}

/**
 * Custom error class for Salesforce authentication errors
 */
export class SalesforceAuthError extends Error {
  constructor(
    message: string,
    public readonly isTokenExpired: boolean = false,
  ) {
    super(message);
    this.name = 'SalesforceAuthError';
  }
}

/**
 * Salesforce CRM Adapter
 *
 * Implements CRM sync operations for Salesforce using their REST API
 *
 * Required credentials:
 * - accessToken: OAuth access token
 * - instanceUrl: Salesforce instance URL (e.g., https://yourorg.salesforce.com)
 * - refreshToken: (optional) OAuth refresh token for automatic token refresh
 * - clientId: (optional) OAuth client ID for token refresh
 * - clientSecret: (optional) OAuth client secret for token refresh
 */
@Injectable()
export class SalesforceAdapter implements CrmAdapter {
  private readonly logger = new Logger(SalesforceAdapter.name);
  readonly provider = 'salesforce';
  private readonly apiVersion = 'v59.0';
  private readonly maxRetries = 3;
  private readonly baseRetryDelay = 1000; // 1 second
  private readonly tokenEndpoint = 'https://login.salesforce.com/services/oauth2/token';

  // Cache for refreshed tokens (in-memory, per instance)
  private tokenCache: Map<string, { accessToken: string; expiresAt: number }> = new Map();

  async testConnection(
    credentials: CrmCredentials,
  ): Promise<{ success: boolean; message: string }> {
    if (!credentials.instanceUrl) {
      return { success: false, message: 'Salesforce instance URL is required' };
    }

    try {
      const response = await fetch(
        `${credentials.instanceUrl}/services/data/${this.apiVersion}/sobjects/Contact/describe`,
        { headers: this.getHeaders(credentials) },
      );

      if (response.ok) {
        return { success: true, message: 'Successfully connected to Salesforce' };
      }

      const error = (await response.json()) as SalesforceError[];
      return {
        success: false,
        message: `Salesforce connection failed: ${error[0]?.message || response.statusText}`,
      };
    } catch (error) {
      return {
        success: false,
        message: `Salesforce connection error: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }

  async fetchContacts(
    credentials: CrmCredentials,
    since?: Date,
    limit = 100,
  ): Promise<CrmContact[]> {
    const contacts: CrmContact[] = [];

    try {
      let query = `SELECT Id, Name, Email, Phone, CreatedDate, LastModifiedDate FROM Contact`;

      if (since) {
        const sinceDate = since.toISOString();
        query += ` WHERE LastModifiedDate >= ${sinceDate}`;
      }

      query += ` ORDER BY LastModifiedDate DESC LIMIT ${limit}`;

      const encodedQuery = encodeURIComponent(query);
      const response = await this.executeWithRetry(credentials, () =>
        fetch(
          `${credentials.instanceUrl}/services/data/${this.apiVersion}/query?q=${encodedQuery}`,
          { headers: this.getHeaders(credentials) },
        ),
      );

      if (!response.ok) {
        const error = (await response.json()) as SalesforceError[];
        throw new ExternalServiceException('Salesforce', error[0]?.message || response.statusText);
      }

      const data = (await response.json()) as SalesforceQueryResponse<SalesforceContact>;

      for (const record of data.records || []) {
        contacts.push({
          externalId: record.Id,
          name: record.Name || 'Unknown',
          email: record.Email || null,
          phone: record.Phone || null,
          properties: record,
          createdAt: new Date(record.CreatedDate),
          updatedAt: new Date(record.LastModifiedDate),
        });
      }

      this.logger.log(`Fetched ${contacts.length} contacts from Salesforce`);
      return contacts;
    } catch (error) {
      this.logger.error(`Failed to fetch Salesforce contacts: ${error}`);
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
      const lastName = nameParts.slice(1).join(' ') || contact.name;

      const payload = {
        FirstName: firstName,
        LastName: lastName,
        Email: contact.email,
        Phone: contact.phone,
        ...this.mapPropertiesToSalesforce(contact.properties),
      };

      const response = await this.executeWithRetry(credentials, () =>
        fetch(`${credentials.instanceUrl}/services/data/${this.apiVersion}/sobjects/Contact`, {
          method: 'POST',
          headers: this.getHeaders(credentials),
          body: JSON.stringify(payload),
        }),
      );

      if (!response.ok) {
        const error = (await response.json()) as SalesforceError[];
        throw new ExternalServiceException('Salesforce', error[0]?.message || response.statusText);
      }

      const data = (await response.json()) as SalesforceCreateResponse;

      this.logger.log(`Created contact in Salesforce: ${data.id}`);
      return {
        externalId: data.id,
        name: contact.name,
        email: contact.email,
        phone: contact.phone,
        properties: { Id: data.id, ...payload },
        createdAt: new Date(),
        updatedAt: new Date(),
      };
    } catch (error) {
      this.logger.error(`Failed to push contact to Salesforce: ${error}`);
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
      const payload: Record<string, unknown> = {};

      if (contact.name) {
        const nameParts = contact.name.split(' ');
        payload.FirstName = nameParts[0] || '';
        payload.LastName = nameParts.slice(1).join(' ') || contact.name;
      }
      if (contact.email !== undefined) {
        payload.Email = contact.email;
      }
      if (contact.phone !== undefined) {
        payload.Phone = contact.phone;
      }
      if (contact.properties) {
        Object.assign(payload, this.mapPropertiesToSalesforce(contact.properties));
      }

      const response = await this.executeWithRetry(credentials, () =>
        fetch(
          `${credentials.instanceUrl}/services/data/${this.apiVersion}/sobjects/Contact/${externalId}`,
          {
            method: 'PATCH',
            headers: this.getHeaders(credentials),
            body: JSON.stringify(payload),
          },
        ),
      );

      if (!response.ok && response.status !== 204) {
        const error = (await response.json()) as SalesforceError[];
        throw new ExternalServiceException('Salesforce', error[0]?.message || response.statusText);
      }

      // Fetch the updated contact
      const getResponse = await this.executeWithRetry(credentials, () =>
        fetch(
          `${credentials.instanceUrl}/services/data/${this.apiVersion}/sobjects/Contact/${externalId}`,
          { headers: this.getHeaders(credentials) },
        ),
      );

      if (!getResponse.ok) {
        throw new ExternalServiceException('Salesforce', 'Failed to fetch updated contact');
      }

      const record = (await getResponse.json()) as SalesforceContact;

      this.logger.log(`Updated contact in Salesforce: ${externalId}`);
      return {
        externalId: record.Id,
        name: record.Name || 'Unknown',
        email: record.Email || null,
        phone: record.Phone || null,
        properties: record,
        createdAt: new Date(record.CreatedDate),
        updatedAt: new Date(record.LastModifiedDate),
      };
    } catch (error) {
      this.logger.error(`Failed to update Salesforce contact: ${error}`);
      throw error;
    }
  }

  async fetchAppointments(
    credentials: CrmCredentials,
    contactId?: string,
    since?: Date,
  ): Promise<CrmAppointment[]> {
    const appointments: CrmAppointment[] = [];

    try {
      let query = `SELECT Id, Subject, WhoId, StartDateTime, EndDateTime, CreatedDate FROM Event`;
      const conditions: string[] = [];

      if (contactId) {
        conditions.push(`WhoId = '${contactId}'`);
      }

      if (since) {
        conditions.push(`StartDateTime >= ${since.toISOString()}`);
      }

      if (conditions.length > 0) {
        query += ` WHERE ${conditions.join(' AND ')}`;
      }

      query += ` ORDER BY StartDateTime DESC LIMIT 100`;

      const encodedQuery = encodeURIComponent(query);
      const response = await this.executeWithRetry(credentials, () =>
        fetch(
          `${credentials.instanceUrl}/services/data/${this.apiVersion}/query?q=${encodedQuery}`,
          { headers: this.getHeaders(credentials) },
        ),
      );

      if (!response.ok) {
        const error = (await response.json()) as SalesforceError[];
        throw new ExternalServiceException('Salesforce', error[0]?.message || response.statusText);
      }

      const data = (await response.json()) as SalesforceQueryResponse<SalesforceEvent>;

      for (const record of data.records || []) {
        appointments.push({
          externalId: record.Id,
          contactId: record.WhoId || '',
          subject: record.Subject || 'Event',
          startTime: new Date(record.StartDateTime),
          endTime: new Date(record.EndDateTime),
          properties: record,
        });
      }

      this.logger.log(`Fetched ${appointments.length} events from Salesforce`);
      return appointments;
    } catch (error) {
      this.logger.error(`Failed to fetch Salesforce events: ${error}`);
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
        Subject: appointment.subject,
        WhoId: appointment.contactId,
        StartDateTime: appointment.startTime.toISOString(),
        EndDateTime: appointment.endTime.toISOString(),
        ...this.mapPropertiesToSalesforce(appointment.properties),
      };

      const response = await this.executeWithRetry(credentials, () =>
        fetch(`${credentials.instanceUrl}/services/data/${this.apiVersion}/sobjects/Event`, {
          method: 'POST',
          headers: this.getHeaders(credentials),
          body: JSON.stringify(payload),
        }),
      );

      if (!response.ok) {
        const error = (await response.json()) as SalesforceError[];
        throw new ExternalServiceException('Salesforce', error[0]?.message || response.statusText);
      }

      const data = (await response.json()) as SalesforceCreateResponse;

      this.logger.log(`Created event in Salesforce: ${data.id}`);
      return {
        externalId: data.id,
        contactId: appointment.contactId,
        subject: appointment.subject,
        startTime: appointment.startTime,
        endTime: appointment.endTime,
        properties: { Id: data.id, ...payload },
      };
    } catch (error) {
      this.logger.error(`Failed to push appointment to Salesforce: ${error}`);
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

  /**
   * Sync multiple contacts to Salesforce in batch
   * Handles rate limits and retries automatically
   */
  async syncContacts(
    credentials: CrmCredentials,
    contacts: Array<{
      name: string;
      email: string | null;
      phone: string | null;
      properties?: Record<string, unknown>;
      externalId?: string; // If provided, updates existing contact
    }>,
  ): Promise<{ created: CrmContact[]; updated: CrmContact[]; errors: string[] }> {
    const created: CrmContact[] = [];
    const updated: CrmContact[] = [];
    const errors: string[] = [];

    for (const contact of contacts) {
      try {
        if (contact.externalId) {
          // Update existing contact
          const updatedContact = await this.updateContact(credentials, contact.externalId, {
            name: contact.name,
            email: contact.email,
            phone: contact.phone,
            properties: contact.properties,
          });
          updated.push(updatedContact);
        } else {
          // Create new contact
          const newContact = await this.pushContact(credentials, contact);
          created.push(newContact);
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        errors.push(`Failed to sync contact ${contact.email || contact.name}: ${errorMessage}`);
        this.logger.error(`Contact sync error: ${errorMessage}`);
      }
    }

    this.logger.log(
      `Synced contacts - Created: ${created.length}, Updated: ${updated.length}, Errors: ${errors.length}`,
    );
    return { created, updated, errors };
  }

  /**
   * Delete a contact from Salesforce
   */
  async deleteContact(
    credentials: CrmCredentials,
    externalId: string,
  ): Promise<{ success: boolean; message: string }> {
    try {
      const response = await this.executeWithRetry(credentials, () =>
        fetch(
          `${credentials.instanceUrl}/services/data/${this.apiVersion}/sobjects/Contact/${externalId}`,
          {
            method: 'DELETE',
            headers: this.getHeaders(credentials),
          },
        ),
      );

      if (response.status === 204 || response.ok) {
        this.logger.log(`Deleted contact from Salesforce: ${externalId}`);
        return { success: true, message: `Contact ${externalId} deleted successfully` };
      }

      const error = (await response.json()) as SalesforceError[];
      return {
        success: false,
        message: `Failed to delete contact: ${error[0]?.message || response.statusText}`,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(`Failed to delete Salesforce contact: ${errorMessage}`);
      return { success: false, message: errorMessage };
    }
  }

  /**
   * Refresh the OAuth access token using the refresh token
   */
  async refreshAccessToken(credentials: CrmCredentials): Promise<{
    accessToken: string;
    instanceUrl: string;
    refreshToken?: string;
  }> {
    if (!credentials.refreshToken) {
      throw new SalesforceAuthError('Refresh token is required for token refresh', true);
    }

    if (!credentials.clientId || !credentials.clientSecret) {
      throw new SalesforceAuthError(
        'Client ID and Client Secret are required for token refresh',
        false,
      );
    }

    try {
      const params = new URLSearchParams({
        grant_type: 'refresh_token',
        client_id: credentials.clientId,
        client_secret: credentials.clientSecret,
        refresh_token: credentials.refreshToken,
      });

      const response = await fetch(this.tokenEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params.toString(),
      });

      if (!response.ok) {
        const errorData = (await response.json()) as { error?: string; error_description?: string };
        throw new SalesforceAuthError(
          `Token refresh failed: ${errorData.error_description || errorData.error || response.statusText}`,
          true,
        );
      }

      const data = (await response.json()) as SalesforceTokenResponse;

      // Cache the new token with 1-hour expiry (Salesforce tokens typically last 2 hours)
      const cacheKey = credentials.refreshToken;
      this.tokenCache.set(cacheKey, {
        accessToken: data.access_token,
        expiresAt: Date.now() + 3600000, // 1 hour
      });

      this.logger.log('Successfully refreshed Salesforce access token');

      return {
        accessToken: data.access_token,
        instanceUrl: data.instance_url || credentials.instanceUrl!,
        refreshToken: data.refresh_token,
      };
    } catch (error) {
      if (error instanceof SalesforceAuthError) {
        throw error;
      }
      throw new SalesforceAuthError(
        `Token refresh error: ${error instanceof Error ? error.message : 'Unknown error'}`,
        true,
      );
    }
  }

  /**
   * Execute a request with automatic retry for rate limits and token refresh
   */
  private async executeWithRetry(
    credentials: CrmCredentials,
    requestFn: () => Promise<Response>,
    retryCount = 0,
  ): Promise<Response> {
    const response = await requestFn();

    // Handle rate limit (429)
    if (response.status === 429) {
      const rateLimitInfo = this.parseRateLimitHeaders(response);

      if (retryCount >= this.maxRetries) {
        throw new SalesforceRateLimitError(
          `Rate limit exceeded after ${this.maxRetries} retries`,
          rateLimitInfo.retryAfter,
        );
      }

      const delay =
        rateLimitInfo.retryAfter > 0
          ? rateLimitInfo.retryAfter * 1000
          : this.baseRetryDelay * Math.pow(2, retryCount);

      this.logger.warn(
        `Rate limit hit, retrying in ${delay}ms (attempt ${retryCount + 1}/${this.maxRetries})`,
      );

      await this.sleep(delay);
      return this.executeWithRetry(credentials, requestFn, retryCount + 1);
    }

    // Handle expired token (401)
    if (response.status === 401) {
      const errorData = (await response.clone().json()) as SalesforceError[];
      const errorCode = errorData[0]?.errorCode;

      // Check if it's an expired session error
      if (
        errorCode === 'INVALID_SESSION_ID' ||
        errorData[0]?.message?.includes('Session expired') ||
        errorData[0]?.message?.includes('Invalid session')
      ) {
        if (retryCount >= 1) {
          throw new SalesforceAuthError('Authentication failed after token refresh', true);
        }

        // Try to refresh the token if we have credentials for it
        if (credentials.refreshToken && credentials.clientId && credentials.clientSecret) {
          try {
            this.logger.log('Access token expired, attempting refresh...');
            const newTokens = await this.refreshAccessToken(credentials);

            // Update credentials with new token for the retry
            credentials.accessToken = newTokens.accessToken;

            return this.executeWithRetry(credentials, requestFn, retryCount + 1);
          } catch (refreshError) {
            this.logger.error(`Token refresh failed: ${refreshError}`);
            throw new SalesforceAuthError('Token refresh failed', true);
          }
        }
      }
    }

    // Handle server errors (5xx) with retry
    if (response.status >= 500 && response.status < 600) {
      if (retryCount >= this.maxRetries) {
        throw new ExternalServiceException('Salesforce', `Server error after ${this.maxRetries} retries: ${response.statusText}`);
      }

      const delay = this.baseRetryDelay * Math.pow(2, retryCount);
      this.logger.warn(
        `Server error ${response.status}, retrying in ${delay}ms (attempt ${retryCount + 1}/${this.maxRetries})`,
      );

      await this.sleep(delay);
      return this.executeWithRetry(credentials, requestFn, retryCount + 1);
    }

    return response;
  }

  /**
   * Parse rate limit information from response headers
   */
  private parseRateLimitHeaders(response: Response): RateLimitInfo {
    const retryAfter = parseInt(response.headers.get('Retry-After') || '0', 10);
    const remaining = parseInt(response.headers.get('X-RateLimit-Remaining') || '-1', 10);

    return { retryAfter, remaining };
  }

  /**
   * Sleep for a specified duration
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private getHeaders(credentials: CrmCredentials): Record<string, string> {
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${credentials.accessToken}`,
    };
  }

  private mapPropertiesToSalesforce(properties?: Record<string, unknown>): Record<string, unknown> {
    if (!properties) return {};

    // Filter out standard Salesforce fields that shouldn't be overwritten
    const excludeFields = ['Id', 'CreatedDate', 'LastModifiedDate', 'Name'];
    const mapped: Record<string, unknown> = {};

    for (const [key, value] of Object.entries(properties)) {
      if (!excludeFields.includes(key)) {
        mapped[key] = value;
      }
    }

    return mapped;
  }
}
