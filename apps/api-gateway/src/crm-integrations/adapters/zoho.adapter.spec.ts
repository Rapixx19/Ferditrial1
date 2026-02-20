import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { ZohoAdapter } from './zoho.adapter.js';
import { CrmCredentials } from './crm-adapter.interface.js';

// Mock global fetch
const mockFetch = jest.fn();
global.fetch = mockFetch;

describe('ZohoAdapter', () => {
  let adapter: ZohoAdapter;
  let credentials: CrmCredentials;

  beforeEach(async () => {
    const mockConfigService = {
      get: jest.fn((key: string) => {
        const config: Record<string, string> = {
          ZOHO_CLIENT_ID: 'test-client-id',
          ZOHO_CLIENT_SECRET: 'test-client-secret',
          ZOHO_REDIRECT_URI: 'https://app.example.com/oauth/zoho/callback',
        };
        return config[key];
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [ZohoAdapter, { provide: ConfigService, useValue: mockConfigService }],
    }).compile();

    adapter = module.get<ZohoAdapter>(ZohoAdapter);
    credentials = {
      accessToken: 'test-access-token',
      refreshToken: 'test-refresh-token',
    };
    mockFetch.mockReset();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('provider', () => {
    it('should have the correct provider name', () => {
      expect(adapter.provider).toBe('zoho');
    });
  });

  describe('getAuthUrl', () => {
    it('should generate correct OAuth URL without state', () => {
      const url = adapter.getAuthUrl();

      expect(url).toContain('https://accounts.zoho.com/oauth/v2/auth');
      expect(url).toContain('client_id=test-client-id');
      expect(url).toContain('redirect_uri=');
      expect(url).toContain('response_type=code');
      expect(url).toContain('access_type=offline');
      expect(url).toContain('scope=');
    });

    it('should generate correct OAuth URL with state', () => {
      const state = 'test-state-123';
      const url = adapter.getAuthUrl(state);

      expect(url).toContain(`state=${state}`);
    });

    it('should include required scopes', () => {
      const url = adapter.getAuthUrl();

      expect(url).toContain('ZohoCRM.modules.ALL');
      expect(url).toContain('ZohoCRM.settings.ALL');
      expect(url).toContain('ZohoCRM.users.READ');
    });
  });

  describe('handleOAuthCallback', () => {
    it('should exchange code for tokens successfully', async () => {
      const tokenResponse = {
        access_token: 'new-access-token',
        refresh_token: 'new-refresh-token',
        expires_in: 3600,
        token_type: 'Bearer',
        api_domain: 'https://www.zohoapis.com',
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => tokenResponse,
      });

      const result = await adapter.handleOAuthCallback('auth-code-123');

      expect(result.accessToken).toBe('new-access-token');
      expect(result.refreshToken).toBe('new-refresh-token');
      expect(result.expiresIn).toBe(3600);
      expect(result.apiDomain).toBe('https://www.zohoapis.com');
      expect(mockFetch).toHaveBeenCalledWith(
        'https://accounts.zoho.com/oauth/v2/token',
        expect.objectContaining({
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        }),
      );
    });

    it('should throw error when OAuth fails', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ error: 'invalid_code' }),
      });

      await expect(adapter.handleOAuthCallback('invalid-code')).rejects.toThrow(
        'OAuth error: invalid_code',
      );
    });

    it('should handle empty refresh token', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          access_token: 'new-access-token',
          expires_in: 3600,
          token_type: 'Bearer',
        }),
      });

      const result = await adapter.handleOAuthCallback('auth-code');

      expect(result.refreshToken).toBe('');
    });

    it('should handle network errors', async () => {
      mockFetch.mockRejectedValueOnce(new Error('Network error'));

      await expect(adapter.handleOAuthCallback('auth-code')).rejects.toThrow('Network error');
    });
  });

  describe('refreshAccessToken', () => {
    it('should refresh token successfully', async () => {
      const tokenResponse = {
        access_token: 'refreshed-access-token',
        expires_in: 3600,
        token_type: 'Bearer',
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => tokenResponse,
      });

      const result = await adapter.refreshAccessToken('old-refresh-token');

      expect(result.accessToken).toBe('refreshed-access-token');
      expect(result.expiresIn).toBe(3600);
      expect(mockFetch).toHaveBeenCalledWith(
        'https://accounts.zoho.com/oauth/v2/token',
        expect.objectContaining({
          method: 'POST',
          body: expect.stringContaining('grant_type=refresh_token'),
        }),
      );
    });

    it('should throw error when refresh fails', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ error: 'invalid_refresh_token' }),
      });

      await expect(adapter.refreshAccessToken('invalid-token')).rejects.toThrow(
        'Token refresh error: invalid_refresh_token',
      );
    });

    it('should handle network errors', async () => {
      mockFetch.mockRejectedValueOnce(new Error('Connection refused'));

      await expect(adapter.refreshAccessToken('token')).rejects.toThrow('Connection refused');
    });
  });

  describe('testConnection', () => {
    it('should return success when connection is valid', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ data: [] }),
      });

      const result = await adapter.testConnection(credentials);

      expect(result.success).toBe(true);
      expect(result.message).toBe('Successfully connected to Zoho CRM');
      expect(mockFetch).toHaveBeenCalledWith(
        'https://www.zohoapis.com/crm/v2/Contacts?per_page=1',
        expect.objectContaining({
          headers: expect.objectContaining({
            Authorization: 'Zoho-oauthtoken test-access-token',
          }),
        }),
      );
    });

    it('should return failure when connection fails with error message', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        statusText: 'Unauthorized',
        json: async () => ({ message: 'Invalid OAuth token' }),
      });

      const result = await adapter.testConnection(credentials);

      expect(result.success).toBe(false);
      expect(result.message).toContain('Invalid OAuth token');
    });

    it('should return failure when connection fails without error message', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        statusText: 'Unauthorized',
        json: async () => ({}),
      });

      const result = await adapter.testConnection(credentials);

      expect(result.success).toBe(false);
      expect(result.message).toContain('Unauthorized');
    });

    it('should handle network errors', async () => {
      mockFetch.mockRejectedValueOnce(new Error('Network error'));

      const result = await adapter.testConnection(credentials);

      expect(result.success).toBe(false);
      expect(result.message).toContain('Network error');
    });

    it('should handle non-Error exceptions', async () => {
      mockFetch.mockRejectedValueOnce('Unknown failure');

      const result = await adapter.testConnection(credentials);

      expect(result.success).toBe(false);
      expect(result.message).toContain('Unknown error');
    });
  });

  describe('fetchContacts', () => {
    const mockZohoContacts = {
      data: [
        {
          id: '123456789',
          First_Name: 'John',
          Last_Name: 'Doe',
          Email: 'john@example.com',
          Phone: '+1234567890',
          Created_Time: '2024-01-01T00:00:00+00:00',
          Modified_Time: '2024-01-15T00:00:00+00:00',
        },
        {
          id: '987654321',
          First_Name: 'Jane',
          Last_Name: 'Smith',
          Email: 'jane@example.com',
          Phone: null,
          Created_Time: '2024-01-02T00:00:00+00:00',
          Modified_Time: '2024-01-16T00:00:00+00:00',
        },
      ],
      info: {
        more_records: false,
        page: 1,
        per_page: 200,
      },
    };

    it('should fetch contacts successfully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockZohoContacts,
      });

      const result = await adapter.fetchContacts(credentials);

      expect(result).toHaveLength(2);
      expect(result[0]).toEqual(
        expect.objectContaining({
          externalId: '123456789',
          name: 'John Doe',
          email: 'john@example.com',
          phone: '+1234567890',
        }),
      );
    });

    it('should include modified_since when since date is provided', async () => {
      const since = new Date('2024-01-15T00:00:00Z');

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockZohoContacts,
      });

      await adapter.fetchContacts(credentials, since);

      const callUrl = mockFetch.mock.calls[0][0];
      expect(callUrl).toContain('modified_since=');
    });

    it('should handle pagination', async () => {
      const firstPage = {
        data: [
          {
            id: '1',
            First_Name: 'User',
            Last_Name: 'One',
            Email: 'user1@example.com',
            Created_Time: '2024-01-01T00:00:00+00:00',
            Modified_Time: '2024-01-15T00:00:00+00:00',
          },
        ],
        info: { more_records: true, page: 1, per_page: 200 },
      };

      const secondPage = {
        data: [
          {
            id: '2',
            First_Name: 'User',
            Last_Name: 'Two',
            Email: 'user2@example.com',
            Created_Time: '2024-01-02T00:00:00+00:00',
            Modified_Time: '2024-01-16T00:00:00+00:00',
          },
        ],
        info: { more_records: false, page: 2, per_page: 200 },
      };

      mockFetch
        .mockResolvedValueOnce({ ok: true, json: async () => firstPage })
        .mockResolvedValueOnce({ ok: true, json: async () => secondPage });

      const result = await adapter.fetchContacts(credentials, undefined, 10);

      expect(result).toHaveLength(2);
      expect(mockFetch).toHaveBeenCalledTimes(2);
    });

    it('should respect limit parameter', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockZohoContacts,
      });

      const result = await adapter.fetchContacts(credentials, undefined, 1);

      expect(result.length).toBeLessThanOrEqual(1);
    });

    it('should handle empty results', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ data: null }),
      });

      const result = await adapter.fetchContacts(credentials);

      expect(result).toHaveLength(0);
    });

    it('should handle contacts with missing name parts', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: [
            {
              id: '111',
              First_Name: null,
              Last_Name: null,
              Email: 'noname@example.com',
              Created_Time: '2024-01-01T00:00:00+00:00',
              Modified_Time: '2024-01-15T00:00:00+00:00',
            },
          ],
        }),
      });

      const result = await adapter.fetchContacts(credentials);

      expect(result[0].name).toBe('Unknown');
    });

    it('should throw error on API failure', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        statusText: 'Internal Server Error',
        json: async () => ({ message: 'Server error' }),
      });

      await expect(adapter.fetchContacts(credentials)).rejects.toThrow('Server error');
    });
  });

  describe('getContact', () => {
    it('should fetch a single contact by ID', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: [
            {
              id: '123456789',
              First_Name: 'John',
              Last_Name: 'Doe',
              Email: 'john@example.com',
              Phone: '+1234567890',
              Created_Time: '2024-01-01T00:00:00+00:00',
              Modified_Time: '2024-01-15T00:00:00+00:00',
            },
          ],
        }),
      });

      const result = await adapter.getContact(credentials, '123456789');

      expect(result).not.toBeNull();
      expect(result?.externalId).toBe('123456789');
      expect(result?.name).toBe('John Doe');
    });

    it('should return null when contact not found (404)', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 404,
        statusText: 'Not Found',
      });

      const result = await adapter.getContact(credentials, 'nonexistent');

      expect(result).toBeNull();
    });

    it('should return null when data is empty', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ data: [] }),
      });

      const result = await adapter.getContact(credentials, '123');

      expect(result).toBeNull();
    });

    it('should throw error on other API failures', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
        statusText: 'Server Error',
        json: async () => ({ message: 'Internal error' }),
      });

      await expect(adapter.getContact(credentials, '123')).rejects.toThrow('Internal error');
    });
  });

  describe('pushContact', () => {
    const newContact = {
      name: 'New User',
      email: 'new@example.com',
      phone: '+1987654321',
    };

    it('should create a contact successfully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: [
            {
              code: 'SUCCESS',
              details: { id: 'new-123' },
              message: 'record added',
              status: 'success',
            },
          ],
        }),
      });

      const result = await adapter.pushContact(credentials, newContact);

      expect(result.externalId).toBe('new-123');
      expect(result.name).toBe('New User');
      expect(result.email).toBe('new@example.com');
      expect(mockFetch).toHaveBeenCalledWith(
        'https://www.zohoapis.com/crm/v2/Contacts',
        expect.objectContaining({
          method: 'POST',
          body: expect.stringContaining('"First_Name":"New"'),
        }),
      );
    });

    it('should handle single name by using it for Last_Name', async () => {
      const singleNameContact = {
        name: 'Prince',
        email: 'prince@example.com',
        phone: null,
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: [
            {
              code: 'SUCCESS',
              details: { id: 'prince-123' },
              message: 'record added',
              status: 'success',
            },
          ],
        }),
      });

      await adapter.pushContact(credentials, singleNameContact);

      const callBody = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(callBody.data[0].First_Name).toBe('Prince');
      expect(callBody.data[0].Last_Name).toBe('Prince');
    });

    it('should handle contact with additional properties', async () => {
      const contactWithProps = {
        name: 'Test User',
        email: 'test@example.com',
        phone: null,
        properties: { Account_Name: 'Test Corp', Title: 'Developer' },
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: [
            {
              code: 'SUCCESS',
              details: { id: 'props-123' },
              message: 'record added',
              status: 'success',
            },
          ],
        }),
      });

      await adapter.pushContact(credentials, contactWithProps);

      const callBody = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(callBody.data[0].Account_Name).toBe('Test Corp');
      expect(callBody.data[0].Title).toBe('Developer');
    });

    it('should filter out system fields from properties', async () => {
      const contactWithSystemProps = {
        name: 'Test User',
        email: 'test@example.com',
        phone: null,
        properties: {
          id: 'should-be-filtered',
          Created_Time: 'should-be-filtered',
          Modified_Time: 'should-be-filtered',
          $currency_symbol: 'should-be-filtered',
          Custom_Field: 'should-be-kept',
        },
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: [
            {
              code: 'SUCCESS',
              details: { id: 'filter-123' },
              message: 'record added',
              status: 'success',
            },
          ],
        }),
      });

      await adapter.pushContact(credentials, contactWithSystemProps);

      const callBody = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(callBody.data[0].id).toBeUndefined();
      expect(callBody.data[0].Created_Time).toBeUndefined();
      expect(callBody.data[0].Custom_Field).toBe('should-be-kept');
    });

    it('should throw error on API failure', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        statusText: 'Bad Request',
        json: async () => ({ message: 'Validation error' }),
      });

      await expect(adapter.pushContact(credentials, newContact)).rejects.toThrow(
        'Validation error',
      );
    });

    it('should throw error when response code is not SUCCESS', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: [
            {
              code: 'DUPLICATE_DATA',
              message: 'Email already exists',
              status: 'error',
            },
          ],
        }),
      });

      await expect(adapter.pushContact(credentials, newContact)).rejects.toThrow(
        'Email already exists',
      );
    });
  });

  describe('updateContact', () => {
    const externalId = '123456789';
    const updateData = {
      name: 'Updated Name',
      email: 'updated@example.com',
      phone: '+1111111111',
    };

    it('should update a contact successfully', async () => {
      // Update call
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: [
            {
              code: 'SUCCESS',
              details: { id: externalId },
              message: 'record updated',
              status: 'success',
            },
          ],
        }),
      });
      // getContact call after update
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: [
            {
              id: externalId,
              First_Name: 'Updated',
              Last_Name: 'Name',
              Email: 'updated@example.com',
              Phone: '+1111111111',
              Created_Time: '2024-01-01T00:00:00+00:00',
              Modified_Time: '2024-01-20T00:00:00+00:00',
            },
          ],
        }),
      });

      const result = await adapter.updateContact(credentials, externalId, updateData);

      expect(result.externalId).toBe(externalId);
      expect(result.name).toBe('Updated Name');
      expect(mockFetch).toHaveBeenCalledWith(
        'https://www.zohoapis.com/crm/v2/Contacts',
        expect.objectContaining({
          method: 'PUT',
        }),
      );
    });

    it('should handle partial updates', async () => {
      const partialUpdate = { email: 'newemail@example.com' };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: [{ code: 'SUCCESS', details: { id: externalId } }],
        }),
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: [
            {
              id: externalId,
              Email: 'newemail@example.com',
              Created_Time: '2024-01-01T00:00:00+00:00',
              Modified_Time: '2024-01-20T00:00:00+00:00',
            },
          ],
        }),
      });

      await adapter.updateContact(credentials, externalId, partialUpdate);

      const callBody = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(callBody.data[0].Email).toBe('newemail@example.com');
      expect(callBody.data[0].First_Name).toBeUndefined();
    });

    it('should throw error when response code is not SUCCESS', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: [
            {
              code: 'INVALID_DATA',
              message: 'Invalid field value',
              status: 'error',
            },
          ],
        }),
      });

      await expect(adapter.updateContact(credentials, externalId, updateData)).rejects.toThrow(
        'Invalid field value',
      );
    });

    it('should return fallback data when getContact fails', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: [{ code: 'SUCCESS', details: { id: externalId } }],
        }),
      });
      // getContact returns null
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ data: null }),
      });

      const result = await adapter.updateContact(credentials, externalId, updateData);

      expect(result.externalId).toBe(externalId);
      expect(result.name).toBe('Updated Name');
    });
  });

  describe('deleteContact', () => {
    it('should delete a contact successfully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: [{ code: 'SUCCESS', details: { id: '123456789' } }],
        }),
      });

      const result = await adapter.deleteContact(credentials, '123456789');

      expect(result).toBe(true);
      expect(mockFetch).toHaveBeenCalledWith(
        'https://www.zohoapis.com/crm/v2/Contacts?ids=123456789',
        expect.objectContaining({
          method: 'DELETE',
        }),
      );
    });

    it('should throw error on API failure', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        statusText: 'Not Found',
        json: async () => ({ message: 'Record not found' }),
      });

      await expect(adapter.deleteContact(credentials, '123')).rejects.toThrow('Record not found');
    });
  });

  describe('getDeals', () => {
    const mockZohoDeals = {
      data: [
        {
          id: 'deal-1',
          Deal_Name: 'Big Deal',
          Amount: 50000,
          Stage: 'Negotiation',
          Contact_Name: { id: 'contact-1', name: 'John Doe' },
          Created_Time: '2024-01-01T00:00:00+00:00',
          Modified_Time: '2024-01-15T00:00:00+00:00',
        },
        {
          id: 'deal-2',
          Deal_Name: 'Small Deal',
          Amount: 5000,
          Stage: 'Closed Won',
          Contact_Name: { id: 'contact-2', name: 'Jane Smith' },
          Created_Time: '2024-01-02T00:00:00+00:00',
          Modified_Time: '2024-01-16T00:00:00+00:00',
        },
      ],
      info: { more_records: false },
    };

    it('should fetch deals successfully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockZohoDeals,
      });

      const result = await adapter.getDeals(credentials);

      expect(result).toHaveLength(2);
      expect(result[0]).toEqual(
        expect.objectContaining({
          id: 'deal-1',
          name: 'Big Deal',
          amount: 50000,
          stage: 'Negotiation',
          contactId: 'contact-1',
        }),
      );
    });

    it('should include modified_since when since date is provided', async () => {
      const since = new Date('2024-01-15T00:00:00Z');

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockZohoDeals,
      });

      await adapter.getDeals(credentials, since);

      const callUrl = mockFetch.mock.calls[0][0];
      expect(callUrl).toContain('modified_since=');
    });

    it('should handle empty results', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ data: null }),
      });

      const result = await adapter.getDeals(credentials);

      expect(result).toHaveLength(0);
    });

    it('should handle deals without Deal_Name', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: [
            {
              id: 'deal-no-name',
              Amount: 10000,
              Created_Time: '2024-01-01T00:00:00+00:00',
            },
          ],
        }),
      });

      const result = await adapter.getDeals(credentials);

      expect(result[0].name).toBe('Untitled Deal');
    });

    it('should throw error on API failure', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        statusText: 'Forbidden',
        json: async () => ({ message: 'No access to Deals module' }),
      });

      await expect(adapter.getDeals(credentials)).rejects.toThrow('No access to Deals module');
    });
  });

  describe('createDeal', () => {
    const newDeal = {
      name: 'New Opportunity',
      amount: 25000,
      stage: 'Qualification',
      contactId: 'contact-123',
    };

    it('should create a deal successfully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: [
            {
              code: 'SUCCESS',
              details: { id: 'deal-new-123' },
              message: 'record added',
              status: 'success',
            },
          ],
        }),
      });

      const result = await adapter.createDeal(credentials, newDeal);

      expect(result.id).toBe('deal-new-123');
      expect(result.name).toBe('New Opportunity');
      expect(result.amount).toBe(25000);
      expect(mockFetch).toHaveBeenCalledWith(
        'https://www.zohoapis.com/crm/v2/Deals',
        expect.objectContaining({
          method: 'POST',
          body: expect.stringContaining('"Deal_Name":"New Opportunity"'),
        }),
      );
    });

    it('should handle deal without optional fields', async () => {
      const minimalDeal = { name: 'Minimal Deal' };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: [
            {
              code: 'SUCCESS',
              details: { id: 'deal-minimal' },
            },
          ],
        }),
      });

      const result = await adapter.createDeal(credentials, minimalDeal);

      expect(result.id).toBe('deal-minimal');
      expect(result.amount).toBeUndefined();
    });

    it('should throw error when response code is not SUCCESS', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: [
            {
              code: 'MANDATORY_NOT_FOUND',
              message: 'Stage is required',
              status: 'error',
            },
          ],
        }),
      });

      await expect(adapter.createDeal(credentials, newDeal)).rejects.toThrow('Stage is required');
    });
  });

  describe('updateDeal', () => {
    const dealId = 'deal-123';
    const updateData = {
      name: 'Updated Deal',
      amount: 30000,
      stage: 'Closed Won',
    };

    it('should update a deal successfully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: [
            {
              code: 'SUCCESS',
              details: { id: dealId },
              message: 'record updated',
            },
          ],
        }),
      });

      const result = await adapter.updateDeal(credentials, dealId, updateData);

      expect(result.id).toBe(dealId);
      expect(result.name).toBe('Updated Deal');
      expect(result.amount).toBe(30000);
      expect(mockFetch).toHaveBeenCalledWith(
        'https://www.zohoapis.com/crm/v2/Deals',
        expect.objectContaining({
          method: 'PUT',
        }),
      );
    });

    it('should throw error when response code is not SUCCESS', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: [
            {
              code: 'INVALID_DATA',
              message: 'Invalid stage value',
            },
          ],
        }),
      });

      await expect(adapter.updateDeal(credentials, dealId, updateData)).rejects.toThrow(
        'Invalid stage value',
      );
    });
  });

  describe('webhookHandler', () => {
    it('should process webhook successfully', async () => {
      const payload = {
        module: 'Contacts',
        operation: 'insert',
        data: { id: '123', First_Name: 'John' },
      };

      const result = await adapter.webhookHandler(payload);

      expect(result.success).toBe(true);
      expect(result.event).toBe('Contacts.insert');
      expect(result.data).toEqual({ id: '123', First_Name: 'John' });
    });

    it('should handle webhook without data', async () => {
      const payload = {
        module: 'Deals',
        operation: 'update',
      };

      const result = await adapter.webhookHandler(payload);

      expect(result.success).toBe(true);
      expect(result.event).toBe('Deals.update');
      expect(result.data).toBeUndefined();
    });

    it('should handle webhook processing errors gracefully', async () => {
      const result = await adapter.webhookHandler(null as any);

      expect(result.success).toBe(false);
    });
  });

  describe('fetchAppointments', () => {
    const mockZohoEvents = {
      data: [
        {
          id: 'event-1',
          Event_Title: 'Sales Meeting',
          Who_Id: { id: 'contact-1', name: 'John Doe' },
          Start_DateTime: '2024-01-20T10:00:00+00:00',
          End_DateTime: '2024-01-20T11:00:00+00:00',
          Created_Time: '2024-01-15T00:00:00+00:00',
        },
        {
          id: 'event-2',
          Event_Title: 'Follow-up Call',
          Who_Id: { id: 'contact-2', name: 'Jane Smith' },
          Start_DateTime: '2024-01-21T14:00:00+00:00',
          End_DateTime: '2024-01-21T15:00:00+00:00',
          Created_Time: '2024-01-16T00:00:00+00:00',
        },
      ],
      info: { more_records: false },
    };

    it('should fetch appointments successfully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockZohoEvents,
      });

      const result = await adapter.fetchAppointments(credentials);

      expect(result).toHaveLength(2);
      expect(result[0]).toEqual(
        expect.objectContaining({
          externalId: 'event-1',
          subject: 'Sales Meeting',
          contactId: 'contact-1',
        }),
      );
    });

    it('should filter by contactId', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockZohoEvents,
      });

      const result = await adapter.fetchAppointments(credentials, 'contact-1');

      expect(result).toHaveLength(1);
      expect(result[0].contactId).toBe('contact-1');
    });

    it('should include modified_since when since date is provided', async () => {
      const since = new Date('2024-01-20T00:00:00Z');

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockZohoEvents,
      });

      await adapter.fetchAppointments(credentials, undefined, since);

      const callUrl = mockFetch.mock.calls[0][0];
      expect(callUrl).toContain('modified_since=');
    });

    it('should handle empty results', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ data: null }),
      });

      const result = await adapter.fetchAppointments(credentials);

      expect(result).toHaveLength(0);
    });

    it('should handle events without title', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: [
            {
              id: 'event-no-title',
              Start_DateTime: '2024-01-20T10:00:00+00:00',
              End_DateTime: '2024-01-20T11:00:00+00:00',
            },
          ],
        }),
      });

      const result = await adapter.fetchAppointments(credentials);

      expect(result[0].subject).toBe('Event');
    });

    it('should throw error on API failure', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        statusText: 'Forbidden',
        json: async () => ({ message: 'No access to Events module' }),
      });

      await expect(adapter.fetchAppointments(credentials)).rejects.toThrow(
        'No access to Events module',
      );
    });
  });

  describe('pushAppointment', () => {
    const newAppointment = {
      contactId: 'contact-123',
      subject: 'New Meeting',
      startTime: new Date('2024-01-25T10:00:00Z'),
      endTime: new Date('2024-01-25T11:00:00Z'),
    };

    it('should create an appointment successfully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: [
            {
              code: 'SUCCESS',
              details: { id: 'event-new-123' },
              message: 'record added',
            },
          ],
        }),
      });

      const result = await adapter.pushAppointment(credentials, newAppointment);

      expect(result.externalId).toBe('event-new-123');
      expect(result.subject).toBe('New Meeting');
      expect(result.contactId).toBe('contact-123');
      expect(mockFetch).toHaveBeenCalledWith(
        'https://www.zohoapis.com/crm/v2/Events',
        expect.objectContaining({
          method: 'POST',
          body: expect.stringContaining('"Event_Title":"New Meeting"'),
        }),
      );
    });

    it('should include Who_Id when contactId is provided', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: [{ code: 'SUCCESS', details: { id: 'event-123' } }],
        }),
      });

      await adapter.pushAppointment(credentials, newAppointment);

      const callBody = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(callBody.data[0].Who_Id).toBe('contact-123');
    });

    it('should include additional properties', async () => {
      const appointmentWithProps = {
        ...newAppointment,
        properties: { Venue: 'Conference Room A', Description: 'Quarterly review' },
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: [{ code: 'SUCCESS', details: { id: 'event-props' } }],
        }),
      });

      await adapter.pushAppointment(credentials, appointmentWithProps);

      const callBody = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(callBody.data[0].Venue).toBe('Conference Room A');
    });

    it('should throw error when response code is not SUCCESS', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: [
            {
              code: 'INVALID_DATA',
              message: 'Invalid date format',
            },
          ],
        }),
      });

      await expect(adapter.pushAppointment(credentials, newAppointment)).rejects.toThrow(
        'Invalid date format',
      );
    });
  });

  describe('sync', () => {
    it('should sync contacts and appointments successfully', async () => {
      // Mock fetchContacts
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: [
            {
              id: '1',
              First_Name: 'Test',
              Last_Name: 'User',
              Email: 'test@example.com',
              Created_Time: '2024-01-01T00:00:00+00:00',
              Modified_Time: '2024-01-15T00:00:00+00:00',
            },
          ],
        }),
      });

      // Mock fetchAppointments
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: [
            {
              id: 'event-1',
              Event_Title: 'Meeting',
              Start_DateTime: '2024-01-20T10:00:00+00:00',
              End_DateTime: '2024-01-20T11:00:00+00:00',
            },
          ],
        }),
      });

      const result = await adapter.sync(credentials);

      expect(result.success).toBe(true);
      expect(result.syncedContacts).toBe(1);
      expect(result.syncedAppointments).toBe(1);
      expect(result.errors).toHaveLength(0);
      expect(result.duration).toBeGreaterThanOrEqual(0);
    });

    it('should handle pull direction', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ data: [] }),
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ data: [] }),
      });

      const result = await adapter.sync(credentials, { direction: 'pull' });

      expect(result.success).toBe(true);
    });

    it('should handle push direction (skip fetching)', async () => {
      const result = await adapter.sync(credentials, { direction: 'push' });

      expect(result.success).toBe(true);
      expect(result.syncedContacts).toBe(0);
      expect(result.syncedAppointments).toBe(0);
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('should record appointment sync errors but continue', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: [
            {
              id: '1',
              First_Name: 'Test',
              Created_Time: '2024-01-01T00:00:00+00:00',
              Modified_Time: '2024-01-15T00:00:00+00:00',
            },
          ],
        }),
      });
      mockFetch.mockResolvedValueOnce({
        ok: false,
        statusText: 'Forbidden',
        json: async () => ({ message: 'No access' }),
      });

      const result = await adapter.sync(credentials);

      expect(result.success).toBe(false);
      expect(result.syncedContacts).toBe(1);
      expect(result.errors.length).toBeGreaterThan(0);
    });

    it('should handle complete sync failure', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        statusText: 'Unauthorized',
        json: async () => ({ message: 'Token expired' }),
      });

      const result = await adapter.sync(credentials);

      expect(result.success).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.errors[0]).toContain('Sync failed');
    });
  });
});
