/**
 * Tests for the useDashboard hook
 */

import React from 'react';
import { renderHook, act, waitFor } from '@testing-library/react';

// Mock the auth hook
jest.mock('../use-auth', () => ({
  useTenantId: () => null, // null triggers demo mode
}));

// Mock analytics API
jest.mock('../../api/analytics', () => ({
  analyticsApi: {
    getDashboard: jest.fn(),
    getCallAnalytics: jest.fn(),
    getAppointmentAnalytics: jest.fn(),
  },
}));

// Mock appointments API
jest.mock('../../api/appointments', () => ({
  appointmentsApi: {
    list: jest.fn(),
  },
}));

// Mock calls API
jest.mock('../../api/calls', () => ({
  callsApi: {
    list: jest.fn(),
  },
}));

// Mock dashboard activity-feed types
jest.mock('@/components/dashboard/activity-feed', () => ({}), { virtual: true });

import { useDashboard } from '../use-dashboard';

describe('useDashboard', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.NEXT_PUBLIC_DEMO_MODE = 'true';
  });

  afterEach(() => {
    delete (process.env as Record<string, string | undefined>).NEXT_PUBLIC_DEMO_MODE;
  });

  it('returns initial loading state', () => {
    const { result } = renderHook(() => useDashboard());

    expect(result.current.isLoading).toBe(true);
    expect(result.current.stats).toBeNull();
  });

  it('loads demo dashboard data', async () => {
    const { result } = renderHook(() => useDashboard());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.stats).not.toBeNull();
  });

  it('provides customer stats', async () => {
    const { result } = renderHook(() => useDashboard());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.stats?.customers).toHaveProperty('total');
    expect(result.current.stats?.customers).toHaveProperty('newThisMonth');
    expect(result.current.stats?.customers).toHaveProperty('vipCount');
    expect(result.current.stats?.customers.total).toBe(1234);
  });

  it('provides appointments stats', async () => {
    const { result } = renderHook(() => useDashboard());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.stats?.appointments).toHaveProperty('total');
    expect(result.current.stats?.appointments).toHaveProperty('todayCount');
    expect(result.current.stats?.appointments).toHaveProperty('upcomingCount');
    expect(result.current.stats?.appointments).toHaveProperty('completedThisMonth');
  });

  it('provides calls stats', async () => {
    const { result } = renderHook(() => useDashboard());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.stats?.calls).toHaveProperty('totalCalls');
    expect(result.current.stats?.calls).toHaveProperty('totalDurationSeconds');
    expect(result.current.stats?.calls).toHaveProperty('callsByDirection');
    expect(result.current.stats?.calls).toHaveProperty('callsByOutcome');
  });

  it('provides messages stats', async () => {
    const { result } = renderHook(() => useDashboard());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.stats?.messages).toHaveProperty('totalMessages');
    expect(result.current.stats?.messages).toHaveProperty('messagesByChannel');
  });

  it('provides leads stats', async () => {
    const { result } = renderHook(() => useDashboard());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.stats?.leads).toHaveProperty('total');
    expect(result.current.stats?.leads).toHaveProperty('totalValue');
    expect(result.current.stats?.leads).toHaveProperty('conversionRate');
  });

  it('loads upcoming appointments', async () => {
    const { result } = renderHook(() => useDashboard());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(Array.isArray(result.current.appointments)).toBe(true);
    expect(result.current.appointments.length).toBeGreaterThan(0);
  });

  it('loads recent calls', async () => {
    const { result } = renderHook(() => useDashboard());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(Array.isArray(result.current.calls)).toBe(true);
    expect(result.current.calls.length).toBeGreaterThan(0);
  });

  it('builds activity feed from calls and appointments', async () => {
    const { result } = renderHook(() => useDashboard());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(Array.isArray(result.current.activities)).toBe(true);
    expect(result.current.activities.length).toBeGreaterThan(0);

    // Activities should be sorted by timestamp (most recent first)
    for (let i = 1; i < result.current.activities.length; i++) {
      expect(new Date(result.current.activities[i - 1].timestamp).getTime())
        .toBeGreaterThanOrEqual(new Date(result.current.activities[i].timestamp).getTime());
    }
  });

  it('provides trend data', async () => {
    const { result } = renderHook(() => useDashboard());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.trends).not.toBeNull();
    expect(result.current.trends?.callTrends.length).toBeGreaterThan(0);
    expect(result.current.trends?.appointmentTrends.length).toBeGreaterThan(0);
  });

  it('provides date range control', async () => {
    const { result } = renderHook(() => useDashboard());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.dateRange).toBe('7d');

    act(() => {
      result.current.setDateRange('30d');
    });

    expect(result.current.dateRange).toBe('30d');
  });

  it('provides a refresh function', async () => {
    const { result } = renderHook(() => useDashboard());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    // Should not throw
    act(() => {
      result.current.refresh();
    });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });
  });

  it('formats upcoming appointments with customer names', async () => {
    const { result } = renderHook(() => useDashboard());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    const appointment = result.current.appointments[0];
    if (appointment) {
      expect(appointment).toHaveProperty('customer');
      expect(appointment.customer).toHaveProperty('firstName');
      expect(appointment.customer).toHaveProperty('lastName');
      expect(appointment).toHaveProperty('startTime');
      expect(appointment).toHaveProperty('status');
    }
  });
});
