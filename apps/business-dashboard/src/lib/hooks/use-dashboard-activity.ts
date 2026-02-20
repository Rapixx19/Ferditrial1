'use client';

import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { appointmentsApi } from '../api/appointments';
import { callsApi } from '../api/calls';
import { useTenantId } from './use-auth';
import { shouldUseMockData, demoDelay } from '../demo-mode';
import { queryKeys } from '../query-client';
import { getMockAppointments, getMockCalls } from '../mock-data';
import type { Appointment, Call } from '@/types';
import type { Activity, ActivityType } from '@/components/dashboard/activity-feed';

function buildActivityFromCalls(calls: Call[]): Activity[] {
  return calls.map((call) => ({
    id: call.id,
    type: 'call' as ActivityType,
    title: `Call ${call.direction === 'inbound' ? 'received from' : 'made to'} ${call.phoneNumber || 'unknown'}`,
    description: call.vapiSummary || `Duration: ${Math.floor((call.durationSeconds || 0) / 60)}m ${(call.durationSeconds || 0) % 60}s`,
    timestamp: call.createdAt,
    status: call.outcome === 'completed' ? 'success' : call.outcome === 'failed' ? 'error' : 'info',
    link: `/calls/${call.id}`,
  }));
}

function buildActivityFromAppointments(appointments: Appointment[]): Activity[] {
  return appointments.map((apt) => ({
    id: apt.id,
    type: 'appointment' as ActivityType,
    title: `Appointment ${apt.status} - ${apt.customer?.name || 'Unknown Customer'}`,
    description: apt.service?.name,
    timestamp: apt.updatedAt || apt.createdAt,
    status:
      apt.status === 'completed'
        ? 'success'
        : apt.status === 'cancelled'
          ? 'error'
          : apt.status === 'confirmed'
            ? 'success'
            : 'info',
    link: `/appointments/${apt.id}`,
  }));
}

/**
 * Hook for fetching upcoming appointments for the dashboard
 */
export function useDashboardAppointments() {
  const tenantId = useTenantId();
  const useMockData = shouldUseMockData(tenantId);

  const query = useQuery<Appointment[], Error>({
    queryKey: queryKeys.dashboard.appointments(),
    queryFn: async () => {
      if (useMockData) {
        await demoDelay(300);
        return getMockAppointments();
      }

      const response = await appointmentsApi.list(tenantId!, {
        startDate: new Date().toISOString(),
        status: 'scheduled' as const,
        limit: 10,
        page: 1,
      });

      return response.data || [];
    },
    staleTime: 2 * 60 * 1000, // 2 minutes
  });

  // Format upcoming appointments for the component
  const upcomingAppointments = useMemo(() => {
    if (!query.data) return [];

    return query.data
      .filter((apt) => ['scheduled', 'confirmed'].includes(apt.status))
      .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime())
      .slice(0, 5)
      .map((apt) => {
        const customerName = apt.customer?.name || 'Unknown Customer';
        const nameParts = customerName.split(' ');
        const firstName = nameParts[0] || 'Unknown';
        const lastName = nameParts.slice(1).join(' ') || 'Customer';
        const staffName = apt.staff?.name || '';
        const staffParts = staffName.split(' ');

        return {
          id: apt.id,
          startTime: apt.startTime,
          endTime: apt.endTime,
          customer: {
            id: apt.customer?.id || apt.customerId || '',
            firstName,
            lastName,
          },
          service: apt.service
            ? { name: apt.service.name }
            : undefined,
          staff: apt.staff
            ? {
                firstName: staffParts[0] || '',
                lastName: staffParts.slice(1).join(' ') || '',
              }
            : undefined,
          status: apt.status as 'scheduled' | 'confirmed' | 'pending' | 'cancelled' | 'completed' | 'no_show',
        };
      });
  }, [query.data]);

  return {
    ...query,
    appointments: upcomingAppointments,
    rawAppointments: query.data || [],
  };
}

/**
 * Hook for fetching recent calls for the dashboard
 */
export function useDashboardCalls() {
  const tenantId = useTenantId();
  const useMockData = shouldUseMockData(tenantId);

  return useQuery<Call[], Error>({
    queryKey: queryKeys.dashboard.calls(),
    queryFn: async () => {
      if (useMockData) {
        await demoDelay(300);
        return getMockCalls();
      }

      const response = await callsApi.list(tenantId!, {
        limit: 10,
        page: 1,
      });

      return response.data || [];
    },
    staleTime: 2 * 60 * 1000, // 2 minutes
  });
}

/**
 * Hook for building the activity feed from calls and appointments
 */
export function useDashboardActivities() {
  const appointmentsQuery = useDashboardAppointments();
  const callsQuery = useDashboardCalls();

  const activities = useMemo(() => {
    const callActivities = buildActivityFromCalls(callsQuery.data || []);
    const appointmentActivities = buildActivityFromAppointments(appointmentsQuery.rawAppointments);

    // Combine and sort by timestamp (most recent first)
    return [...callActivities, ...appointmentActivities].sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  }, [callsQuery.data, appointmentsQuery.rawAppointments]);

  return {
    activities,
    appointments: appointmentsQuery.appointments,
    calls: callsQuery.data || [],
    isLoading: appointmentsQuery.isLoading || callsQuery.isLoading,
    error: appointmentsQuery.error || callsQuery.error,
    refetch: () => {
      appointmentsQuery.refetch();
      callsQuery.refetch();
    },
  };
}
