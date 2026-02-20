/**
 * Tests for the useAppointments hook
 */

import React from 'react';
import { renderHook, act, waitFor } from '@testing-library/react';

// Mock the auth hook
jest.mock('../use-auth', () => ({
  useTenantId: () => null, // null triggers demo mode
}));

// Mock the appointments API
const mockList = jest.fn();
const mockCreate = jest.fn();
const mockPatch = jest.fn();
const mockDeleteFn = jest.fn();
const mockConfirm = jest.fn();
const mockCancel = jest.fn();
const mockComplete = jest.fn();
const mockNoShow = jest.fn();
const mockReschedule = jest.fn();

jest.mock('../../api/appointments', () => ({
  appointmentsApi: {
    list: (...args: unknown[]) => mockList(...args),
    create: (...args: unknown[]) => mockCreate(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    delete: (...args: unknown[]) => mockDeleteFn(...args),
    reschedule: (...args: unknown[]) => mockReschedule(...args),
    status: {
      confirm: (...args: unknown[]) => mockConfirm(...args),
      cancel: (...args: unknown[]) => mockCancel(...args),
      complete: (...args: unknown[]) => mockComplete(...args),
      noShow: (...args: unknown[]) => mockNoShow(...args),
    },
  },
}));

// Need to import after mocks are set up
import { useAppointments } from '../use-appointments';

describe('useAppointments', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Override env for demo mode
    process.env.NEXT_PUBLIC_DEMO_MODE = 'true';
  });

  afterEach(() => {
    delete (process.env as Record<string, string | undefined>).NEXT_PUBLIC_DEMO_MODE;
  });

  it('returns initial loading state', () => {
    const { result } = renderHook(() => useAppointments());

    expect(result.current.isLoading).toBe(true);
    expect(result.current.appointments).toEqual([]);
  });

  it('loads demo appointments when tenantId is null', async () => {
    const { result } = renderHook(() => useAppointments());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    // Demo mode generates 18 mock appointments
    expect(result.current.appointments.length).toBeGreaterThan(0);
    expect(result.current.stats.total).toBeGreaterThan(0);
  });

  it('provides stats with correct structure', async () => {
    const { result } = renderHook(() => useAppointments());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.stats).toHaveProperty('total');
    expect(result.current.stats).toHaveProperty('todayCount');
    expect(result.current.stats).toHaveProperty('confirmedCount');
    expect(result.current.stats).toHaveProperty('scheduledCount');
    expect(result.current.stats).toHaveProperty('completedCount');
    expect(result.current.stats).toHaveProperty('cancelledCount');
  });

  it('provides filter state and update function', async () => {
    const { result } = renderHook(() => useAppointments());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.filters).toEqual({
      status: 'all',
      staffId: 'all',
      serviceId: 'all',
    });

    act(() => {
      result.current.updateFilters({ status: 'confirmed' });
    });

    expect(result.current.filters.status).toBe('confirmed');
  });

  it('provides week navigation functions', async () => {
    const { result } = renderHook(() => useAppointments());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    const initialDate = result.current.currentDate;

    act(() => {
      result.current.goToNextWeek();
    });

    expect(result.current.currentDate.getTime()).toBeGreaterThan(initialDate.getTime());

    act(() => {
      result.current.goToPrevWeek();
    });

    // Should be back to roughly the initial date
    expect(Math.abs(result.current.currentDate.getTime() - initialDate.getTime())).toBeLessThan(1000);
  });

  it('creates appointment in demo mode', async () => {
    const { result } = renderHook(() => useAppointments());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    const initialCount = result.current.appointments.length;

    await act(async () => {
      await result.current.createAppointment({
        customerId: 'cust-1',
        startTime: new Date().toISOString(),
        endTime: new Date(Date.now() + 3600000).toISOString(),
      } as never);
    });

    await waitFor(() => {
      expect(result.current.isMutating).toBe(false);
    });
  });

  it('cancels appointment in demo mode', async () => {
    const { result } = renderHook(() => useAppointments());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    const appointmentId = result.current.appointments[0]?.id;
    if (appointmentId) {
      await act(async () => {
        await result.current.cancelAppointment(appointmentId);
      });

      await waitFor(() => {
        expect(result.current.isMutating).toBe(false);
      });
    }
  });

  it('deletes appointment in demo mode', async () => {
    const { result } = renderHook(() => useAppointments());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    const appointmentId = result.current.appointments[0]?.id;
    if (appointmentId) {
      let success: boolean;
      await act(async () => {
        success = await result.current.deleteAppointment(appointmentId);
      });

      expect(success!).toBe(true);
    }
  });

  it('exposes pagination state', async () => {
    const { result } = renderHook(() => useAppointments());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.page).toBe(1);
    expect(result.current.limit).toBe(100);
    expect(typeof result.current.totalPages).toBe('number');
  });
});
