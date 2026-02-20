/**
 * Tests for the Leads & Pipelines API modules
 */

import { leadsApi, pipelinesApi } from '../leads';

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

describe('leadsApi', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('list', () => {
    it('calls GET /api/tenants/:tenantId/leads', async () => {
      mockGet.mockResolvedValue({ data: [], total: 0 });

      await leadsApi.list(tenantId);

      expect(mockGet).toHaveBeenCalledWith(`/api/tenants/${tenantId}/leads`, undefined);
    });

    it('passes filters as query params', async () => {
      mockGet.mockResolvedValue({ data: [], total: 0 });

      await leadsApi.list(tenantId, { status: 'new', page: 1 } as Record<string, unknown>);

      expect(mockGet).toHaveBeenCalledWith(`/api/tenants/${tenantId}/leads`, { status: 'new', page: 1 });
    });
  });

  describe('get', () => {
    it('calls GET /api/tenants/:tenantId/leads/:leadId', async () => {
      mockGet.mockResolvedValue({ id: 'l1' });

      await leadsApi.get(tenantId, 'l1');

      expect(mockGet).toHaveBeenCalledWith(`/api/tenants/${tenantId}/leads/l1`);
    });
  });

  describe('getStats', () => {
    it('calls GET /api/tenants/:tenantId/leads/stats', async () => {
      mockGet.mockResolvedValue({ total: 10 });

      await leadsApi.getStats(tenantId, 'pipe-1');

      expect(mockGet).toHaveBeenCalledWith(`/api/tenants/${tenantId}/leads/stats`, { pipelineId: 'pipe-1' });
    });
  });

  describe('create', () => {
    it('calls POST /api/tenants/:tenantId/leads', async () => {
      const input = { name: 'New Lead', source: 'website' };
      mockPost.mockResolvedValue({ id: 'l1', ...input });

      await leadsApi.create(tenantId, input as never);

      expect(mockPost).toHaveBeenCalledWith(`/api/tenants/${tenantId}/leads`, input);
    });
  });

  describe('update', () => {
    it('calls PUT /api/tenants/:tenantId/leads/:leadId', async () => {
      mockPut.mockResolvedValue({ id: 'l1', name: 'Updated' });

      await leadsApi.update(tenantId, 'l1', { name: 'Updated' } as never);

      expect(mockPut).toHaveBeenCalledWith(`/api/tenants/${tenantId}/leads/l1`, { name: 'Updated' });
    });
  });

  describe('delete', () => {
    it('calls DELETE /api/tenants/:tenantId/leads/:leadId', async () => {
      mockDelete.mockResolvedValue(undefined);

      await leadsApi.delete(tenantId, 'l1');

      expect(mockDelete).toHaveBeenCalledWith(`/api/tenants/${tenantId}/leads/l1`);
    });
  });

  describe('moveToStage', () => {
    it('calls POST .../move with stageId and notes', async () => {
      mockPost.mockResolvedValue({ id: 'l1', stageId: 's2' });

      await leadsApi.moveToStage(tenantId, 'l1', 's2', 'Qualified');

      expect(mockPost).toHaveBeenCalledWith(`/api/tenants/${tenantId}/leads/l1/move`, {
        stageId: 's2',
        notes: 'Qualified',
      });
    });
  });

  describe('assign', () => {
    it('calls POST .../assign with staffId', async () => {
      mockPost.mockResolvedValue({ id: 'l1', assignedTo: 'staff-1' });

      await leadsApi.assign(tenantId, 'l1', 'staff-1', 'High priority');

      expect(mockPost).toHaveBeenCalledWith(`/api/tenants/${tenantId}/leads/l1/assign`, {
        staffId: 'staff-1',
        notes: 'High priority',
      });
    });
  });

  describe('convert', () => {
    it('calls POST .../convert with options', async () => {
      mockPost.mockResolvedValue({ lead: { id: 'l1' }, customerId: 'c1' });

      await leadsApi.convert(tenantId, 'l1', { createNewCustomer: true });

      expect(mockPost).toHaveBeenCalledWith(`/api/tenants/${tenantId}/leads/l1/convert`, {
        createNewCustomer: true,
      });
    });
  });

  describe('updateScore', () => {
    it('calls PATCH .../score', async () => {
      mockPatch.mockResolvedValue({ id: 'l1', score: 85 });

      await leadsApi.updateScore(tenantId, 'l1', 85);

      expect(mockPatch).toHaveBeenCalledWith(`/api/tenants/${tenantId}/leads/l1/score`, { score: 85 });
    });
  });

  describe('bulk', () => {
    it('bulk update calls PUT with ids and updates', async () => {
      mockPut.mockResolvedValue({ success: 2, failed: 0 });

      await leadsApi.bulk.update(tenantId, ['l1', 'l2'], { status: 'contacted' } as never);

      expect(mockPut).toHaveBeenCalledWith(`/api/tenants/${tenantId}/leads/bulk/update`, {
        ids: ['l1', 'l2'],
        updates: { status: 'contacted' },
      });
    });

    it('bulk delete calls POST with ids', async () => {
      mockPost.mockResolvedValue({ success: 2, failed: 0 });

      await leadsApi.bulk.delete(tenantId, ['l1', 'l2']);

      expect(mockPost).toHaveBeenCalledWith(`/api/tenants/${tenantId}/leads/bulk/delete`, {
        ids: ['l1', 'l2'],
      });
    });
  });
});

describe('pipelinesApi', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('list', () => {
    it('calls GET /api/tenants/:tenantId/pipelines', async () => {
      mockGet.mockResolvedValue({ data: [], total: 0 });

      await pipelinesApi.list(tenantId);

      expect(mockGet).toHaveBeenCalledWith(`/api/tenants/${tenantId}/pipelines`, { includeInactive: undefined });
    });
  });

  describe('get', () => {
    it('calls GET with pipeline ID', async () => {
      mockGet.mockResolvedValue({ id: 'p1', name: 'Sales' });

      await pipelinesApi.get(tenantId, 'p1');

      expect(mockGet).toHaveBeenCalledWith(`/api/tenants/${tenantId}/pipelines/p1`);
    });
  });

  describe('getDefault', () => {
    it('calls GET /api/tenants/:tenantId/pipelines/default', async () => {
      mockGet.mockResolvedValue({ id: 'p1', isDefault: true });

      await pipelinesApi.getDefault(tenantId);

      expect(mockGet).toHaveBeenCalledWith(`/api/tenants/${tenantId}/pipelines/default`);
    });
  });

  describe('getWithStats', () => {
    it('calls GET .../stats', async () => {
      mockGet.mockResolvedValue({ pipeline: {}, stats: { byStage: {} } });

      await pipelinesApi.getWithStats(tenantId, 'p1');

      expect(mockGet).toHaveBeenCalledWith(`/api/tenants/${tenantId}/pipelines/p1/stats`);
    });
  });

  describe('create', () => {
    it('calls POST /api/tenants/:tenantId/pipelines', async () => {
      mockPost.mockResolvedValue({ id: 'p1', name: 'New Pipeline' });

      await pipelinesApi.create(tenantId, { name: 'New Pipeline' } as never);

      expect(mockPost).toHaveBeenCalledWith(`/api/tenants/${tenantId}/pipelines`, { name: 'New Pipeline' });
    });
  });

  describe('update', () => {
    it('calls PUT with pipeline ID', async () => {
      mockPut.mockResolvedValue({ id: 'p1', name: 'Updated' });

      await pipelinesApi.update(tenantId, 'p1', { name: 'Updated' } as never);

      expect(mockPut).toHaveBeenCalledWith(`/api/tenants/${tenantId}/pipelines/p1`, { name: 'Updated' });
    });
  });

  describe('setDefault', () => {
    it('calls POST .../set-default', async () => {
      mockPost.mockResolvedValue({ id: 'p1', isDefault: true });

      await pipelinesApi.setDefault(tenantId, 'p1');

      expect(mockPost).toHaveBeenCalledWith(`/api/tenants/${tenantId}/pipelines/p1/set-default`);
    });
  });

  describe('delete', () => {
    it('calls DELETE with pipeline ID', async () => {
      mockDelete.mockResolvedValue(undefined);

      await pipelinesApi.delete(tenantId, 'p1');

      expect(mockDelete).toHaveBeenCalledWith(`/api/tenants/${tenantId}/pipelines/p1`);
    });
  });

  describe('stages', () => {
    it('create calls POST with pipeline and stage data', async () => {
      mockPost.mockResolvedValue({ id: 's1', name: 'New Stage' });

      await pipelinesApi.stages.create(tenantId, 'p1', { name: 'New Stage' } as never);

      expect(mockPost).toHaveBeenCalledWith(
        `/api/tenants/${tenantId}/pipelines/p1/stages`,
        { name: 'New Stage' },
      );
    });

    it('update calls PUT with stage ID', async () => {
      mockPut.mockResolvedValue({ id: 's1', name: 'Updated Stage' });

      await pipelinesApi.stages.update(tenantId, 'p1', 's1', { name: 'Updated Stage' } as never);

      expect(mockPut).toHaveBeenCalledWith(
        `/api/tenants/${tenantId}/pipelines/p1/stages/s1`,
        { name: 'Updated Stage' },
      );
    });

    it('delete calls DELETE with stage ID', async () => {
      mockDelete.mockResolvedValue(undefined);

      await pipelinesApi.stages.delete(tenantId, 'p1', 's1');

      expect(mockDelete).toHaveBeenCalledWith(`/api/tenants/${tenantId}/pipelines/p1/stages/s1`);
    });

    it('reorder calls POST with stages array', async () => {
      const stages = [{ id: 's1', position: 0 }, { id: 's2', position: 1 }];
      mockPost.mockResolvedValue(stages);

      await pipelinesApi.stages.reorder(tenantId, 'p1', stages);

      expect(mockPost).toHaveBeenCalledWith(
        `/api/tenants/${tenantId}/pipelines/p1/stages/reorder`,
        { stages },
      );
    });

    it('getLeads calls GET with stage ID', async () => {
      mockGet.mockResolvedValue({ stage: {}, leads: [], total: 0 });

      await pipelinesApi.stages.getLeads(tenantId, 'p1', 's1', { page: 1 });

      expect(mockGet).toHaveBeenCalledWith(
        `/api/tenants/${tenantId}/pipelines/p1/stages/s1/leads`,
        { page: 1 },
      );
    });
  });
});
