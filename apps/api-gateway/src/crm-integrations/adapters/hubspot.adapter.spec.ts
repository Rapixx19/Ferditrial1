import 'reflect-metadata';
import { HubSpotAdapter } from './hubspot.adapter.js';
import { CrmCredentials } from './crm-adapter.interface.js';
import { ConfigService } from '@nestjs/config';

// Mock global fetch
const mockFetch = jest.fn();
global.fetch = mockFetch;

// Mock ConfigService
const mockConfigService = {
  get: jest.fn((key: string) => {
    const config: Record<string, string> = {
      HUBSPOT_CLIENT_ID: 'test-client-id',
      HUBSPOT_CLIENT_SECRET: 'test-client-secret',
      HUBSPOT_REDIRECT_URI: 'http://localhost:3000/oauth/callback',
    };
    return config[key];
  }),
} as unknown as ConfigService;

describe('HubSpotAdapter', () => {
  let adapter: HubSpotAdapter;
  let credentials: CrmCredentials;

  beforeEach(() => {
    adapter = new HubSpotAdapter(mockConfigService);
    credentials = {
      accessToken: 'test-access-token',
    };
    mockFetch.mockReset();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('provider', () => {
    it('should have the correct provider name', () => {
      expect(adapter.provider).toBe('hubspot');
    });
  });

  describe('testConnection', () => {
    it('should return success when connection is valid', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ results: [] }),
      });

      const result = await adapter.testConnection(credentials);

      expect(result.success).toBe(true);
      expect(result.message).toBe('Successfully connected to HubSpot');
      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.hubapi.com/crm/v3/objects/contacts?limit=1',
        expect.objectContaining({
          headers: expect.objectContaining({
            Authorization: 'Bearer test-access-token',
          }),
        }),
      );
    });

    it('should return failure when connection fails with error message', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        statusText: 'Unauthorized',
        json: async () => ({ message: 'Invalid access token' }),
      });

      const result = await adapter.testConnection(credentials);

      expect(result.success).toBe(false);
      expect(result.message).toContain('Invalid access token');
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

    it('should use apiKey when accessToken is not provided', async () => {
      const apiKeyCredentials: CrmCredentials = {
        apiKey: 'test-api-key',
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ results: [] }),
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
    // Mock response WITHOUT pagination to avoid triggering the do-while loop
    const mockHubSpotContactsNoPaging = {
      results: [
        {
          id: '123',
          properties: {
            firstname: 'John',
            lastname: 'Doe',
            email: 'john@example.com',
            phone: '+1234567890',
            createdate: '2024-01-01T00:00:00Z',
            lastmodifieddate: '2024-01-15T00:00:00Z',
          },
          createdAt: '2024-01-01T00:00:00Z',
          updatedAt: '2024-01-15T00:00:00Z',
        },
        {
          id: '456',
          properties: {
            firstname: 'Jane',
            lastname: 'Smith',
            email: 'jane@example.com',
            phone: null,
            createdate: '2024-01-02T00:00:00Z',
            lastmodifieddate: '2024-01-16T00:00:00Z',
          },
          createdAt: '2024-01-02T00:00:00Z',
          updatedAt: '2024-01-16T00:00:00Z',
        },
      ],
      // No paging to avoid triggering pagination loop
    };

    it('should fetch contacts successfully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockHubSpotContactsNoPaging,
      });

      const result = await adapter.fetchContacts(credentials);

      expect(result).toHaveLength(2);
      expect(result[0]).toEqual(
        expect.objectContaining({
          externalId: '123',
          name: 'John Doe',
          email: 'john@example.com',
          phone: '+1234567890',
        }),
      );
    });

    it('should filter contacts by since date', async () => {
      const since = new Date('2024-01-16T00:00:00Z');

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockHubSpotContactsNoPaging,
      });

      const result = await adapter.fetchContacts(credentials, since);

      // Only Jane should be returned as she was modified on 2024-01-16
      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('Jane Smith');
    });

    it('should handle pagination', async () => {
      const firstPage = {
        results: [
          {
            id: '1',
            properties: {
              firstname: 'User',
              lastname: 'One',
              email: 'user1@example.com',
              createdate: '2024-01-01T00:00:00Z',
              lastmodifieddate: '2024-01-15T00:00:00Z',
            },
            createdAt: '2024-01-01T00:00:00Z',
            updatedAt: '2024-01-15T00:00:00Z',
          },
        ],
        paging: { next: { after: 'cursor-1' } },
      };

      const secondPage = {
        results: [
          {
            id: '2',
            properties: {
              firstname: 'User',
              lastname: 'Two',
              email: 'user2@example.com',
              createdate: '2024-01-02T00:00:00Z',
              lastmodifieddate: '2024-01-16T00:00:00Z',
            },
            createdAt: '2024-01-02T00:00:00Z',
            updatedAt: '2024-01-16T00:00:00Z',
          },
        ],
        // No paging.next means end of pagination
      };

      mockFetch
        .mockResolvedValueOnce({ ok: true, json: async () => firstPage })
        .mockResolvedValueOnce({ ok: true, json: async () => secondPage });

      const result = await adapter.fetchContacts(credentials, undefined, 10);

      expect(result).toHaveLength(2);
      expect(mockFetch).toHaveBeenCalledTimes(2);
    });

    it('should respect limit parameter', async () => {
      // Return only 1 contact to simulate a limited response
      const singleContactResponse = {
        results: [
          {
            id: '123',
            properties: {
              firstname: 'John',
              lastname: 'Doe',
              email: 'john@example.com',
              phone: '+1234567890',
              createdate: '2024-01-01T00:00:00Z',
              lastmodifieddate: '2024-01-15T00:00:00Z',
            },
            createdAt: '2024-01-01T00:00:00Z',
            updatedAt: '2024-01-15T00:00:00Z',
          },
        ],
        // No paging
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => singleContactResponse,
      });

      const result = await adapter.fetchContacts(credentials, undefined, 1);

      expect(result.length).toBeLessThanOrEqual(1);
    });

    it('should handle empty results', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ results: [] }),
      });

      const result = await adapter.fetchContacts(credentials);

      expect(result).toHaveLength(0);
    });

    it('should throw error on API failure', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
        statusText: 'Internal Server Error',
        json: async () => ({ message: 'Internal server error' }),
        headers: new Map(),
      });

      await expect(adapter.fetchContacts(credentials)).rejects.toThrow('HubSpot: Internal server error');
    });

    it('should handle contacts with missing name parts', async () => {
      const contactsWithMissingNames = {
        results: [
          {
            id: '789',
            properties: {
              firstname: null,
              lastname: null,
              email: 'noname@example.com',
              createdate: '2024-01-01T00:00:00Z',
              lastmodifieddate: '2024-01-15T00:00:00Z',
            },
            createdAt: '2024-01-01T00:00:00Z',
            updatedAt: '2024-01-15T00:00:00Z',
          },
        ],
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => contactsWithMissingNames,
      });

      const result = await adapter.fetchContacts(credentials);

      expect(result[0].name).toBe('Unknown');
    });

    it('should use updatedAt when lastmodifieddate is not present', async () => {
      const contactsWithoutModifiedDate = {
        results: [
          {
            id: '999',
            properties: {
              firstname: 'Test',
              lastname: 'User',
              email: 'test@example.com',
            },
            createdAt: '2024-01-01T00:00:00Z',
            updatedAt: '2024-01-15T00:00:00Z',
          },
        ],
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => contactsWithoutModifiedDate,
      });

      const result = await adapter.fetchContacts(credentials);

      expect(result[0].updatedAt).toEqual(new Date('2024-01-15T00:00:00Z'));
    });
  });

  describe('pushContact', () => {
    const newContact = {
      name: 'New User',
      email: 'new@example.com',
      phone: '+1987654321',
    };

    it('should create a contact successfully', async () => {
      const hubSpotResponse = {
        id: 'new-123',
        properties: {
          firstname: 'New',
          lastname: 'User',
          email: 'new@example.com',
          phone: '+1987654321',
        },
        createdAt: '2024-01-20T00:00:00Z',
        updatedAt: '2024-01-20T00:00:00Z',
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => hubSpotResponse,
      });

      const result = await adapter.pushContact(credentials, newContact);

      expect(result.externalId).toBe('new-123');
      expect(result.name).toBe('New User');
      expect(result.email).toBe('new@example.com');
      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.hubapi.com/crm/v3/objects/contacts',
        expect.objectContaining({
          method: 'POST',
          body: expect.stringContaining('"firstname":"New"'),
        }),
      );
    });

    it('should handle single name correctly', async () => {
      const singleNameContact = {
        name: 'Madonna',
        email: 'madonna@example.com',
        phone: null,
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          id: 'single-123',
          properties: { firstname: 'Madonna' },
          createdAt: '2024-01-20T00:00:00Z',
          updatedAt: '2024-01-20T00:00:00Z',
        }),
      });

      await adapter.pushContact(credentials, singleNameContact);

      expect(mockFetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          body: expect.stringContaining('"firstname":"Madonna"'),
        }),
      );
    });

    it('should handle contact with additional properties', async () => {
      const contactWithProps = {
        name: 'Test User',
        email: 'test@example.com',
        phone: null,
        properties: { company: 'Test Corp', jobtitle: 'Developer' },
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          id: 'props-123',
          properties: { firstname: 'Test', lastname: 'User', company: 'Test Corp' },
          createdAt: '2024-01-20T00:00:00Z',
          updatedAt: '2024-01-20T00:00:00Z',
        }),
      });

      await adapter.pushContact(credentials, contactWithProps);

      const callBody = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(callBody.properties.company).toBe('Test Corp');
      expect(callBody.properties.jobtitle).toBe('Developer');
    });

    it('should throw error on API failure', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        statusText: 'Bad Request',
        json: async () => ({ message: 'Email already exists' }),
      });

      await expect(adapter.pushContact(credentials, newContact)).rejects.toThrow(
        'Email already exists',
      );
    });

    it('should throw error with statusText when no message provided', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        statusText: 'Bad Request',
        json: async () => ({}),
      });

      await expect(adapter.pushContact(credentials, newContact)).rejects.toThrow('Bad Request');
    });
  });

  describe('updateContact', () => {
    const externalId = 'contact-123';
    const updateData = {
      name: 'Updated Name',
      email: 'updated@example.com',
      phone: '+1111111111',
    };

    it('should update a contact successfully', async () => {
      const hubSpotResponse = {
        id: externalId,
        properties: {
          firstname: 'Updated',
          lastname: 'Name',
          email: 'updated@example.com',
          phone: '+1111111111',
        },
        createdAt: '2024-01-01T00:00:00Z',
        updatedAt: '2024-01-20T00:00:00Z',
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => hubSpotResponse,
      });

      const result = await adapter.updateContact(credentials, externalId, updateData);

      expect(result.externalId).toBe(externalId);
      expect(result.name).toBe('Updated Name');
      expect(mockFetch).toHaveBeenCalledWith(
        `https://api.hubapi.com/crm/v3/objects/contacts/${externalId}`,
        expect.objectContaining({
          method: 'PATCH',
        }),
      );
    });

    it('should handle partial updates', async () => {
      const partialUpdate = { email: 'newemail@example.com' };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          id: externalId,
          properties: { email: 'newemail@example.com' },
          createdAt: '2024-01-01T00:00:00Z',
          updatedAt: '2024-01-20T00:00:00Z',
        }),
      });

      await adapter.updateContact(credentials, externalId, partialUpdate);

      const callBody = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(callBody.properties.email).toBe('newemail@example.com');
      expect(callBody.properties.firstname).toBeUndefined();
    });

    it('should handle null values for email and phone', async () => {
      const nullUpdate = { email: null, phone: null };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          id: externalId,
          properties: { email: null, phone: null },
          createdAt: '2024-01-01T00:00:00Z',
          updatedAt: '2024-01-20T00:00:00Z',
        }),
      });

      await adapter.updateContact(credentials, externalId, nullUpdate);

      const callBody = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(callBody.properties.email).toBeNull();
      expect(callBody.properties.phone).toBeNull();
    });

    it('should include additional properties in update', async () => {
      const updateWithProps = {
        properties: { company: 'New Company' },
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          id: externalId,
          properties: { company: 'New Company' },
          createdAt: '2024-01-01T00:00:00Z',
          updatedAt: '2024-01-20T00:00:00Z',
        }),
      });

      await adapter.updateContact(credentials, externalId, updateWithProps);

      const callBody = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(callBody.properties.company).toBe('New Company');
    });

    it('should throw error on API failure', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        statusText: 'Not Found',
        json: async () => ({ message: 'Contact not found' }),
      });

      await expect(adapter.updateContact(credentials, externalId, updateData)).rejects.toThrow(
        'Contact not found',
      );
    });
  });

  describe('fetchAppointments', () => {
    const mockHubSpotMeetings = {
      results: [
        {
          id: 'meeting-1',
          properties: {
            hs_meeting_title: 'Sales Call',
            hs_meeting_start_time: '2024-01-20T10:00:00Z',
            hs_meeting_end_time: '2024-01-20T11:00:00Z',
          },
        },
        {
          id: 'meeting-2',
          properties: {
            hs_meeting_title: 'Follow-up',
            hs_meeting_start_time: '2024-01-21T14:00:00Z',
            hs_meeting_end_time: '2024-01-21T15:00:00Z',
          },
        },
      ],
    };

    it('should fetch appointments successfully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockHubSpotMeetings,
      });

      const result = await adapter.fetchAppointments(credentials);

      expect(result).toHaveLength(2);
      expect(result[0]).toEqual(
        expect.objectContaining({
          externalId: 'meeting-1',
          subject: 'Sales Call',
        }),
      );
    });

    it('should filter appointments by since date', async () => {
      const since = new Date('2024-01-21T00:00:00Z');

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockHubSpotMeetings,
      });

      const result = await adapter.fetchAppointments(credentials, undefined, since);

      expect(result).toHaveLength(1);
      expect(result[0].subject).toBe('Follow-up');
    });

    it('should handle empty results', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ results: [] }),
      });

      const result = await adapter.fetchAppointments(credentials);

      expect(result).toHaveLength(0);
    });

    it('should handle meetings without title', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          results: [
            {
              id: 'meeting-no-title',
              properties: {
                hs_meeting_start_time: '2024-01-20T10:00:00Z',
                hs_meeting_end_time: '2024-01-20T11:00:00Z',
              },
            },
          ],
        }),
      });

      const result = await adapter.fetchAppointments(credentials);

      expect(result[0].subject).toBe('Meeting');
    });

    it('should throw error on API failure', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 403,
        statusText: 'Forbidden',
        json: async () => ({ message: 'Access forbidden' }),
        headers: new Map(),
      });

      await expect(adapter.fetchAppointments(credentials)).rejects.toThrow('HubSpot: Access forbidden');
    });

    it('should use contactId when provided', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockHubSpotMeetings,
      });

      const result = await adapter.fetchAppointments(credentials, 'contact-123');

      expect(result[0].contactId).toBe('contact-123');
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
      const meetingResponse = {
        id: 'new-meeting-123',
        properties: {
          hs_meeting_title: 'New Meeting',
          hs_meeting_start_time: '2024-01-25T10:00:00Z',
          hs_meeting_end_time: '2024-01-25T11:00:00Z',
        },
      };

      // First call creates the meeting
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => meetingResponse,
      });
      // Second call associates the meeting with contact
      mockFetch.mockResolvedValueOnce({ ok: true });

      const result = await adapter.pushAppointment(credentials, newAppointment);

      expect(result.externalId).toBe('new-meeting-123');
      expect(result.subject).toBe('New Meeting');
      expect(mockFetch).toHaveBeenCalledTimes(2);
    });

    it('should handle appointment without contactId', async () => {
      const appointmentWithoutContact = {
        contactId: '',
        subject: 'Solo Meeting',
        startTime: new Date('2024-01-25T10:00:00Z'),
        endTime: new Date('2024-01-25T11:00:00Z'),
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          id: 'solo-meeting',
          properties: { hs_meeting_title: 'Solo Meeting' },
        }),
      });

      await adapter.pushAppointment(credentials, appointmentWithoutContact);

      // Should only call once (no association call)
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });

    it('should include additional properties', async () => {
      const appointmentWithProps = {
        ...newAppointment,
        properties: { hs_meeting_location: 'Conference Room A' },
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          id: 'meeting-with-props',
          properties: { hs_meeting_title: 'New Meeting' },
        }),
      });
      mockFetch.mockResolvedValueOnce({ ok: true });

      await adapter.pushAppointment(credentials, appointmentWithProps);

      const callBody = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(callBody.properties.hs_meeting_location).toBe('Conference Room A');
    });

    it('should throw error on API failure', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        statusText: 'Bad Request',
        json: async () => ({ message: 'Invalid meeting data' }),
      });

      await expect(adapter.pushAppointment(credentials, newAppointment)).rejects.toThrow(
        'Invalid meeting data',
      );
    });

    it('should handle association failure gracefully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          id: 'new-meeting',
          properties: { hs_meeting_title: 'New Meeting' },
        }),
      });
      mockFetch.mockRejectedValueOnce(new Error('Association failed'));

      // Should not throw, just log warning
      const result = await adapter.pushAppointment(credentials, newAppointment);

      expect(result.externalId).toBe('new-meeting');
    });
  });

  describe('sync', () => {
    it('should sync contacts and appointments successfully', async () => {
      // Mock fetchContacts (no pagination)
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          results: [
            {
              id: '1',
              properties: {
                firstname: 'Test',
                lastname: 'User',
                email: 'test@example.com',
                createdate: '2024-01-01T00:00:00Z',
                lastmodifieddate: '2024-01-15T00:00:00Z',
              },
              createdAt: '2024-01-01T00:00:00Z',
              updatedAt: '2024-01-15T00:00:00Z',
            },
          ],
        }),
      });

      // Mock fetchAppointments
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          results: [
            {
              id: 'meeting-1',
              properties: {
                hs_meeting_title: 'Meeting',
                hs_meeting_start_time: '2024-01-20T10:00:00Z',
                hs_meeting_end_time: '2024-01-20T11:00:00Z',
              },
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
        json: async () => ({ results: [] }),
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ results: [] }),
      });

      const result = await adapter.sync(credentials, { direction: 'pull' });

      expect(result.success).toBe(true);
    });

    it('should handle bidirectional sync', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ results: [] }),
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ results: [] }),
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
        json: async () => ({ results: [] }),
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ results: [] }),
      });

      await adapter.sync(credentials, { since });

      // The since filter is applied in fetchContacts/fetchAppointments
      expect(mockFetch).toHaveBeenCalledTimes(2);
    });

    it('should record appointment sync errors but continue', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          results: [
            {
              id: '1',
              properties: {
                firstname: 'Test',
                email: 'test@example.com',
                createdate: '2024-01-01T00:00:00Z',
                lastmodifieddate: '2024-01-15T00:00:00Z',
              },
              createdAt: '2024-01-01T00:00:00Z',
              updatedAt: '2024-01-15T00:00:00Z',
            },
          ],
        }),
      });
      mockFetch.mockResolvedValueOnce({
        ok: false,
        statusText: 'Forbidden',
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
      });

      const result = await adapter.sync(credentials);

      expect(result.success).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.errors[0]).toContain('Sync failed');
    });
  });
});
