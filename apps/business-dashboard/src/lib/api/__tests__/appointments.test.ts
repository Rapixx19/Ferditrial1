/**
 * Tests for the Appointments API module
 */

import { appointmentsApi } from '../appointments';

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

describe('appointmentsApi', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('list', () => {
    it('calls GET /api/tenants/:tenantId/appointments', async () => {
      const mockResponse = { data: [], total: 0 };
      mockGet.mockResolvedValue(mockResponse);

      const result = await appointmentsApi.list(tenantId);

      expect(mockGet).toHaveBeenCalledWith(`/api/tenants/${tenantId}/appointments`, undefined);
      expect(result).toEqual(mockResponse);
    });

    it('passes filters as query params', async () => {
      mockGet.mockResolvedValue({ data: [], total: 0 });

      await appointmentsApi.list(tenantId, { status: 'confirmed', page: 1 } as Record<string, unknown>);

      expect(mockGet).toHaveBeenCalledWith(
        `/api/tenants/${tenantId}/appointments`,
        { status: 'confirmed', page: 1 },
      );
    });
  });

  describe('get', () => {
    it('calls GET /api/tenants/:tenantId/appointments/:appointmentId', async () => {
      const mockAppt = { id: 'a1', status: 'scheduled' };
      mockGet.mockResolvedValue(mockAppt);

      const result = await appointmentsApi.get(tenantId, 'a1');

      expect(mockGet).toHaveBeenCalledWith(`/api/tenants/${tenantId}/appointments/a1`);
      expect(result).toEqual(mockAppt);
    });
  });

  describe('getByCustomer', () => {
    it('calls GET with customer ID in path', async () => {
      mockGet.mockResolvedValue({ data: [], total: 0 });

      await appointmentsApi.getByCustomer(tenantId, 'c1');

      expect(mockGet).toHaveBeenCalledWith(
        `/api/tenants/${tenantId}/appointments/customer/c1`,
        undefined,
      );
    });
  });

  describe('getUpcoming', () => {
    it('calls GET for upcoming appointments', async () => {
      mockGet.mockResolvedValue([]);

      await appointmentsApi.getUpcoming(tenantId, 'c1');

      expect(mockGet).toHaveBeenCalledWith(
        `/api/tenants/${tenantId}/appointments/customer/c1/upcoming`,
      );
    });
  });

  describe('getAvailability', () => {
    it('calls GET with date, serviceId, and staffId params', async () => {
      mockGet.mockResolvedValue([]);

      await appointmentsApi.getAvailability(tenantId, '2026-01-28', 'svc-1', 'staff-1');

      expect(mockGet).toHaveBeenCalledWith(
        `/api/tenants/${tenantId}/appointments/availability`,
        { date: '2026-01-28', serviceId: 'svc-1', staffId: 'staff-1' },
      );
    });
  });

  describe('create', () => {
    it('calls POST /api/tenants/:tenantId/appointments', async () => {
      const input = { customerId: 'c1', startTime: '2026-01-28T10:00:00Z', endTime: '2026-01-28T11:00:00Z' };
      const mockResponse = { id: 'a1', ...input };
      mockPost.mockResolvedValue(mockResponse);

      const result = await appointmentsApi.create(tenantId, input as never);

      expect(mockPost).toHaveBeenCalledWith(`/api/tenants/${tenantId}/appointments`, input);
      expect(result).toEqual(mockResponse);
    });
  });

  describe('update', () => {
    it('calls PUT /api/tenants/:tenantId/appointments/:appointmentId', async () => {
      const input = { notes: 'Updated notes' };
      mockPut.mockResolvedValue({ id: 'a1', notes: 'Updated notes' });

      await appointmentsApi.update(tenantId, 'a1', input as never);

      expect(mockPut).toHaveBeenCalledWith(`/api/tenants/${tenantId}/appointments/a1`, input);
    });
  });

  describe('patch', () => {
    it('calls PATCH /api/tenants/:tenantId/appointments/:appointmentId', async () => {
      const input = { notes: 'Patched' };
      mockPatch.mockResolvedValue({ id: 'a1', notes: 'Patched' });

      await appointmentsApi.patch(tenantId, 'a1', input);

      expect(mockPatch).toHaveBeenCalledWith(`/api/tenants/${tenantId}/appointments/a1`, input);
    });
  });

  describe('delete', () => {
    it('calls DELETE /api/tenants/:tenantId/appointments/:appointmentId', async () => {
      mockDelete.mockResolvedValue(undefined);

      await appointmentsApi.delete(tenantId, 'a1');

      expect(mockDelete).toHaveBeenCalledWith(`/api/tenants/${tenantId}/appointments/a1`);
    });
  });

  describe('restore', () => {
    it('calls POST /api/tenants/:tenantId/appointments/:appointmentId/restore', async () => {
      mockPost.mockResolvedValue({ id: 'a1', status: 'scheduled' });

      await appointmentsApi.restore(tenantId, 'a1');

      expect(mockPost).toHaveBeenCalledWith(`/api/tenants/${tenantId}/appointments/a1/restore`);
    });
  });

  describe('status', () => {
    it('confirm calls POST .../confirm', async () => {
      mockPost.mockResolvedValue({ id: 'a1', status: 'confirmed' });

      await appointmentsApi.status.confirm(tenantId, 'a1');

      expect(mockPost).toHaveBeenCalledWith(`/api/tenants/${tenantId}/appointments/a1/confirm`);
    });

    it('cancel calls POST .../cancel', async () => {
      mockPost.mockResolvedValue({ id: 'a1', status: 'cancelled' });

      await appointmentsApi.status.cancel(tenantId, 'a1');

      expect(mockPost).toHaveBeenCalledWith(`/api/tenants/${tenantId}/appointments/a1/cancel`);
    });

    it('complete calls POST .../complete', async () => {
      mockPost.mockResolvedValue({ id: 'a1', status: 'completed' });

      await appointmentsApi.status.complete(tenantId, 'a1');

      expect(mockPost).toHaveBeenCalledWith(`/api/tenants/${tenantId}/appointments/a1/complete`);
    });

    it('noShow calls POST .../no-show', async () => {
      mockPost.mockResolvedValue({ id: 'a1', status: 'no_show' });

      await appointmentsApi.status.noShow(tenantId, 'a1');

      expect(mockPost).toHaveBeenCalledWith(`/api/tenants/${tenantId}/appointments/a1/no-show`);
    });
  });

  describe('reschedule', () => {
    it('calls PATCH .../reschedule with new times', async () => {
      const data = { startTime: '2026-01-29T10:00:00Z', endTime: '2026-01-29T11:00:00Z' };
      mockPatch.mockResolvedValue({ originalDate: '', newDate: '', appointment: { id: 'a1' } });

      await appointmentsApi.reschedule(tenantId, 'a1', data);

      expect(mockPatch).toHaveBeenCalledWith(
        `/api/tenants/${tenantId}/appointments/a1/reschedule`,
        data,
      );
    });
  });

  describe('recurring', () => {
    it('create calls POST /api/tenants/:tenantId/appointments/recurring', async () => {
      const data = {
        customerId: 'c1',
        startTime: '2026-01-28T10:00:00Z',
        recurrencePattern: 'weekly',
      };
      mockPost.mockResolvedValue({ groupId: 'g1', seriesId: 's1', appointments: [] });

      await appointmentsApi.recurring.create(tenantId, data);

      expect(mockPost).toHaveBeenCalledWith(`/api/tenants/${tenantId}/appointments/recurring`, data);
    });

    it('getSeries calls GET with groupId', async () => {
      mockGet.mockResolvedValue({ data: [], total: 0 });

      await appointmentsApi.recurring.getSeries(tenantId, 'g1');

      expect(mockGet).toHaveBeenCalledWith(
        `/api/tenants/${tenantId}/appointments/series/g1`,
        undefined,
      );
    });

    it('cancelSeries calls DELETE with groupId', async () => {
      mockDelete.mockResolvedValue({ cancelledCount: 5 });

      await appointmentsApi.recurring.cancelSeries(tenantId, 'g1');

      expect(mockDelete).toHaveBeenCalledWith(`/api/tenants/${tenantId}/appointments/series/g1`);
    });
  });

  describe('bulk', () => {
    it('bulk create calls POST /api/tenants/:tenantId/appointments/bulk', async () => {
      const appointments = [{ customerId: 'c1', startTime: '', endTime: '' }];
      mockPost.mockResolvedValue([]);

      await appointmentsApi.bulk.create(tenantId, appointments as never);

      expect(mockPost).toHaveBeenCalledWith(
        `/api/tenants/${tenantId}/appointments/bulk`,
        appointments,
      );
    });

    it('bulk delete calls POST with ids', async () => {
      mockPost.mockResolvedValue(undefined);

      await appointmentsApi.bulk.delete(tenantId, ['a1', 'a2']);

      expect(mockPost).toHaveBeenCalledWith(
        `/api/tenants/${tenantId}/appointments/bulk/delete`,
        { ids: ['a1', 'a2'] },
      );
    });
  });
});
