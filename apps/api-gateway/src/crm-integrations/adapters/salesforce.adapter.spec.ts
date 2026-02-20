import 'reflect-metadata';
import { SalesforceAdapter } from './salesforce.adapter.js';
import { CrmCredentials } from './crm-adapter.interface.js';

// Mock global fetch
const mockFetch = jest.fn();
global.fetch = mockFetch;

describe('SalesforceAdapter', () => {
  let adapter: SalesforceAdapter;
  let credentials: CrmCredentials;

  beforeEach(() => {
    adapter = new SalesforceAdapter();
    credentials = {
      accessToken: 'test-access-token',
      instanceUrl: 'https://test.salesforce.com',
    };
    mockFetch.mockReset();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('provider', () => {
    it('should have the correct provider name', () => {
      expect(adapter.provider).toBe('salesforce');
    });
  });

  describe('testConnection', () => {
    it('should return success when connection is valid', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ name: 'Contact' }),
      });

      const result = await adapter.testConnection(credentials);

      expect(result.success).toBe(true);
      expect(result.message).toBe('Successfully connected to Salesforce');
      expect(mockFetch).toHaveBeenCalledWith(
        'https://test.salesforce.com/services/data/v59.0/sobjects/Contact/describe',
        expect.objectContaining({
          headers: expect.objectContaining({
            Authorization: 'Bearer test-access-token',
          }),
        }),
      );
    });

    it('should return failure when instanceUrl is missing', async () => {
      const credentialsWithoutUrl: CrmCredentials = {
        accessToken: 'test-token',
      };

      const result = await adapter.testConnection(credentialsWithoutUrl);

      expect(result.success).toBe(false);
      expect(result.message).toBe('Salesforce instance URL is required');
    });

    it('should return failure when connection fails with error message', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        statusText: 'Unauthorized',
        json: async () => [{ message: 'Invalid session' }],
      });

      const result = await adapter.testConnection(credentials);

      expect(result.success).toBe(false);
      expect(result.message).toContain('Invalid session');
    });

    it('should return failure when connection fails without error message', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        statusText: 'Unauthorized',
        json: async () => [],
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
    const mockSalesforceContacts = {
      records: [
        {
          Id: '003xx000001ABC',
          Name: 'John Doe',
          Email: 'john@example.com',
          Phone: '+1234567890',
          CreatedDate: '2024-01-01T00:00:00.000+0000',
          LastModifiedDate: '2024-01-15T00:00:00.000+0000',
        },
        {
          Id: '003xx000001DEF',
          Name: 'Jane Smith',
          Email: 'jane@example.com',
          Phone: null,
          CreatedDate: '2024-01-02T00:00:00.000+0000',
          LastModifiedDate: '2024-01-16T00:00:00.000+0000',
        },
      ],
      totalSize: 2,
      done: true,
    };

    it('should fetch contacts successfully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockSalesforceContacts,
      });

      const result = await adapter.fetchContacts(credentials);

      expect(result).toHaveLength(2);
      expect(result[0]).toEqual(
        expect.objectContaining({
          externalId: '003xx000001ABC',
          name: 'John Doe',
          email: 'john@example.com',
          phone: '+1234567890',
        }),
      );
    });

    it('should build query with since date filter', async () => {
      const since = new Date('2024-01-15T00:00:00Z');

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ records: [], totalSize: 0, done: true }),
      });

      await adapter.fetchContacts(credentials, since);

      const callUrl = mockFetch.mock.calls[0][0];
      expect(callUrl).toContain('LastModifiedDate');
      expect(callUrl).toContain(encodeURIComponent('>='));
    });

    it('should respect limit parameter', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockSalesforceContacts,
      });

      await adapter.fetchContacts(credentials, undefined, 50);

      const callUrl = mockFetch.mock.calls[0][0];
      expect(callUrl).toContain('LIMIT%2050');
    });

    it('should handle empty results', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ records: [], totalSize: 0, done: true }),
      });

      const result = await adapter.fetchContacts(credentials);

      expect(result).toHaveLength(0);
    });

    it('should handle contacts with missing Name', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          records: [
            {
              Id: '003xx000001GHI',
              Name: null,
              Email: 'noname@example.com',
              CreatedDate: '2024-01-01T00:00:00.000+0000',
              LastModifiedDate: '2024-01-15T00:00:00.000+0000',
            },
          ],
          totalSize: 1,
          done: true,
        }),
      });

      const result = await adapter.fetchContacts(credentials);

      expect(result[0].name).toBe('Unknown');
    });

    it('should throw error on API failure', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        statusText: 'Bad Request',
        json: async () => [{ message: 'Invalid SOQL query' }],
      });

      await expect(adapter.fetchContacts(credentials)).rejects.toThrow('Invalid SOQL query');
    });

    it('should throw error with statusText when no message', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        statusText: 'Server Error',
        json: async () => [],
      });

      await expect(adapter.fetchContacts(credentials)).rejects.toThrow('Server Error');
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
        json: async () => ({ id: '003xx000001NEW', success: true }),
      });

      const result = await adapter.pushContact(credentials, newContact);

      expect(result.externalId).toBe('003xx000001NEW');
      expect(result.name).toBe('New User');
      expect(result.email).toBe('new@example.com');
      expect(mockFetch).toHaveBeenCalledWith(
        'https://test.salesforce.com/services/data/v59.0/sobjects/Contact',
        expect.objectContaining({
          method: 'POST',
          body: expect.stringContaining('"FirstName":"New"'),
        }),
      );
    });

    it('should handle single name correctly', async () => {
      const singleNameContact = {
        name: 'Prince',
        email: 'prince@example.com',
        phone: null,
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ id: '003xx000001PRINCE', success: true }),
      });

      await adapter.pushContact(credentials, singleNameContact);

      const callBody = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(callBody.FirstName).toBe('Prince');
      // When no last name, use full name as LastName
      expect(callBody.LastName).toBe('Prince');
    });

    it('should handle multi-part last name', async () => {
      const multiPartNameContact = {
        name: 'Jean Claude Van Damme',
        email: 'jcvd@example.com',
        phone: null,
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ id: '003xx000001JCVD', success: true }),
      });

      await adapter.pushContact(credentials, multiPartNameContact);

      const callBody = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(callBody.FirstName).toBe('Jean');
      expect(callBody.LastName).toBe('Claude Van Damme');
    });

    it('should handle contact with additional properties', async () => {
      const contactWithProps = {
        name: 'Test User',
        email: 'test@example.com',
        phone: null,
        properties: { Department: 'Sales', Title: 'Manager' },
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ id: '003xx000001PROPS', success: true }),
      });

      await adapter.pushContact(credentials, contactWithProps);

      const callBody = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(callBody.Department).toBe('Sales');
      expect(callBody.Title).toBe('Manager');
    });

    it('should filter out system fields from properties', async () => {
      const contactWithSystemProps = {
        name: 'Test User',
        email: 'test@example.com',
        phone: null,
        properties: {
          Id: 'should-be-filtered',
          CreatedDate: 'should-be-filtered',
          LastModifiedDate: 'should-be-filtered',
          Name: 'should-be-filtered',
          CustomField: 'should-be-kept',
        },
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ id: '003xx000001FILTER', success: true }),
      });

      await adapter.pushContact(credentials, contactWithSystemProps);

      const callBody = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(callBody.Id).toBeUndefined();
      expect(callBody.CreatedDate).toBeUndefined();
      expect(callBody.CustomField).toBe('should-be-kept');
    });

    it('should throw error on API failure', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        statusText: 'Bad Request',
        json: async () => [{ message: 'Required fields missing' }],
      });

      await expect(adapter.pushContact(credentials, newContact)).rejects.toThrow(
        'Required fields missing',
      );
    });
  });

  describe('updateContact', () => {
    const externalId = '003xx000001ABC';
    const updateData = {
      name: 'Updated Name',
      email: 'updated@example.com',
      phone: '+1111111111',
    };

    it('should update a contact successfully', async () => {
      // PATCH returns 204 with no body
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 204,
      });
      // GET to fetch updated contact
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          Id: externalId,
          Name: 'Updated Name',
          Email: 'updated@example.com',
          Phone: '+1111111111',
          CreatedDate: '2024-01-01T00:00:00.000+0000',
          LastModifiedDate: '2024-01-20T00:00:00.000+0000',
        }),
      });

      const result = await adapter.updateContact(credentials, externalId, updateData);

      expect(result.externalId).toBe(externalId);
      expect(result.name).toBe('Updated Name');
      expect(mockFetch).toHaveBeenCalledWith(
        `https://test.salesforce.com/services/data/v59.0/sobjects/Contact/${externalId}`,
        expect.objectContaining({
          method: 'PATCH',
        }),
      );
    });

    it('should handle partial updates', async () => {
      const partialUpdate = { email: 'newemail@example.com' };

      mockFetch.mockResolvedValueOnce({ ok: true, status: 204 });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          Id: externalId,
          Name: 'Original Name',
          Email: 'newemail@example.com',
          CreatedDate: '2024-01-01T00:00:00.000+0000',
          LastModifiedDate: '2024-01-20T00:00:00.000+0000',
        }),
      });

      await adapter.updateContact(credentials, externalId, partialUpdate);

      const callBody = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(callBody.Email).toBe('newemail@example.com');
      expect(callBody.FirstName).toBeUndefined();
    });

    it('should handle null values for email and phone', async () => {
      const nullUpdate = { email: null, phone: null };

      mockFetch.mockResolvedValueOnce({ ok: true, status: 204 });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          Id: externalId,
          Name: 'Test',
          Email: null,
          Phone: null,
          CreatedDate: '2024-01-01T00:00:00.000+0000',
          LastModifiedDate: '2024-01-20T00:00:00.000+0000',
        }),
      });

      await adapter.updateContact(credentials, externalId, nullUpdate);

      const callBody = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(callBody.Email).toBeNull();
      expect(callBody.Phone).toBeNull();
    });

    it('should include additional properties in update', async () => {
      const updateWithProps = {
        properties: { Department: 'Engineering' },
      };

      mockFetch.mockResolvedValueOnce({ ok: true, status: 204 });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          Id: externalId,
          Name: 'Test',
          CreatedDate: '2024-01-01T00:00:00.000+0000',
          LastModifiedDate: '2024-01-20T00:00:00.000+0000',
        }),
      });

      await adapter.updateContact(credentials, externalId, updateWithProps);

      const callBody = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(callBody.Department).toBe('Engineering');
    });

    it('should throw error on PATCH API failure', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 400,
        statusText: 'Bad Request',
        json: async () => [{ message: 'Field not updateable' }],
      });

      await expect(adapter.updateContact(credentials, externalId, updateData)).rejects.toThrow(
        'Field not updateable',
      );
    });

    it('should throw error when fetching updated contact fails', async () => {
      mockFetch.mockResolvedValueOnce({ ok: true, status: 204 });
      mockFetch.mockResolvedValueOnce({
        ok: false,
        statusText: 'Not Found',
      });

      await expect(adapter.updateContact(credentials, externalId, updateData)).rejects.toThrow(
        'Failed to fetch updated contact',
      );
    });
  });

  describe('fetchAppointments', () => {
    const mockSalesforceEvents = {
      records: [
        {
          Id: '00Uxx000001ABC',
          Subject: 'Sales Meeting',
          WhoId: '003xx000001ABC',
          StartDateTime: '2024-01-20T10:00:00.000+0000',
          EndDateTime: '2024-01-20T11:00:00.000+0000',
          CreatedDate: '2024-01-15T00:00:00.000+0000',
        },
        {
          Id: '00Uxx000001DEF',
          Subject: 'Follow-up Call',
          WhoId: '003xx000001DEF',
          StartDateTime: '2024-01-21T14:00:00.000+0000',
          EndDateTime: '2024-01-21T15:00:00.000+0000',
          CreatedDate: '2024-01-16T00:00:00.000+0000',
        },
      ],
      totalSize: 2,
      done: true,
    };

    it('should fetch appointments successfully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockSalesforceEvents,
      });

      const result = await adapter.fetchAppointments(credentials);

      expect(result).toHaveLength(2);
      expect(result[0]).toEqual(
        expect.objectContaining({
          externalId: '00Uxx000001ABC',
          subject: 'Sales Meeting',
          contactId: '003xx000001ABC',
        }),
      );
    });

    it('should filter by contactId', async () => {
      const contactId = '003xx000001ABC';

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockSalesforceEvents,
      });

      await adapter.fetchAppointments(credentials, contactId);

      const callUrl = mockFetch.mock.calls[0][0];
      expect(callUrl).toContain(encodeURIComponent(`WhoId = '${contactId}'`));
    });

    it('should filter by since date', async () => {
      const since = new Date('2024-01-21T00:00:00Z');

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockSalesforceEvents,
      });

      await adapter.fetchAppointments(credentials, undefined, since);

      const callUrl = mockFetch.mock.calls[0][0];
      expect(callUrl).toContain('StartDateTime');
      expect(callUrl).toContain(encodeURIComponent('>='));
    });

    it('should combine contactId and since filters', async () => {
      const contactId = '003xx000001ABC';
      const since = new Date('2024-01-20T00:00:00Z');

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ records: [], totalSize: 0, done: true }),
      });

      await adapter.fetchAppointments(credentials, contactId, since);

      const callUrl = mockFetch.mock.calls[0][0];
      expect(callUrl).toContain(encodeURIComponent('AND'));
    });

    it('should handle empty results', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ records: [], totalSize: 0, done: true }),
      });

      const result = await adapter.fetchAppointments(credentials);

      expect(result).toHaveLength(0);
    });

    it('should handle events without Subject', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          records: [
            {
              Id: '00Uxx000001GHI',
              Subject: null,
              StartDateTime: '2024-01-20T10:00:00.000+0000',
              EndDateTime: '2024-01-20T11:00:00.000+0000',
              CreatedDate: '2024-01-15T00:00:00.000+0000',
            },
          ],
          totalSize: 1,
          done: true,
        }),
      });

      const result = await adapter.fetchAppointments(credentials);

      expect(result[0].subject).toBe('Event');
    });

    it('should handle events without WhoId', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          records: [
            {
              Id: '00Uxx000001JKL',
              Subject: 'Team Meeting',
              WhoId: null,
              StartDateTime: '2024-01-20T10:00:00.000+0000',
              EndDateTime: '2024-01-20T11:00:00.000+0000',
              CreatedDate: '2024-01-15T00:00:00.000+0000',
            },
          ],
          totalSize: 1,
          done: true,
        }),
      });

      const result = await adapter.fetchAppointments(credentials);

      expect(result[0].contactId).toBe('');
    });

    it('should throw error on API failure', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        statusText: 'Forbidden',
        json: async () => [{ message: 'Insufficient access' }],
      });

      await expect(adapter.fetchAppointments(credentials)).rejects.toThrow('Insufficient access');
    });
  });

  describe('pushAppointment', () => {
    const newAppointment = {
      contactId: '003xx000001ABC',
      subject: 'New Meeting',
      startTime: new Date('2024-01-25T10:00:00Z'),
      endTime: new Date('2024-01-25T11:00:00Z'),
    };

    it('should create an appointment successfully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ id: '00Uxx000001NEW', success: true }),
      });

      const result = await adapter.pushAppointment(credentials, newAppointment);

      expect(result.externalId).toBe('00Uxx000001NEW');
      expect(result.subject).toBe('New Meeting');
      expect(result.contactId).toBe('003xx000001ABC');
      expect(mockFetch).toHaveBeenCalledWith(
        'https://test.salesforce.com/services/data/v59.0/sobjects/Event',
        expect.objectContaining({
          method: 'POST',
          body: expect.stringContaining('"Subject":"New Meeting"'),
        }),
      );
    });

    it('should include WhoId in payload', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ id: '00Uxx000001TEST', success: true }),
      });

      await adapter.pushAppointment(credentials, newAppointment);

      const callBody = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(callBody.WhoId).toBe('003xx000001ABC');
    });

    it('should include StartDateTime and EndDateTime in ISO format', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ id: '00Uxx000001DATE', success: true }),
      });

      await adapter.pushAppointment(credentials, newAppointment);

      const callBody = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(callBody.StartDateTime).toBe('2024-01-25T10:00:00.000Z');
      expect(callBody.EndDateTime).toBe('2024-01-25T11:00:00.000Z');
    });

    it('should include additional properties', async () => {
      const appointmentWithProps = {
        ...newAppointment,
        properties: { Location: 'Conference Room A', Description: 'Quarterly review' },
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ id: '00Uxx000001PROPS', success: true }),
      });

      await adapter.pushAppointment(credentials, appointmentWithProps);

      const callBody = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(callBody.Location).toBe('Conference Room A');
      expect(callBody.Description).toBe('Quarterly review');
    });

    it('should throw error on API failure', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        statusText: 'Bad Request',
        json: async () => [{ message: 'Invalid event data' }],
      });

      await expect(adapter.pushAppointment(credentials, newAppointment)).rejects.toThrow(
        'Invalid event data',
      );
    });
  });

  describe('sync', () => {
    it('should sync contacts and appointments successfully', async () => {
      // Mock fetchContacts
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          records: [
            {
              Id: '003xx000001ABC',
              Name: 'Test User',
              Email: 'test@example.com',
              CreatedDate: '2024-01-01T00:00:00.000+0000',
              LastModifiedDate: '2024-01-15T00:00:00.000+0000',
            },
          ],
          totalSize: 1,
          done: true,
        }),
      });

      // Mock fetchAppointments
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          records: [
            {
              Id: '00Uxx000001ABC',
              Subject: 'Meeting',
              StartDateTime: '2024-01-20T10:00:00.000+0000',
              EndDateTime: '2024-01-20T11:00:00.000+0000',
              CreatedDate: '2024-01-15T00:00:00.000+0000',
            },
          ],
          totalSize: 1,
          done: true,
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
        json: async () => ({ records: [], totalSize: 0, done: true }),
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ records: [], totalSize: 0, done: true }),
      });

      const result = await adapter.sync(credentials, { direction: 'pull' });

      expect(result.success).toBe(true);
    });

    it('should handle bidirectional sync', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ records: [], totalSize: 0, done: true }),
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ records: [], totalSize: 0, done: true }),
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
        json: async () => ({ records: [], totalSize: 0, done: true }),
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ records: [], totalSize: 0, done: true }),
      });

      await adapter.sync(credentials, { since });

      expect(mockFetch).toHaveBeenCalledTimes(2);
    });

    it('should record appointment sync errors but continue', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          records: [
            {
              Id: '003xx000001ABC',
              Name: 'Test',
              CreatedDate: '2024-01-01T00:00:00.000+0000',
              LastModifiedDate: '2024-01-15T00:00:00.000+0000',
            },
          ],
          totalSize: 1,
          done: true,
        }),
      });
      mockFetch.mockResolvedValueOnce({
        ok: false,
        statusText: 'Forbidden',
        json: async () => [{ message: 'No access to events' }],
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
        json: async () => [{ message: 'Session expired' }],
      });

      const result = await adapter.sync(credentials);

      expect(result.success).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.errors[0]).toContain('Sync failed');
    });
  });
});
