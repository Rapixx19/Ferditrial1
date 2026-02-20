import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { PipedriveAdapter } from './pipedrive.adapter.js';
import { CrmCredentials } from './crm-adapter.interface.js';

// Mock global fetch
const mockFetch = jest.fn();
global.fetch = mockFetch;

describe('PipedriveAdapter', () => {
  let adapter: PipedriveAdapter;
  let credentials: CrmCredentials;

  beforeEach(async () => {
    const mockConfigService = {
      get: jest.fn((key: string) => {
        const config: Record<string, string> = {
          PIPEDRIVE_CLIENT_ID: 'test-client-id',
          PIPEDRIVE_CLIENT_SECRET: 'test-client-secret',
          PIPEDRIVE_REDIRECT_URI: 'https://app.example.com/oauth/pipedrive/callback',
        };
        return config[key];
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [PipedriveAdapter, { provide: ConfigService, useValue: mockConfigService }],
    }).compile();

    adapter = module.get<PipedriveAdapter>(PipedriveAdapter);
    credentials = {
      accessToken: 'test-access-token',
      instanceUrl: 'https://company.pipedrive.com',
    };
    mockFetch.mockReset();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('provider', () => {
    it('should have the correct provider name', () => {
      expect(adapter.provider).toBe('pipedrive');
    });
  });

  describe('getAuthUrl', () => {
    it('should generate correct OAuth URL without state', () => {
      const url = adapter.getAuthUrl();

      expect(url).toContain('https://oauth.pipedrive.com/oauth/authorize');
      expect(url).toContain('client_id=test-client-id');
      expect(url).toContain('redirect_uri=');
      expect(url).toContain('response_type=code');
    });

    it('should generate correct OAuth URL with state', () => {
      const state = 'test-state-123';
      const url = adapter.getAuthUrl(state);

      expect(url).toContain(`state=${state}`);
    });
  });

  describe('handleOAuthCallback', () => {
    it('should exchange code for tokens successfully', async () => {
      const tokenResponse = {
        access_token: 'new-access-token',
        refresh_token: 'new-refresh-token',
        expires_in: 3600,
        token_type: 'Bearer',
        scope: 'users:read deals:full',
        api_domain: 'https://api-company.pipedrive.com',
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => tokenResponse,
      });

      const result = await adapter.handleOAuthCallback('auth-code-123');

      expect(result.accessToken).toBe('new-access-token');
      expect(result.refreshToken).toBe('new-refresh-token');
      expect(result.expiresIn).toBe(3600);
      expect(result.apiDomain).toBe('https://api-company.pipedrive.com');
      expect(mockFetch).toHaveBeenCalledWith(
        'https://oauth.pipedrive.com/oauth/token',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'Content-Type': 'application/x-www-form-urlencoded',
            Authorization: expect.stringContaining('Basic '),
          }),
        }),
      );
    });

    it('should throw error when OAuth fails', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          error: 'invalid_code',
          error_description: 'The authorization code is invalid',
        }),
      });

      await expect(adapter.handleOAuthCallback('invalid-code')).rejects.toThrow(
        'The authorization code is invalid',
      );
    });

    it('should throw error with error only when no description', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ error: 'invalid_grant' }),
      });

      await expect(adapter.handleOAuthCallback('code')).rejects.toThrow(
        'OAuth error: invalid_grant',
      );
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
        refresh_token: 'new-refresh-token',
        expires_in: 3600,
        token_type: 'Bearer',
        scope: 'users:read',
        api_domain: 'https://api.pipedrive.com',
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => tokenResponse,
      });

      const result = await adapter.refreshAccessToken('old-refresh-token');

      expect(result.accessToken).toBe('refreshed-access-token');
      expect(result.refreshToken).toBe('new-refresh-token');
      expect(result.expiresIn).toBe(3600);
      expect(mockFetch).toHaveBeenCalledWith(
        'https://oauth.pipedrive.com/oauth/token',
        expect.objectContaining({
          method: 'POST',
          body: expect.stringContaining('grant_type=refresh_token'),
        }),
      );
    });

    it('should throw error when refresh fails', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          error: 'invalid_refresh_token',
          error_description: 'The refresh token is expired',
        }),
      });

      await expect(adapter.refreshAccessToken('invalid-token')).rejects.toThrow(
        'The refresh token is expired',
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
        json: async () => ({ success: true, data: { id: 1, name: 'Test User' } }),
      });

      const result = await adapter.testConnection(credentials);

      expect(result.success).toBe(true);
      expect(result.message).toBe('Successfully connected to Pipedrive');
      expect(mockFetch).toHaveBeenCalledWith(
        'https://company.pipedrive.com/v1/users/me',
        expect.objectContaining({
          headers: expect.objectContaining({
            Authorization: 'Bearer test-access-token',
          }),
        }),
      );
    });

    it('should use default API URL when instanceUrl is not provided', async () => {
      const credentialsWithoutUrl: CrmCredentials = {
        accessToken: 'test-token',
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, data: {} }),
      });

      await adapter.testConnection(credentialsWithoutUrl);

      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.pipedrive.com/v1/users/me',
        expect.any(Object),
      );
    });

    it('should return failure when connection fails with error message', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        statusText: 'Unauthorized',
        json: async () => ({ success: false, error: 'Invalid API token' }),
      });

      const result = await adapter.testConnection(credentials);

      expect(result.success).toBe(false);
      expect(result.message).toContain('Invalid API token');
    });

    it('should return failure when connection fails without error message', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        statusText: 'Unauthorized',
        json: async () => ({ success: false }),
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

    it('should use apiKey when accessToken is not provided', async () => {
      const apiKeyCredentials: CrmCredentials = {
        apiKey: 'test-api-key',
        instanceUrl: 'https://company.pipedrive.com',
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, data: {} }),
      });

      await adapter.testConnection(apiKeyCredentials);

      expect(mockFetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          headers: expect.objectContaining({
            Authorization: 'Bearer test-api-key',
          }),
        }),
      );
    });
  });

  describe('fetchContacts', () => {
    const mockPipedrivePersons = {
      success: true,
      data: [
        {
          id: 1,
          name: 'John Doe',
          first_name: 'John',
          last_name: 'Doe',
          email: [{ value: 'john@example.com', primary: true, label: 'work' }],
          phone: [{ value: '+1234567890', primary: true, label: 'work' }],
          add_time: '2024-01-01 00:00:00',
          update_time: '2024-01-15 00:00:00',
        },
        {
          id: 2,
          name: 'Jane Smith',
          first_name: 'Jane',
          last_name: 'Smith',
          email: [{ value: 'jane@example.com', primary: true, label: 'work' }],
          phone: null,
          add_time: '2024-01-02 00:00:00',
          update_time: '2024-01-16 00:00:00',
        },
      ],
      additional_data: {
        pagination: {
          start: 0,
          limit: 100,
          more_items_in_collection: false,
        },
      },
    };

    it('should fetch contacts successfully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockPipedrivePersons,
      });

      const result = await adapter.fetchContacts(credentials);

      expect(result).toHaveLength(2);
      expect(result[0]).toEqual(
        expect.objectContaining({
          externalId: '1',
          name: 'John Doe',
          email: 'john@example.com',
          phone: '+1234567890',
        }),
      );
    });

    it('should include since_timestamp when since date is provided', async () => {
      const since = new Date('2024-01-15T00:00:00Z');

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockPipedrivePersons,
      });

      await adapter.fetchContacts(credentials, since);

      const callUrl = mockFetch.mock.calls[0][0];
      expect(callUrl).toContain('since_timestamp=');
    });

    it('should handle pagination', async () => {
      const firstPage = {
        success: true,
        data: [
          {
            id: 1,
            name: 'User One',
            email: [{ value: 'user1@example.com', primary: true }],
            add_time: '2024-01-01 00:00:00',
            update_time: '2024-01-15 00:00:00',
          },
        ],
        additional_data: {
          pagination: { start: 0, limit: 100, more_items_in_collection: true, next_start: 100 },
        },
      };

      const secondPage = {
        success: true,
        data: [
          {
            id: 2,
            name: 'User Two',
            email: [{ value: 'user2@example.com', primary: true }],
            add_time: '2024-01-02 00:00:00',
            update_time: '2024-01-16 00:00:00',
          },
        ],
        additional_data: {
          pagination: { start: 100, limit: 100, more_items_in_collection: false },
        },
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
        json: async () => mockPipedrivePersons,
      });

      const result = await adapter.fetchContacts(credentials, undefined, 1);

      expect(result.length).toBeLessThanOrEqual(1);
    });

    it('should handle empty results', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, data: null }),
      });

      const result = await adapter.fetchContacts(credentials);

      expect(result).toHaveLength(0);
    });

    it('should handle persons without email array', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: [
            {
              id: 3,
              name: 'No Email',
              email: null,
              add_time: '2024-01-01 00:00:00',
              update_time: '2024-01-15 00:00:00',
            },
          ],
        }),
      });

      const result = await adapter.fetchContacts(credentials);

      expect(result[0].email).toBeNull();
    });

    it('should use first email/phone when no primary is set', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: [
            {
              id: 4,
              name: 'Multi Contact',
              email: [
                { value: 'first@example.com', primary: false },
                { value: 'second@example.com', primary: false },
              ],
              phone: [
                { value: '+111', primary: false },
                { value: '+222', primary: false },
              ],
              add_time: '2024-01-01 00:00:00',
              update_time: '2024-01-15 00:00:00',
            },
          ],
        }),
      });

      const result = await adapter.fetchContacts(credentials);

      expect(result[0].email).toBe('first@example.com');
      expect(result[0].phone).toBe('+111');
    });

    it('should use name or construct from first/last name', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: [
            {
              id: 5,
              name: null,
              first_name: 'First',
              last_name: 'Last',
              add_time: '2024-01-01 00:00:00',
              update_time: '2024-01-15 00:00:00',
            },
          ],
        }),
      });

      const result = await adapter.fetchContacts(credentials);

      expect(result[0].name).toBe('First Last');
    });

    it('should throw error on API failure', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        statusText: 'Internal Server Error',
        json: async () => ({ success: false, error: 'Server error' }),
      });

      await expect(adapter.fetchContacts(credentials)).rejects.toThrow('Server error');
    });

    it('should handle unsuccessful response', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: false, data: null }),
      });

      const result = await adapter.fetchContacts(credentials);

      expect(result).toHaveLength(0);
    });
  });

  describe('getContact', () => {
    it('should fetch a single contact by ID', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: {
            id: 1,
            name: 'John Doe',
            email: [{ value: 'john@example.com', primary: true }],
            phone: [{ value: '+1234567890', primary: true }],
            add_time: '2024-01-01 00:00:00',
            update_time: '2024-01-15 00:00:00',
          },
        }),
      });

      const result = await adapter.getContact(credentials, '1');

      expect(result).not.toBeNull();
      expect(result?.externalId).toBe('1');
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

    it('should return null when data is null', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: false, data: null }),
      });

      const result = await adapter.getContact(credentials, '123');

      expect(result).toBeNull();
    });

    it('should throw error on other API failures', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
        statusText: 'Server Error',
        json: async () => ({ success: false, error: 'Internal error' }),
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
          success: true,
          data: {
            id: 100,
            name: 'New User',
            email: [{ value: 'new@example.com', primary: true }],
            phone: [{ value: '+1987654321', primary: true }],
            add_time: '2024-01-20 00:00:00',
            update_time: '2024-01-20 00:00:00',
          },
        }),
      });

      const result = await adapter.pushContact(credentials, newContact);

      expect(result.externalId).toBe('100');
      expect(result.name).toBe('New User');
      expect(result.email).toBe('new@example.com');
      expect(mockFetch).toHaveBeenCalledWith(
        'https://company.pipedrive.com/v1/persons',
        expect.objectContaining({
          method: 'POST',
          body: expect.stringContaining('"name":"New User"'),
        }),
      );
    });

    it('should format email and phone as arrays', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: {
            id: 101,
            name: 'Test',
            add_time: '2024-01-20 00:00:00',
            update_time: '2024-01-20 00:00:00',
          },
        }),
      });

      await adapter.pushContact(credentials, newContact);

      const callBody = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(callBody.email).toEqual([{ value: 'new@example.com', primary: true, label: 'work' }]);
      expect(callBody.phone).toEqual([{ value: '+1987654321', primary: true, label: 'work' }]);
    });

    it('should handle contact without email/phone', async () => {
      const contactWithoutContact = {
        name: 'No Contact Info',
        email: null,
        phone: null,
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: {
            id: 102,
            name: 'No Contact Info',
            add_time: '2024-01-20 00:00:00',
            update_time: '2024-01-20 00:00:00',
          },
        }),
      });

      await adapter.pushContact(credentials, contactWithoutContact);

      const callBody = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(callBody.email).toBeUndefined();
      expect(callBody.phone).toBeUndefined();
    });

    it('should handle contact with additional properties', async () => {
      const contactWithProps = {
        name: 'Test User',
        email: 'test@example.com',
        phone: null,
        properties: { visible_to: 3, label: 5 },
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: {
            id: 103,
            name: 'Test User',
            add_time: '2024-01-20 00:00:00',
            update_time: '2024-01-20 00:00:00',
          },
        }),
      });

      await adapter.pushContact(credentials, contactWithProps);

      const callBody = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(callBody.visible_to).toBe(3);
      expect(callBody.label).toBe(5);
    });

    it('should filter out system fields from properties', async () => {
      const contactWithSystemProps = {
        name: 'Test User',
        email: 'test@example.com',
        phone: null,
        properties: {
          id: 'should-be-filtered',
          add_time: 'should-be-filtered',
          update_time: 'should-be-filtered',
          custom_field: 'should-be-kept',
        },
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: {
            id: 104,
            name: 'Test User',
            add_time: '2024-01-20 00:00:00',
            update_time: '2024-01-20 00:00:00',
          },
        }),
      });

      await adapter.pushContact(credentials, contactWithSystemProps);

      const callBody = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(callBody.id).toBeUndefined();
      expect(callBody.add_time).toBeUndefined();
      expect(callBody.custom_field).toBe('should-be-kept');
    });

    it('should throw error on API failure', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        statusText: 'Bad Request',
        json: async () => ({ success: false, error: 'Invalid data' }),
      });

      await expect(adapter.pushContact(credentials, newContact)).rejects.toThrow('Invalid data');
    });

    it('should throw error when success is false', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: false, data: null }),
      });

      await expect(adapter.pushContact(credentials, newContact)).rejects.toThrow(
        'Failed to create contact',
      );
    });
  });

  describe('updateContact', () => {
    const externalId = '1';
    const updateData = {
      name: 'Updated Name',
      email: 'updated@example.com',
      phone: '+1111111111',
    };

    it('should update a contact successfully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: {
            id: 1,
            name: 'Updated Name',
            email: [{ value: 'updated@example.com', primary: true }],
            phone: [{ value: '+1111111111', primary: true }],
            add_time: '2024-01-01 00:00:00',
            update_time: '2024-01-20 00:00:00',
          },
        }),
      });

      const result = await adapter.updateContact(credentials, externalId, updateData);

      expect(result.externalId).toBe('1');
      expect(result.name).toBe('Updated Name');
      expect(mockFetch).toHaveBeenCalledWith(
        `https://company.pipedrive.com/v1/persons/${externalId}`,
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
          success: true,
          data: {
            id: 1,
            name: 'Original Name',
            email: [{ value: 'newemail@example.com', primary: true }],
            add_time: '2024-01-01 00:00:00',
            update_time: '2024-01-20 00:00:00',
          },
        }),
      });

      await adapter.updateContact(credentials, externalId, partialUpdate);

      const callBody = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(callBody.email).toEqual([
        { value: 'newemail@example.com', primary: true, label: 'work' },
      ]);
      expect(callBody.name).toBeUndefined();
    });

    it('should handle null values for email and phone by setting empty arrays', async () => {
      const nullUpdate = { email: null, phone: null };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: {
            id: 1,
            name: 'Test',
            email: [],
            phone: [],
            add_time: '2024-01-01 00:00:00',
            update_time: '2024-01-20 00:00:00',
          },
        }),
      });

      await adapter.updateContact(credentials, externalId, nullUpdate);

      const callBody = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(callBody.email).toEqual([]);
      expect(callBody.phone).toEqual([]);
    });

    it('should throw error when success is false', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: false, data: null }),
      });

      await expect(adapter.updateContact(credentials, externalId, updateData)).rejects.toThrow(
        'Failed to update contact',
      );
    });
  });

  describe('deleteContact', () => {
    it('should delete a contact successfully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, data: { id: 1 } }),
      });

      const result = await adapter.deleteContact(credentials, '1');

      expect(result).toBe(true);
      expect(mockFetch).toHaveBeenCalledWith(
        'https://company.pipedrive.com/v1/persons/1',
        expect.objectContaining({
          method: 'DELETE',
        }),
      );
    });

    it('should throw error on API failure', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        statusText: 'Not Found',
        json: async () => ({ success: false, error: 'Person not found' }),
      });

      await expect(adapter.deleteContact(credentials, '999')).rejects.toThrow('Person not found');
    });
  });

  describe('getDeals', () => {
    const mockPipedriveDeals = {
      success: true,
      data: [
        {
          id: 1,
          title: 'Big Deal',
          value: 50000,
          currency: 'USD',
          status: 'open',
          stage_id: 3,
          person_id: { value: 1, name: 'John Doe' },
          org_id: { value: 10, name: 'Acme Corp' },
          add_time: '2024-01-01 00:00:00',
          update_time: '2024-01-15 00:00:00',
        },
        {
          id: 2,
          title: 'Small Deal',
          value: 5000,
          currency: 'USD',
          status: 'won',
          stage_id: 5,
          person_id: 2,
          org_id: 20,
          add_time: '2024-01-02 00:00:00',
          update_time: '2024-01-16 00:00:00',
        },
      ],
      additional_data: {
        pagination: { start: 0, limit: 100, more_items_in_collection: false },
      },
    };

    it('should fetch deals successfully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockPipedriveDeals,
      });

      const result = await adapter.getDeals(credentials);

      expect(result).toHaveLength(2);
      expect(result[0]).toEqual(
        expect.objectContaining({
          id: '1',
          name: 'Big Deal',
          value: 50000,
          currency: 'USD',
          status: 'open',
          stageId: 3,
          personId: 1,
          organizationId: 10,
        }),
      );
    });

    it('should handle person_id/org_id as numbers', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockPipedriveDeals,
      });

      const result = await adapter.getDeals(credentials);

      // Second deal has person_id and org_id as numbers
      expect(result[1].personId).toBe(2);
      expect(result[1].organizationId).toBe(20);
    });

    it('should include since_timestamp when since date is provided', async () => {
      const since = new Date('2024-01-15T00:00:00Z');

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockPipedriveDeals,
      });

      await adapter.getDeals(credentials, since);

      const callUrl = mockFetch.mock.calls[0][0];
      expect(callUrl).toContain('since_timestamp=');
    });

    it('should handle empty results', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, data: null }),
      });

      const result = await adapter.getDeals(credentials);

      expect(result).toHaveLength(0);
    });

    it('should handle deals without title', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: [
            {
              id: 3,
              title: null,
              value: 10000,
              add_time: '2024-01-01 00:00:00',
              update_time: '2024-01-15 00:00:00',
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
        json: async () => ({ success: false, error: 'No access to deals' }),
      });

      await expect(adapter.getDeals(credentials)).rejects.toThrow('No access to deals');
    });
  });

  describe('createDeal', () => {
    const newDeal = {
      name: 'New Opportunity',
      value: 25000,
      currency: 'EUR',
      status: 'open',
      stageId: 2,
      personId: 1,
      organizationId: 10,
    };

    it('should create a deal successfully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: {
            id: 100,
            title: 'New Opportunity',
            value: 25000,
            currency: 'EUR',
            status: 'open',
            stage_id: 2,
            add_time: '2024-01-20 00:00:00',
            update_time: '2024-01-20 00:00:00',
          },
        }),
      });

      const result = await adapter.createDeal(credentials, newDeal);

      expect(result.id).toBe('100');
      expect(result.name).toBe('New Opportunity');
      expect(result.value).toBe(25000);
      expect(mockFetch).toHaveBeenCalledWith(
        'https://company.pipedrive.com/v1/deals',
        expect.objectContaining({
          method: 'POST',
          body: expect.stringContaining('"title":"New Opportunity"'),
        }),
      );
    });

    it('should map deal fields correctly', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: { id: 101, title: 'Test', add_time: '2024-01-20', update_time: '2024-01-20' },
        }),
      });

      await adapter.createDeal(credentials, newDeal);

      const callBody = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(callBody.title).toBe('New Opportunity');
      expect(callBody.value).toBe(25000);
      expect(callBody.currency).toBe('EUR');
      expect(callBody.status).toBe('open');
      expect(callBody.stage_id).toBe(2);
      expect(callBody.person_id).toBe(1);
      expect(callBody.org_id).toBe(10);
    });

    it('should handle deal without optional fields', async () => {
      const minimalDeal = { name: 'Minimal Deal' };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: {
            id: 102,
            title: 'Minimal Deal',
            add_time: '2024-01-20',
            update_time: '2024-01-20',
          },
        }),
      });

      const result = await adapter.createDeal(credentials, minimalDeal);

      expect(result.id).toBe('102');
      expect(result.value).toBeUndefined();
    });

    it('should throw error when success is false', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: false, data: null }),
      });

      await expect(adapter.createDeal(credentials, newDeal)).rejects.toThrow(
        'Failed to create deal',
      );
    });
  });

  describe('updateDeal', () => {
    const dealId = '1';
    const updateData = {
      name: 'Updated Deal',
      value: 30000,
      status: 'won',
    };

    it('should update a deal successfully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: {
            id: 1,
            title: 'Updated Deal',
            value: 30000,
            status: 'won',
            add_time: '2024-01-01 00:00:00',
            update_time: '2024-01-20 00:00:00',
          },
        }),
      });

      const result = await adapter.updateDeal(credentials, dealId, updateData);

      expect(result.id).toBe('1');
      expect(result.name).toBe('Updated Deal');
      expect(result.value).toBe(30000);
      expect(mockFetch).toHaveBeenCalledWith(
        `https://company.pipedrive.com/v1/deals/${dealId}`,
        expect.objectContaining({
          method: 'PUT',
        }),
      );
    });

    it('should throw error when success is false', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: false, data: null }),
      });

      await expect(adapter.updateDeal(credentials, dealId, updateData)).rejects.toThrow(
        'Failed to update deal',
      );
    });
  });

  describe('webhookHandler', () => {
    it('should process webhook successfully', async () => {
      const payload = {
        v: 1,
        meta: {
          action: 'added',
          object: 'person',
          id: 123,
          company_id: 456,
        },
        current: {
          id: 123,
          name: 'John Doe',
          email: 'john@example.com',
        },
      };

      const result = await adapter.webhookHandler(payload);

      expect(result.success).toBe(true);
      expect(result.event).toBe('person.added');
      expect(result.data).toEqual({
        id: 123,
        name: 'John Doe',
        email: 'john@example.com',
      });
    });

    it('should use payload event field if available', async () => {
      const payload = {
        v: 1,
        event: 'deal.updated',
        meta: { action: 'updated', object: 'deal' },
        current: { id: 1, title: 'Test Deal' },
      };

      const result = await adapter.webhookHandler(payload);

      expect(result.event).toBe('deal.updated');
    });

    it('should handle webhook without current data', async () => {
      const payload = {
        v: 1,
        meta: { action: 'deleted', object: 'person', id: 123 },
        previous: { id: 123, name: 'Deleted User' },
      };

      const result = await adapter.webhookHandler(payload);

      expect(result.success).toBe(true);
      expect(result.data).toBeUndefined();
    });

    it('should handle webhook processing errors gracefully', async () => {
      const result = await adapter.webhookHandler(null as any);

      expect(result.success).toBe(false);
    });
  });

  describe('fetchAppointments', () => {
    const mockPipedriveActivities = {
      success: true,
      data: [
        {
          id: 1,
          subject: 'Sales Call',
          type: 'call',
          due_date: '2024-01-20',
          due_time: '10:00',
          duration: '01:00',
          person_id: 1,
          deal_id: 10,
          done: false,
          add_time: '2024-01-15 00:00:00',
          update_time: '2024-01-18 00:00:00',
        },
        {
          id: 2,
          subject: 'Follow-up Meeting',
          type: 'meeting',
          due_date: '2024-01-21',
          due_time: '14:00',
          duration: '00:30',
          person_id: 2,
          done: false,
          add_time: '2024-01-16 00:00:00',
          update_time: '2024-01-19 00:00:00',
        },
      ],
      additional_data: {
        pagination: { start: 0, limit: 100, more_items_in_collection: false },
      },
    };

    it('should fetch appointments successfully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockPipedriveActivities,
      });

      const result = await adapter.fetchAppointments(credentials);

      expect(result).toHaveLength(2);
      expect(result[0]).toEqual(
        expect.objectContaining({
          externalId: '1',
          subject: 'Sales Call',
          contactId: '1',
        }),
      );
    });

    it('should filter by person_id (contactId)', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockPipedriveActivities,
      });

      await adapter.fetchAppointments(credentials, '1');

      const callUrl = mockFetch.mock.calls[0][0];
      expect(callUrl).toContain('person_id=1');
    });

    it('should include start_date when since date is provided', async () => {
      const since = new Date('2024-01-20T00:00:00Z');

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockPipedriveActivities,
      });

      await adapter.fetchAppointments(credentials, undefined, since);

      const callUrl = mockFetch.mock.calls[0][0];
      expect(callUrl).toContain('start_date=2024-01-20');
    });

    it('should calculate end time from duration', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockPipedriveActivities,
      });

      const result = await adapter.fetchAppointments(credentials);

      // First activity: 10:00 + 1 hour = 11:00
      const startTime = result[0].startTime;
      const endTime = result[0].endTime;
      expect(endTime.getTime() - startTime.getTime()).toBe(60 * 60 * 1000); // 1 hour in ms
    });

    it('should use default 1 hour duration when not specified', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: [
            {
              id: 3,
              subject: 'No Duration',
              due_date: '2024-01-20',
              due_time: '10:00',
              person_id: 1,
              done: false,
            },
          ],
        }),
      });

      const result = await adapter.fetchAppointments(credentials);

      const startTime = result[0].startTime;
      const endTime = result[0].endTime;
      expect(endTime.getTime() - startTime.getTime()).toBe(60 * 60 * 1000); // 1 hour default
    });

    it('should handle empty results', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, data: null }),
      });

      const result = await adapter.fetchAppointments(credentials);

      expect(result).toHaveLength(0);
    });

    it('should handle activities without subject', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: [
            {
              id: 4,
              subject: null,
              due_date: '2024-01-20',
              due_time: '10:00',
              person_id: 1,
              done: false,
            },
          ],
        }),
      });

      const result = await adapter.fetchAppointments(credentials);

      expect(result[0].subject).toBe('Activity');
    });

    it('should throw error on API failure', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        statusText: 'Forbidden',
        json: async () => ({ success: false, error: 'No access to activities' }),
      });

      await expect(adapter.fetchAppointments(credentials)).rejects.toThrow(
        'No access to activities',
      );
    });
  });

  describe('pushAppointment', () => {
    const newAppointment = {
      contactId: '1',
      subject: 'New Meeting',
      startTime: new Date('2024-01-25T10:00:00Z'),
      endTime: new Date('2024-01-25T11:30:00Z'),
    };

    it('should create an appointment successfully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: {
            id: 100,
            subject: 'New Meeting',
            due_date: '2024-01-25',
            due_time: '10:00',
            duration: '01:30',
            type: 'meeting',
            person_id: 1,
          },
        }),
      });

      const result = await adapter.pushAppointment(credentials, newAppointment);

      expect(result.externalId).toBe('100');
      expect(result.subject).toBe('New Meeting');
      expect(result.contactId).toBe('1');
      expect(mockFetch).toHaveBeenCalledWith(
        'https://company.pipedrive.com/v1/activities',
        expect.objectContaining({
          method: 'POST',
          body: expect.stringContaining('"subject":"New Meeting"'),
        }),
      );
    });

    it('should calculate duration correctly', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: { id: 101, subject: 'Test' },
        }),
      });

      await adapter.pushAppointment(credentials, newAppointment);

      const callBody = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(callBody.duration).toBe('01:30'); // 1 hour 30 minutes
    });

    it('should include person_id as number', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: { id: 102, subject: 'Test' },
        }),
      });

      await adapter.pushAppointment(credentials, newAppointment);

      const callBody = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(callBody.person_id).toBe(1); // Parsed as integer
    });

    it('should include type as meeting', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: { id: 103, subject: 'Test' },
        }),
      });

      await adapter.pushAppointment(credentials, newAppointment);

      const callBody = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(callBody.type).toBe('meeting');
    });

    it('should include additional properties', async () => {
      const appointmentWithProps = {
        ...newAppointment,
        properties: { note: 'Important meeting', busy_flag: true },
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: { id: 104, subject: 'Test' },
        }),
      });

      await adapter.pushAppointment(credentials, appointmentWithProps);

      const callBody = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(callBody.note).toBe('Important meeting');
      expect(callBody.busy_flag).toBe(true);
    });

    it('should throw error when success is false', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: false, data: null }),
      });

      await expect(adapter.pushAppointment(credentials, newAppointment)).rejects.toThrow(
        'Failed to create activity',
      );
    });
  });

  describe('sync', () => {
    it('should sync contacts and appointments successfully', async () => {
      // Mock fetchContacts
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: [
            {
              id: 1,
              name: 'Test User',
              email: [{ value: 'test@example.com', primary: true }],
              add_time: '2024-01-01 00:00:00',
              update_time: '2024-01-15 00:00:00',
            },
          ],
        }),
      });

      // Mock fetchAppointments
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: [
            {
              id: 1,
              subject: 'Meeting',
              due_date: '2024-01-20',
              due_time: '10:00',
              person_id: 1,
              done: false,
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
        json: async () => ({ success: true, data: [] }),
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, data: [] }),
      });

      const result = await adapter.sync(credentials, { direction: 'pull' });

      expect(result.success).toBe(true);
    });

    it('should handle bidirectional sync', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, data: [] }),
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, data: [] }),
      });

      const result = await adapter.sync(credentials, { direction: 'bidirectional' });

      expect(result.success).toBe(true);
    });

    it('should handle push direction (skip fetching)', async () => {
      const result = await adapter.sync(credentials, { direction: 'push' });

      expect(result.success).toBe(true);
      expect(result.syncedContacts).toBe(0);
      expect(result.syncedAppointments).toBe(0);
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('should respect since option', async () => {
      const since = new Date('2024-01-15T00:00:00Z');

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, data: [] }),
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, data: [] }),
      });

      await adapter.sync(credentials, { since });

      // Verify since is passed to fetch calls
      const contactsUrl = mockFetch.mock.calls[0][0];
      expect(contactsUrl).toContain('since_timestamp=');
    });

    it('should record appointment sync errors but continue', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: [
            {
              id: 1,
              name: 'Test',
              add_time: '2024-01-01 00:00:00',
              update_time: '2024-01-15 00:00:00',
            },
          ],
        }),
      });
      mockFetch.mockResolvedValueOnce({
        ok: false,
        statusText: 'Forbidden',
        json: async () => ({ success: false, error: 'No access' }),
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
        json: async () => ({ success: false, error: 'Token expired' }),
      });

      const result = await adapter.sync(credentials);

      expect(result.success).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.errors[0]).toContain('Sync failed');
    });
  });
});
