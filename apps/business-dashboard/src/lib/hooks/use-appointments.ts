'use client';

import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { appointmentsApi } from '../api/appointments';
import { useTenantId } from './use-auth';
import type {
  Appointment,
  AppointmentStatus,
  AppointmentFilters,
  CreateAppointmentInput,
  UpdateAppointmentInput,
  Staff,
  Service,
  Customer,
} from '@/types';

// Check if demo mode is enabled
const isDemoMode = (): boolean => {
  return process.env.NEXT_PUBLIC_DEMO_MODE === 'true';
};

// =============================================================================
// MOCK DATA FOR DEMO MODE
// =============================================================================

const mockStaff: Staff[] = [
  { id: 'staff-1', tenantId: 't1', name: 'Dr. Sarah Johnson', role: 'Dentist', email: 'sarah@clinic.com', phone: '555-0101', specialties: ['General', 'Cosmetic'], availabilityRules: {}, active: true, locationId: null, userId: null, createdAt: '', updatedAt: '' },
  { id: 'staff-2', tenantId: 't1', name: 'Dr. Michael Chen', role: 'Orthodontist', email: 'michael@clinic.com', phone: '555-0102', specialties: ['Braces', 'Aligners'], availabilityRules: {}, active: true, locationId: null, userId: null, createdAt: '', updatedAt: '' },
  { id: 'staff-3', tenantId: 't1', name: 'Emily Davis', role: 'Hygienist', email: 'emily@clinic.com', phone: '555-0103', specialties: ['Cleaning', 'Prevention'], availabilityRules: {}, active: true, locationId: null, userId: null, createdAt: '', updatedAt: '' },
];

const mockServices: Service[] = [
  { id: 'svc-1', tenantId: 't1', name: 'Dental Cleaning', description: 'Professional teeth cleaning', durationMinutes: 60, price: 150, category: 'Preventive', requiresStaff: true, bufferBeforeMinutes: 0, bufferAfterMinutes: 15, active: true, metadata: {}, createdAt: '', updatedAt: '' },
  { id: 'svc-2', tenantId: 't1', name: 'Teeth Whitening', description: 'Professional whitening treatment', durationMinutes: 90, price: 350, category: 'Cosmetic', requiresStaff: true, bufferBeforeMinutes: 0, bufferAfterMinutes: 15, active: true, metadata: {}, createdAt: '', updatedAt: '' },
  { id: 'svc-3', tenantId: 't1', name: 'Consultation', description: 'Initial consultation', durationMinutes: 30, price: 75, category: 'General', requiresStaff: true, bufferBeforeMinutes: 0, bufferAfterMinutes: 0, active: true, metadata: {}, createdAt: '', updatedAt: '' },
  { id: 'svc-4', tenantId: 't1', name: 'Root Canal', description: 'Root canal treatment', durationMinutes: 120, price: 800, category: 'Restorative', requiresStaff: true, bufferBeforeMinutes: 0, bufferAfterMinutes: 30, active: true, metadata: {}, createdAt: '', updatedAt: '' },
];

const mockCustomers: Customer[] = [
  { id: 'cust-1', tenantId: 't1', name: 'John Smith', email: 'john@email.com', phone: '555-1001', languagePreference: 'en', preferences: {}, tags: [], vip: false, blacklisted: false, createdAt: '', updatedAt: '' },
  { id: 'cust-2', tenantId: 't1', name: 'Maria Garcia', email: 'maria@email.com', phone: '555-1002', languagePreference: 'es', preferences: {}, tags: ['VIP'], vip: true, blacklisted: false, createdAt: '', updatedAt: '' },
  { id: 'cust-3', tenantId: 't1', name: 'Robert Wilson', email: 'robert@email.com', phone: '555-1003', languagePreference: 'en', preferences: {}, tags: [], vip: false, blacklisted: false, createdAt: '', updatedAt: '' },
  { id: 'cust-4', tenantId: 't1', name: 'Jennifer Lee', email: 'jennifer@email.com', phone: '555-1004', languagePreference: 'en', preferences: {}, tags: [], vip: false, blacklisted: false, createdAt: '', updatedAt: '' },
  { id: 'cust-5', tenantId: 't1', name: 'David Brown', email: 'david@email.com', phone: '555-1005', languagePreference: 'en', preferences: {}, tags: [], vip: false, blacklisted: false, createdAt: '', updatedAt: '' },
];

// Generate appointments for a given week
function generateMockAppointments(weekStart: Date): Appointment[] {
  const appointments: Appointment[] = [];

  const appointmentData = [
    { dayOffset: 0, hour: 9, customerId: 'cust-1', serviceId: 'svc-1', staffId: 'staff-3', status: 'confirmed' as AppointmentStatus },
    { dayOffset: 0, hour: 11, customerId: 'cust-2', serviceId: 'svc-2', staffId: 'staff-1', status: 'confirmed' as AppointmentStatus },
    { dayOffset: 0, hour: 14, customerId: 'cust-3', serviceId: 'svc-3', staffId: 'staff-1', status: 'scheduled' as AppointmentStatus },
    { dayOffset: 1, hour: 8, customerId: 'cust-4', serviceId: 'svc-1', staffId: 'staff-3', status: 'confirmed' as AppointmentStatus },
    { dayOffset: 1, hour: 10, customerId: 'cust-5', serviceId: 'svc-4', staffId: 'staff-1', status: 'scheduled' as AppointmentStatus },
    { dayOffset: 1, hour: 13, customerId: 'cust-1', serviceId: 'svc-3', staffId: 'staff-2', status: 'completed' as AppointmentStatus },
    { dayOffset: 1, hour: 15, customerId: 'cust-2', serviceId: 'svc-1', staffId: 'staff-3', status: 'cancelled' as AppointmentStatus },
    { dayOffset: 2, hour: 9, customerId: 'cust-3', serviceId: 'svc-2', staffId: 'staff-1', status: 'confirmed' as AppointmentStatus },
    { dayOffset: 2, hour: 11, customerId: 'cust-4', serviceId: 'svc-1', staffId: 'staff-3', status: 'scheduled' as AppointmentStatus },
    { dayOffset: 2, hour: 14, customerId: 'cust-5', serviceId: 'svc-3', staffId: 'staff-2', status: 'confirmed' as AppointmentStatus },
    { dayOffset: 3, hour: 8, customerId: 'cust-1', serviceId: 'svc-4', staffId: 'staff-1', status: 'scheduled' as AppointmentStatus },
    { dayOffset: 3, hour: 12, customerId: 'cust-2', serviceId: 'svc-1', staffId: 'staff-3', status: 'confirmed' as AppointmentStatus },
    { dayOffset: 3, hour: 16, customerId: 'cust-3', serviceId: 'svc-2', staffId: 'staff-1', status: 'completed' as AppointmentStatus },
    { dayOffset: 4, hour: 9, customerId: 'cust-4', serviceId: 'svc-3', staffId: 'staff-2', status: 'confirmed' as AppointmentStatus },
    { dayOffset: 4, hour: 11, customerId: 'cust-5', serviceId: 'svc-1', staffId: 'staff-3', status: 'scheduled' as AppointmentStatus },
    { dayOffset: 4, hour: 14, customerId: 'cust-1', serviceId: 'svc-2', staffId: 'staff-1', status: 'cancelled' as AppointmentStatus },
    { dayOffset: 5, hour: 10, customerId: 'cust-2', serviceId: 'svc-3', staffId: 'staff-2', status: 'confirmed' as AppointmentStatus },
    { dayOffset: 6, hour: 9, customerId: 'cust-3', serviceId: 'svc-1', staffId: 'staff-3', status: 'scheduled' as AppointmentStatus },
  ];

  appointmentData.forEach((appt, index) => {
    const startTime = new Date(weekStart);
    startTime.setDate(startTime.getDate() + appt.dayOffset);
    startTime.setHours(appt.hour, 0, 0, 0);

    const service = mockServices.find(s => s.id === appt.serviceId);
    const endTime = new Date(startTime);
    endTime.setMinutes(endTime.getMinutes() + (service?.durationMinutes || 60));

    const customer = mockCustomers.find(c => c.id === appt.customerId);
    const staff = mockStaff.find(s => s.id === appt.staffId);

    appointments.push({
      id: `appt-${index + 1}`,
      tenantId: 't1',
      locationId: 'loc-1',
      customerId: appt.customerId,
      serviceId: appt.serviceId,
      staffId: appt.staffId,
      startTime: startTime.toISOString(),
      endTime: endTime.toISOString(),
      status: appt.status,
      confirmationStatus: appt.status === 'confirmed' ? 'confirmed' : 'pending',
      reminderSent: appt.status === 'confirmed',
      reminderSentAt: null,
      notes: index % 3 === 0 ? 'Patient requested morning appointment' : null,
      price: service?.price || null,
      metadata: {},
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      customer,
      service,
      staff,
    });
  });

  return appointments;
}

// =============================================================================
// TYPES
// =============================================================================

export interface AppointmentsFilterState {
  status: AppointmentStatus | 'all';
  staffId: string | 'all';
  serviceId: string | 'all';
  startDate?: string;
  endDate?: string;
}

export interface AppointmentStats {
  total: number;
  todayCount: number;
  confirmedCount: number;
  scheduledCount: number;
  completedCount: number;
  cancelledCount: number;
}

interface UseAppointmentsState {
  appointments: Appointment[];
  stats: AppointmentStats;
  total: number;
  isLoading: boolean;
  isMutating: boolean;
  error: Error | null;
}

interface UseAppointmentsOptions {
  initialPage?: number;
  initialLimit?: number;
  weekStart?: Date;
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

function getWeekStart(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function calculateStats(appointments: Appointment[]): AppointmentStats {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const todayCount = appointments.filter(a => {
    const d = new Date(a.startTime);
    return d >= today && d < tomorrow;
  }).length;

  return {
    total: appointments.length,
    todayCount,
    confirmedCount: appointments.filter(a => a.status === 'confirmed').length,
    scheduledCount: appointments.filter(a => a.status === 'scheduled').length,
    completedCount: appointments.filter(a => a.status === 'completed').length,
    cancelledCount: appointments.filter(a => a.status === 'cancelled').length,
  };
}

// =============================================================================
// MAIN HOOK
// =============================================================================

export function useAppointments(options: UseAppointmentsOptions = {}) {
  const tenantId = useTenantId();
  const { initialPage = 1, initialLimit = 100 } = options;

  // Date navigation state
  const [currentDate, setCurrentDate] = useState(new Date());
  const weekStart = useMemo(() => getWeekStart(currentDate), [currentDate]);

  // Pagination state
  const [page, setPage] = useState(initialPage);
  const [limit, setLimit] = useState(initialLimit);

  // Filter state
  const [filters, setFilters] = useState<AppointmentsFilterState>({
    status: 'all',
    staffId: 'all',
    serviceId: 'all',
  });

  // Data state
  const [state, setState] = useState<UseAppointmentsState>({
    appointments: [],
    stats: { total: 0, todayCount: 0, confirmedCount: 0, scheduledCount: 0, completedCount: 0, cancelledCount: 0 },
    total: 0,
    isLoading: true,
    isMutating: false,
    error: null,
  });

  // Mock data cache for demo mode (to persist changes within session)
  const mockAppointmentsCacheRef = useRef<Map<string, Appointment[]>>(new Map());

  // Get week key for caching
  const getWeekKey = useCallback((date: Date) => {
    const ws = getWeekStart(date);
    return ws.toISOString().split('T')[0];
  }, []);

  // Fetch appointments from API or mock
  const fetchAppointments = useCallback(async () => {
    const useMockData = !tenantId || isDemoMode();
    const weekKey = getWeekKey(currentDate);

    setState(prev => ({ ...prev, isLoading: true, error: null }));

    if (useMockData) {
      await new Promise(resolve => setTimeout(resolve, 300));

      // Get or generate mock appointments for this week
      let appointments = mockAppointmentsCacheRef.current.get(weekKey);
      if (!appointments) {
        appointments = generateMockAppointments(weekStart);
        mockAppointmentsCacheRef.current.set(weekKey, appointments);
      }

      // Calculate stats before filtering
      const stats = calculateStats(appointments);

      // Apply filters
      let filtered = [...appointments];
      if (filters.status !== 'all') {
        filtered = filtered.filter(a => a.status === filters.status);
      }
      if (filters.staffId !== 'all') {
        filtered = filtered.filter(a => a.staffId === filters.staffId);
      }
      if (filters.serviceId !== 'all') {
        filtered = filtered.filter(a => a.serviceId === filters.serviceId);
      }

      setState({
        appointments: filtered,
        stats,
        total: filtered.length,
        isLoading: false,
        isMutating: false,
        error: null,
      });
      return;
    }

    try {
      // Build API filters
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekEnd.getDate() + 7);

      const apiFilters: AppointmentFilters = {
        page,
        limit,
        startDate: weekStart.toISOString(),
        endDate: weekEnd.toISOString(),
        ...(filters.status !== 'all' && { status: filters.status }),
        ...(filters.staffId !== 'all' && { staffId: filters.staffId }),
        ...(filters.serviceId !== 'all' && { serviceId: filters.serviceId }),
      };

      const response = await appointmentsApi.list(tenantId, apiFilters);
      const appointments = response.data || [];

      // Calculate stats
      const stats = calculateStats(appointments);

      setState({
        appointments,
        stats,
        total: response.total || appointments.length,
        isLoading: false,
        isMutating: false,
        error: null,
      });
    } catch (err) {
      setState(prev => ({
        ...prev,
        isLoading: false,
        error: err instanceof Error ? err : new Error('Failed to fetch appointments'),
      }));
    }
  }, [tenantId, page, limit, filters, weekStart, currentDate, getWeekKey]);

  // Create appointment
  const createAppointment = useCallback(async (data: CreateAppointmentInput): Promise<Appointment | null> => {
    const useMockData = !tenantId || isDemoMode();

    setState(prev => ({ ...prev, isMutating: true, error: null }));

    if (useMockData) {
      await new Promise(resolve => setTimeout(resolve, 300));

      const service = mockServices.find(s => s.id === data.serviceId);
      const customer = mockCustomers.find(c => c.id === data.customerId);
      const staff = mockStaff.find(s => s.id === data.staffId);

      const newAppointment: Appointment = {
        id: `appt-${Date.now()}`,
        tenantId: 't1',
        locationId: data.locationId || 'loc-1',
        customerId: data.customerId,
        serviceId: data.serviceId || null,
        staffId: data.staffId || null,
        startTime: data.startTime,
        endTime: data.endTime,
        status: 'scheduled',
        confirmationStatus: 'pending',
        reminderSent: false,
        reminderSentAt: null,
        notes: data.notes || null,
        price: data.price || service?.price || null,
        metadata: {},
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        customer,
        service,
        staff,
      };

      // Update cache
      const weekKey = getWeekKey(new Date(data.startTime));
      const existing = mockAppointmentsCacheRef.current.get(weekKey) || [];
      mockAppointmentsCacheRef.current.set(weekKey, [...existing, newAppointment]);

      setState(prev => ({ ...prev, isMutating: false }));
      await fetchAppointments();
      return newAppointment;
    }

    try {
      const appointment = await appointmentsApi.create(tenantId, data);
      setState(prev => ({ ...prev, isMutating: false }));
      await fetchAppointments();
      return appointment;
    } catch (err) {
      setState(prev => ({
        ...prev,
        isMutating: false,
        error: err instanceof Error ? err : new Error('Failed to create appointment'),
      }));
      return null;
    }
  }, [tenantId, fetchAppointments, getWeekKey]);

  // Update appointment
  const updateAppointment = useCallback(async (
    appointmentId: string,
    data: Partial<UpdateAppointmentInput>
  ): Promise<Appointment | null> => {
    const useMockData = !tenantId || isDemoMode();

    setState(prev => ({ ...prev, isMutating: true, error: null }));

    if (useMockData) {
      await new Promise(resolve => setTimeout(resolve, 300));

      // Update in cache
      for (const [key, appointments] of mockAppointmentsCacheRef.current) {
        const index = appointments.findIndex(a => a.id === appointmentId);
        if (index !== -1) {
          const updated = {
            ...appointments[index],
            ...data,
            updatedAt: new Date().toISOString(),
          };
          if (data.serviceId) {
            updated.service = mockServices.find(s => s.id === data.serviceId);
          }
          if (data.staffId) {
            updated.staff = mockStaff.find(s => s.id === data.staffId);
          }
          if (data.customerId) {
            updated.customer = mockCustomers.find(c => c.id === data.customerId);
          }
          appointments[index] = updated;
          mockAppointmentsCacheRef.current.set(key, [...appointments]);
          break;
        }
      }

      setState(prev => ({ ...prev, isMutating: false }));
      await fetchAppointments();
      return null; // In demo mode, we don't return the updated appointment
    }

    try {
      const appointment = await appointmentsApi.patch(tenantId, appointmentId, data);
      setState(prev => ({ ...prev, isMutating: false }));
      await fetchAppointments();
      return appointment;
    } catch (err) {
      setState(prev => ({
        ...prev,
        isMutating: false,
        error: err instanceof Error ? err : new Error('Failed to update appointment'),
      }));
      return null;
    }
  }, [tenantId, fetchAppointments]);

  // Confirm appointment
  const confirmAppointment = useCallback(async (appointmentId: string): Promise<Appointment | null> => {
    const useMockData = !tenantId || isDemoMode();

    setState(prev => ({ ...prev, isMutating: true, error: null }));

    if (useMockData) {
      await new Promise(resolve => setTimeout(resolve, 300));

      for (const [key, appointments] of mockAppointmentsCacheRef.current) {
        const index = appointments.findIndex(a => a.id === appointmentId);
        if (index !== -1) {
          appointments[index] = {
            ...appointments[index],
            status: 'confirmed',
            confirmationStatus: 'confirmed',
            updatedAt: new Date().toISOString(),
          };
          mockAppointmentsCacheRef.current.set(key, [...appointments]);
          break;
        }
      }

      setState(prev => ({ ...prev, isMutating: false }));
      await fetchAppointments();
      return null;
    }

    try {
      const appointment = await appointmentsApi.status.confirm(tenantId, appointmentId);
      setState(prev => ({ ...prev, isMutating: false }));
      await fetchAppointments();
      return appointment;
    } catch (err) {
      setState(prev => ({
        ...prev,
        isMutating: false,
        error: err instanceof Error ? err : new Error('Failed to confirm appointment'),
      }));
      return null;
    }
  }, [tenantId, fetchAppointments]);

  // Cancel appointment
  const cancelAppointment = useCallback(async (appointmentId: string): Promise<Appointment | null> => {
    const useMockData = !tenantId || isDemoMode();

    setState(prev => ({ ...prev, isMutating: true, error: null }));

    if (useMockData) {
      await new Promise(resolve => setTimeout(resolve, 300));

      for (const [key, appointments] of mockAppointmentsCacheRef.current) {
        const index = appointments.findIndex(a => a.id === appointmentId);
        if (index !== -1) {
          appointments[index] = {
            ...appointments[index],
            status: 'cancelled',
            updatedAt: new Date().toISOString(),
          };
          mockAppointmentsCacheRef.current.set(key, [...appointments]);
          break;
        }
      }

      setState(prev => ({ ...prev, isMutating: false }));
      await fetchAppointments();
      return null;
    }

    try {
      const appointment = await appointmentsApi.status.cancel(tenantId, appointmentId);
      setState(prev => ({ ...prev, isMutating: false }));
      await fetchAppointments();
      return appointment;
    } catch (err) {
      setState(prev => ({
        ...prev,
        isMutating: false,
        error: err instanceof Error ? err : new Error('Failed to cancel appointment'),
      }));
      return null;
    }
  }, [tenantId, fetchAppointments]);

  // Reschedule appointment
  const rescheduleAppointment = useCallback(async (
    appointmentId: string,
    data: { startTime: string; endTime: string; staffId?: string }
  ): Promise<Appointment | null> => {
    const useMockData = !tenantId || isDemoMode();

    setState(prev => ({ ...prev, isMutating: true, error: null }));

    if (useMockData) {
      await new Promise(resolve => setTimeout(resolve, 300));

      // Find the appointment and update it
      let updatedAppointment: Appointment | null = null;

      // Find and remove from old location
      for (const [key, appointments] of mockAppointmentsCacheRef.current) {
        const index = appointments.findIndex(a => a.id === appointmentId);
        if (index !== -1) {
          updatedAppointment = {
            ...appointments[index],
            startTime: data.startTime,
            endTime: data.endTime,
            staffId: data.staffId || appointments[index].staffId,
            staff: data.staffId ? mockStaff.find(s => s.id === data.staffId) : appointments[index].staff,
            updatedAt: new Date().toISOString(),
          };
          appointments.splice(index, 1);
          mockAppointmentsCacheRef.current.set(key, [...appointments]);
          break;
        }
      }

      // Add to new location (week)
      if (updatedAppointment) {
        const newWeekKey = getWeekKey(new Date(data.startTime));
        const existing = mockAppointmentsCacheRef.current.get(newWeekKey) || [];
        mockAppointmentsCacheRef.current.set(newWeekKey, [...existing, updatedAppointment]);
      }

      setState(prev => ({ ...prev, isMutating: false }));
      await fetchAppointments();
      return updatedAppointment;
    }

    try {
      const result = await appointmentsApi.reschedule(tenantId, appointmentId, data);
      setState(prev => ({ ...prev, isMutating: false }));
      await fetchAppointments();
      return result.appointment;
    } catch (err) {
      setState(prev => ({
        ...prev,
        isMutating: false,
        error: err instanceof Error ? err : new Error('Failed to reschedule appointment'),
      }));
      return null;
    }
  }, [tenantId, fetchAppointments, getWeekKey]);

  // Complete appointment
  const completeAppointment = useCallback(async (appointmentId: string): Promise<Appointment | null> => {
    const useMockData = !tenantId || isDemoMode();

    setState(prev => ({ ...prev, isMutating: true, error: null }));

    if (useMockData) {
      await new Promise(resolve => setTimeout(resolve, 300));

      for (const [key, appointments] of mockAppointmentsCacheRef.current) {
        const index = appointments.findIndex(a => a.id === appointmentId);
        if (index !== -1) {
          appointments[index] = {
            ...appointments[index],
            status: 'completed',
            updatedAt: new Date().toISOString(),
          };
          mockAppointmentsCacheRef.current.set(key, [...appointments]);
          break;
        }
      }

      setState(prev => ({ ...prev, isMutating: false }));
      await fetchAppointments();
      return null;
    }

    try {
      const appointment = await appointmentsApi.status.complete(tenantId, appointmentId);
      setState(prev => ({ ...prev, isMutating: false }));
      await fetchAppointments();
      return appointment;
    } catch (err) {
      setState(prev => ({
        ...prev,
        isMutating: false,
        error: err instanceof Error ? err : new Error('Failed to complete appointment'),
      }));
      return null;
    }
  }, [tenantId, fetchAppointments]);

  // Mark as no-show
  const markNoShow = useCallback(async (appointmentId: string): Promise<Appointment | null> => {
    const useMockData = !tenantId || isDemoMode();

    setState(prev => ({ ...prev, isMutating: true, error: null }));

    if (useMockData) {
      await new Promise(resolve => setTimeout(resolve, 300));

      for (const [key, appointments] of mockAppointmentsCacheRef.current) {
        const index = appointments.findIndex(a => a.id === appointmentId);
        if (index !== -1) {
          appointments[index] = {
            ...appointments[index],
            status: 'no_show',
            updatedAt: new Date().toISOString(),
          };
          mockAppointmentsCacheRef.current.set(key, [...appointments]);
          break;
        }
      }

      setState(prev => ({ ...prev, isMutating: false }));
      await fetchAppointments();
      return null;
    }

    try {
      const appointment = await appointmentsApi.status.noShow(tenantId, appointmentId);
      setState(prev => ({ ...prev, isMutating: false }));
      await fetchAppointments();
      return appointment;
    } catch (err) {
      setState(prev => ({
        ...prev,
        isMutating: false,
        error: err instanceof Error ? err : new Error('Failed to mark appointment as no-show'),
      }));
      return null;
    }
  }, [tenantId, fetchAppointments]);

  // Delete appointment
  const deleteAppointment = useCallback(async (appointmentId: string): Promise<boolean> => {
    const useMockData = !tenantId || isDemoMode();

    setState(prev => ({ ...prev, isMutating: true, error: null }));

    if (useMockData) {
      await new Promise(resolve => setTimeout(resolve, 300));

      for (const [key, appointments] of mockAppointmentsCacheRef.current) {
        const index = appointments.findIndex(a => a.id === appointmentId);
        if (index !== -1) {
          appointments.splice(index, 1);
          mockAppointmentsCacheRef.current.set(key, [...appointments]);
          break;
        }
      }

      setState(prev => ({ ...prev, isMutating: false }));
      await fetchAppointments();
      return true;
    }

    try {
      await appointmentsApi.delete(tenantId, appointmentId);
      setState(prev => ({ ...prev, isMutating: false }));
      await fetchAppointments();
      return true;
    } catch (err) {
      setState(prev => ({
        ...prev,
        isMutating: false,
        error: err instanceof Error ? err : new Error('Failed to delete appointment'),
      }));
      return false;
    }
  }, [tenantId, fetchAppointments]);

  // Fetch on mount and when dependencies change
  useEffect(() => {
    fetchAppointments();
  }, [fetchAppointments]);

  // Navigation helpers
  const goToToday = useCallback(() => setCurrentDate(new Date()), []);
  const goToPrevWeek = useCallback(() => {
    setCurrentDate(prev => {
      const newDate = new Date(prev);
      newDate.setDate(newDate.getDate() - 7);
      return newDate;
    });
  }, []);
  const goToNextWeek = useCallback(() => {
    setCurrentDate(prev => {
      const newDate = new Date(prev);
      newDate.setDate(newDate.getDate() + 7);
      return newDate;
    });
  }, []);

  // Update filters
  const updateFilters = useCallback((newFilters: Partial<AppointmentsFilterState>) => {
    setFilters(prev => ({ ...prev, ...newFilters }));
    setPage(1);
  }, []);

  const totalPages = Math.ceil(state.total / limit);

  return {
    // Data
    appointments: state.appointments,
    stats: state.stats,

    // Pagination
    page,
    limit,
    total: state.total,
    totalPages,
    setPage,
    setLimit: (newLimit: number) => {
      setLimit(newLimit);
      setPage(1);
    },

    // Date navigation
    currentDate,
    weekStart,
    goToToday,
    goToPrevWeek,
    goToNextWeek,

    // Filters
    filters,
    updateFilters,

    // State
    isLoading: state.isLoading,
    isMutating: state.isMutating,
    error: state.error,

    // Actions
    refresh: fetchAppointments,
    createAppointment,
    updateAppointment,
    confirmAppointment,
    cancelAppointment,
    rescheduleAppointment,
    completeAppointment,
    markNoShow,
    deleteAppointment,
  };
}

export default useAppointments;
