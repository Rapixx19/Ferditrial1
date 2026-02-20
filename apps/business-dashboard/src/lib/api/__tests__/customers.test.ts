/**
 * Tests for the Customers API module
 */

import { customersApi } from '../customers';

const mockGet = jest.fn();
const mockPost = jest.fn();
const mockPut = jest.fn();
const mockPatch = jest.fn();
const mockDelete = jest.fn();

jest.mock('../client', () => ({
  __esModule: true,
  default: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    put: (...args: unknown[]) => mockPut(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
  apiClient: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    put: (...args: unknown[]) => mockPut(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

const tenantId = 'tenant-1';

describe('customersApi', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('list', () => {
    it('calls GET /api/tenants/:tenantId/customers', async () => {
      const mockResponse = { data: [], total: 0 };
      mockGet.mockResolvedValue(mockResponse);

      const result = await customersApi.list(tenantId);

      expect(mockGet).toHaveBeenCalledWith(`/api/tenants/${tenantId}/customers`, undefined);
      expect(result).toEqual(mockResponse);
    });

    it('passes filters as query params', async () => {
      mockGet.mockResolvedValue({ data: [], total: 0 });

      await customersApi.list(tenantId, { page: 1, limit: 10, search: 'john' } as Record<string, unknown>);

      expect(mockGet).toHaveBeenCalledWith(
        `/api/tenants/${tenantId}/customers`,
        { page: 1, limit: 10, search: 'john' },
      );
    });
  });

  describe('get', () => {
    it('calls GET /api/tenants/:tenantId/customers/:customerId', async () => {
      const mockCustomer = { id: 'c1', name: 'John' };
      mockGet.mockResolvedValue(mockCustomer);

      const result = await customersApi.get(tenantId, 'c1');

      expect(mockGet).toHaveBeenCalledWith(`/api/tenants/${tenantId}/customers/c1`);
      expect(result).toEqual(mockCustomer);
    });
  });

  describe('create', () => {
    it('calls POST /api/tenants/:tenantId/customers', async () => {
      const input = { name: 'Jane', email: 'jane@test.com', phone: '+1234' };
      const mockResponse = { id: 'c2', ...input };
      mockPost.mockResolvedValue(mockResponse);

      const result = await customersApi.create(tenantId, input);

      expect(mockPost).toHaveBeenCalledWith(`/api/tenants/${tenantId}/customers`, input);
      expect(result).toEqual(mockResponse);
    });
  });

  describe('update', () => {
    it('calls PUT /api/tenants/:tenantId/customers/:customerId', async () => {
      const input = { name: 'Jane Updated' };
      const mockResponse = { id: 'c2', name: 'Jane Updated' };
      mockPut.mockResolvedValue(mockResponse);

      const result = await customersApi.update(tenantId, 'c2', input);

      expect(mockPut).toHaveBeenCalledWith(`/api/tenants/${tenantId}/customers/c2`, input);
      expect(result).toEqual(mockResponse);
    });
  });

  describe('delete', () => {
    it('calls DELETE /api/tenants/:tenantId/customers/:customerId', async () => {
      mockDelete.mockResolvedValue(undefined);

      await customersApi.delete(tenantId, 'c2');

      expect(mockDelete).toHaveBeenCalledWith(`/api/tenants/${tenantId}/customers/c2`);
    });
  });

  describe('restore', () => {
    it('calls POST /api/tenants/:tenantId/customers/:customerId/restore', async () => {
      const mockResponse = { id: 'c2', name: 'Restored' };
      mockPost.mockResolvedValue(mockResponse);

      const result = await customersApi.restore(tenantId, 'c2');

      expect(mockPost).toHaveBeenCalledWith(`/api/tenants/${tenantId}/customers/c2/restore`);
      expect(result).toEqual(mockResponse);
    });
  });

  describe('addTag', () => {
    it('calls POST with encoded tag name', async () => {
      mockPost.mockResolvedValue({ id: 'c1', tags: ['VIP'] });

      await customersApi.addTag(tenantId, 'c1', 'VIP');

      expect(mockPost).toHaveBeenCalledWith(`/api/tenants/${tenantId}/customers/c1/tags/VIP`);
    });
  });

  describe('removeTag', () => {
    it('calls DELETE with encoded tag name', async () => {
      mockDelete.mockResolvedValue({ id: 'c1', tags: [] });

      await customersApi.removeTag(tenantId, 'c1', 'VIP');

      expect(mockDelete).toHaveBeenCalledWith(`/api/tenants/${tenantId}/customers/c1/tags/VIP`);
    });
  });

  describe('blacklist', () => {
    it('calls POST /api/tenants/:tenantId/customers/:customerId/blacklist', async () => {
      mockPost.mockResolvedValue(undefined);

      await customersApi.blacklist(tenantId, 'c1');

      expect(mockPost).toHaveBeenCalledWith(`/api/tenants/${tenantId}/customers/c1/blacklist`);
    });
  });

  describe('bulk', () => {
    it('bulk create calls POST with customers array', async () => {
      const customers = [{ name: 'A' }, { name: 'B' }];
      mockPost.mockResolvedValue({ success: 2, failed: 0 });

      await customersApi.bulk.create(tenantId, customers as never);

      expect(mockPost).toHaveBeenCalledWith(
        `/api/tenants/${tenantId}/customers/bulk/create`,
        { customers },
      );
    });

    it('bulk update calls PUT with customers array', async () => {
      const customers = [{ id: 'c1', name: 'Updated A' }];
      mockPut.mockResolvedValue({ success: 1, failed: 0 });

      await customersApi.bulk.update(tenantId, customers as never);

      expect(mockPut).toHaveBeenCalledWith(
        `/api/tenants/${tenantId}/customers/bulk/update`,
        { customers },
      );
    });

    it('bulk delete calls POST with ids array', async () => {
      mockPost.mockResolvedValue({ success: 2, failed: 0 });

      await customersApi.bulk.delete(tenantId, ['c1', 'c2']);

      expect(mockPost).toHaveBeenCalledWith(
        `/api/tenants/${tenantId}/customers/bulk/delete`,
        { ids: ['c1', 'c2'] },
      );
    });
  });

  describe('context', () => {
    it('get calls GET /api/tenants/:tenantId/customer-contexts/:customerId', async () => {
      const mockContext = { id: 'ctx-1', customerId: 'c1' };
      mockGet.mockResolvedValue(mockContext);

      const result = await customersApi.context.get(tenantId, 'c1');

      expect(mockGet).toHaveBeenCalledWith(`/api/tenants/${tenantId}/customer-contexts/c1`);
      expect(result).toEqual(mockContext);
    });

    it('update calls PATCH /api/tenants/:tenantId/customer-contexts/:customerId', async () => {
      const data = { needsFollowUp: true };
      mockPatch.mockResolvedValue({ id: 'ctx-1', needsFollowUp: true });

      await customersApi.context.update(tenantId, 'c1', data);

      expect(mockPatch).toHaveBeenCalledWith(
        `/api/tenants/${tenantId}/customer-contexts/c1`,
        data,
      );
    });
  });

  describe('notes', () => {
    it('list calls GET with type=note filter', async () => {
      mockGet.mockResolvedValue({ data: [], total: 0 });

      await customersApi.notes.list(tenantId, 'c1');

      expect(mockGet).toHaveBeenCalledWith(
        `/api/tenants/${tenantId}/interactions/customer/c1`,
        { type: 'note', limit: 100 },
      );
    });

    it('create calls POST /api/tenants/:tenantId/interactions', async () => {
      mockPost.mockResolvedValue({ id: 'note-1', summary: 'Test note' });

      await customersApi.notes.create(tenantId, 'c1', 'Test note');

      expect(mockPost).toHaveBeenCalledWith(`/api/tenants/${tenantId}/interactions`, {
        customerId: 'c1',
        type: 'note',
        summary: 'Test note',
        status: 'completed',
      });
    });

    it('update calls PUT /api/tenants/:tenantId/interactions/:noteId', async () => {
      mockPut.mockResolvedValue({ id: 'note-1', summary: 'Updated' });

      await customersApi.notes.update(tenantId, 'note-1', 'Updated');

      expect(mockPut).toHaveBeenCalledWith(`/api/tenants/${tenantId}/interactions/note-1`, {
        summary: 'Updated',
      });
    });

    it('delete calls DELETE /api/tenants/:tenantId/interactions/:noteId', async () => {
      mockDelete.mockResolvedValue(undefined);

      await customersApi.notes.delete(tenantId, 'note-1');

      expect(mockDelete).toHaveBeenCalledWith(`/api/tenants/${tenantId}/interactions/note-1`);
    });
  });
});
