'use client';

import { useState, useCallback, useEffect, useMemo } from 'react';
import { staffApi } from '../api/staff';
import { useTenantId } from './use-auth';
import type { Staff, CreateStaffInput, UpdateStaffInput, Service } from '@/types';

// Check if demo mode is enabled
const isDemoMode = (): boolean => {
  return process.env.NEXT_PUBLIC_DEMO_MODE === 'true';
};

// =============================================================================
// TYPES
// =============================================================================

/**
 * Staff role types
 */
export type StaffRole =
  | 'admin'
  | 'manager'
  | 'physician'
  | 'nurse'
  | 'therapist'
  | 'receptionist'
  | 'technician'
  | 'consultant'
  | 'specialist'
  | 'other';

/**
 * Staff status derived from active field and other factors
 */
export type StaffStatus = 'active' | 'on_leave' | 'offline' | 'inactive';

/**
 * Working hours for a single day
 */
export interface DaySchedule {
  start: string; // HH:mm format
  end: string;   // HH:mm format
}

/**
 * Weekly working hours schedule
 */
export interface WorkingHours {
  monday: DaySchedule | null;
  tuesday: DaySchedule | null;
  wednesday: DaySchedule | null;
  thursday: DaySchedule | null;
  friday: DaySchedule | null;
  saturday: DaySchedule | null;
  sunday: DaySchedule | null;
}

/**
 * Extended staff type with UI-specific computed fields
 */
export interface StaffWithDetails extends Staff {
  /** Computed status based on active field and availability */
  status: StaffStatus;
  /** Parsed working hours from availabilityRules */
  workingHours: WorkingHours;
  /** Staff rating (computed or from metadata) */
  rating: number;
  /** Total appointments handled */
  totalAppointments: number;
  /** Services the staff member can provide */
  services: Service[];
  /** Notes about the staff member */
  notes: string;
}

/**
 * Filter state for staff listing
 */
export interface StaffFilterState {
  search: string;
  role: 'all' | string;
  status: 'all' | StaffStatus;
  locationId: 'all' | string;
  serviceId: 'all' | string;
}

/**
 * Statistics for staff dashboard
 */
export interface StaffStatsData {
  total: number;
  active: number;
  onLeave: number;
  inactive: number;
  avgRating: number;
  byRole: Record<string, number>;
}

/**
 * Input for creating a new staff member
 */
export interface CreateStaffData {
  name: string;
  email?: string;
  phone?: string;
  role?: string;
  locationId?: string;
  specialties?: string[];
  workingHours?: WorkingHours;
  notes?: string;
  active?: boolean;
}

/**
 * Input for updating a staff member
 */
export interface UpdateStaffData extends Partial<CreateStaffData> {
  id: string;
}

/**
 * Input for updating staff availability
 */
export interface AvailabilityUpdateInput {
  workingHours: WorkingHours;
  exceptions?: string[]; // ISO date strings for days off
}

// =============================================================================
// MOCK DATA FOR DEMO MODE
// =============================================================================

const defaultWorkingHours: WorkingHours = {
  monday: { start: '09:00', end: '17:00' },
  tuesday: { start: '09:00', end: '17:00' },
  wednesday: { start: '09:00', end: '17:00' },
  thursday: { start: '09:00', end: '17:00' },
  friday: { start: '09:00', end: '17:00' },
  saturday: null,
  sunday: null,
};

function getMockStaff(): StaffWithDetails[] {
  return [
    {
      id: 'staff-1',
      tenantId: 'tenant-1',
      locationId: null,
      userId: null,
      name: 'Dr. Sarah Johnson',
      role: 'Physician',
      email: 'sarah.johnson@clinic.com',
      phone: '+1 (555) 123-4567',
      specialties: ['General Consultation', 'Preventive Care', 'Chronic Disease Management'],
      availabilityRules: {},
      active: true,
      createdAt: '2024-01-15T08:00:00Z',
      updatedAt: '2026-01-19T10:30:00Z',
      status: 'active',
      workingHours: {
        monday: { start: '09:00', end: '17:00' },
        tuesday: { start: '09:00', end: '17:00' },
        wednesday: { start: '09:00', end: '17:00' },
        thursday: { start: '09:00', end: '17:00' },
        friday: { start: '09:00', end: '15:00' },
        saturday: null,
        sunday: null,
      },
      rating: 4.9,
      totalAppointments: 342,
      services: [],
      notes: 'Board certified physician with 15 years of experience.',
    },
    {
      id: 'staff-2',
      tenantId: 'tenant-1',
      locationId: null,
      userId: null,
      name: 'Mike Chen',
      role: 'Physical Therapist',
      email: 'mike.chen@clinic.com',
      phone: '+1 (555) 234-5678',
      specialties: ['Sports Rehabilitation', 'Post-Surgery Recovery', 'Pain Management'],
      availabilityRules: {},
      active: true,
      createdAt: '2024-03-10T10:00:00Z',
      updatedAt: '2026-01-18T14:45:00Z',
      status: 'active',
      workingHours: {
        monday: { start: '08:00', end: '16:00' },
        tuesday: { start: '08:00', end: '16:00' },
        wednesday: { start: '08:00', end: '16:00' },
        thursday: { start: '08:00', end: '16:00' },
        friday: { start: '08:00', end: '14:00' },
        saturday: { start: '09:00', end: '12:00' },
        sunday: null,
      },
      rating: 4.8,
      totalAppointments: 287,
      services: [],
      notes: 'Specializes in sports injuries and rehabilitation programs.',
    },
    {
      id: 'staff-3',
      tenantId: 'tenant-1',
      locationId: null,
      userId: null,
      name: 'Emily Rodriguez',
      role: 'Massage Therapist',
      email: 'emily.rodriguez@clinic.com',
      phone: '+1 (555) 345-6789',
      specialties: ['Deep Tissue Massage', 'Swedish Massage', 'Hot Stone Therapy', 'Aromatherapy'],
      availabilityRules: {},
      active: true,
      createdAt: '2024-06-20T09:00:00Z',
      updatedAt: '2026-01-17T09:15:00Z',
      status: 'on_leave',
      workingHours: {
        monday: { start: '10:00', end: '18:00' },
        tuesday: { start: '10:00', end: '18:00' },
        wednesday: null,
        thursday: { start: '10:00', end: '18:00' },
        friday: { start: '10:00', end: '18:00' },
        saturday: { start: '10:00', end: '15:00' },
        sunday: null,
      },
      rating: 4.7,
      totalAppointments: 198,
      services: [],
      notes: 'On maternity leave until March 2026.',
    },
    {
      id: 'staff-4',
      tenantId: 'tenant-1',
      locationId: null,
      userId: null,
      name: 'James Wilson',
      role: 'Receptionist',
      email: 'james.wilson@clinic.com',
      phone: '+1 (555) 456-7890',
      specialties: ['Scheduling', 'Customer Service', 'Insurance Verification'],
      availabilityRules: {},
      active: true,
      createdAt: '2024-02-05T11:00:00Z',
      updatedAt: '2026-01-15T16:20:00Z',
      status: 'active',
      workingHours: {
        monday: { start: '08:00', end: '17:00' },
        tuesday: { start: '08:00', end: '17:00' },
        wednesday: { start: '08:00', end: '17:00' },
        thursday: { start: '08:00', end: '17:00' },
        friday: { start: '08:00', end: '17:00' },
        saturday: null,
        sunday: null,
      },
      rating: 4.6,
      totalAppointments: 0,
      services: [],
      notes: 'Front desk coordinator and scheduling manager.',
    },
    {
      id: 'staff-5',
      tenantId: 'tenant-1',
      locationId: null,
      userId: null,
      name: 'Anna Kim',
      role: 'Nurse',
      email: 'anna.kim@clinic.com',
      phone: '+1 (555) 567-8901',
      specialties: ['Patient Care', 'Vital Signs', 'Medication Administration', 'Wound Care'],
      availabilityRules: {},
      active: true,
      createdAt: '2023-11-15T08:00:00Z',
      updatedAt: '2026-01-10T11:00:00Z',
      status: 'active',
      workingHours: {
        monday: { start: '07:00', end: '15:00' },
        tuesday: { start: '07:00', end: '15:00' },
        wednesday: { start: '07:00', end: '15:00' },
        thursday: { start: '07:00', end: '15:00' },
        friday: { start: '07:00', end: '15:00' },
        saturday: null,
        sunday: null,
      },
      rating: 4.9,
      totalAppointments: 456,
      services: [],
      notes: 'Registered nurse with expertise in patient care coordination.',
    },
    {
      id: 'staff-6',
      tenantId: 'tenant-1',
      locationId: null,
      userId: null,
      name: 'David Thompson',
      role: 'Chiropractor',
      email: 'david.thompson@clinic.com',
      phone: '+1 (555) 678-9012',
      specialties: ['Spinal Adjustment', 'Posture Correction', 'Sports Chiropractic'],
      availabilityRules: {},
      active: true,
      createdAt: '2024-05-22T14:00:00Z',
      updatedAt: '2026-01-05T10:00:00Z',
      status: 'offline',
      workingHours: {
        monday: { start: '09:00', end: '17:00' },
        tuesday: null,
        wednesday: { start: '09:00', end: '17:00' },
        thursday: null,
        friday: { start: '09:00', end: '17:00' },
        saturday: { start: '10:00', end: '14:00' },
        sunday: null,
      },
      rating: 4.5,
      totalAppointments: 178,
      services: [],
      notes: 'Works part-time, available Mon/Wed/Fri and Saturday mornings.',
    },
    {
      id: 'staff-7',
      tenantId: 'tenant-1',
      locationId: null,
      userId: null,
      name: 'Lisa Martinez',
      role: 'Nutritionist',
      email: 'lisa.martinez@clinic.com',
      phone: '+1 (555) 789-0123',
      specialties: ['Diet Planning', 'Weight Management', 'Sports Nutrition', 'Diabetes Management'],
      availabilityRules: {},
      active: true,
      createdAt: '2024-04-18T10:00:00Z',
      updatedAt: '2026-01-08T09:30:00Z',
      status: 'active',
      workingHours: {
        monday: { start: '09:00', end: '17:00' },
        tuesday: { start: '09:00', end: '17:00' },
        wednesday: { start: '09:00', end: '17:00' },
        thursday: { start: '09:00', end: '17:00' },
        friday: null,
        saturday: null,
        sunday: null,
      },
      rating: 4.8,
      totalAppointments: 234,
      services: [],
      notes: 'Certified nutritionist specializing in personalized meal plans.',
    },
    {
      id: 'staff-8',
      tenantId: 'tenant-1',
      locationId: null,
      userId: null,
      name: 'Robert Brown',
      role: 'Manager',
      email: 'robert.brown@clinic.com',
      phone: '+1 (555) 890-1234',
      specialties: ['Operations', 'Staff Management', 'Scheduling'],
      availabilityRules: {},
      active: true,
      createdAt: '2023-09-01T09:00:00Z',
      updatedAt: '2026-01-12T14:00:00Z',
      status: 'active',
      workingHours: {
        monday: { start: '08:00', end: '18:00' },
        tuesday: { start: '08:00', end: '18:00' },
        wednesday: { start: '08:00', end: '18:00' },
        thursday: { start: '08:00', end: '18:00' },
        friday: { start: '08:00', end: '18:00' },
        saturday: null,
        sunday: null,
      },
      rating: 4.7,
      totalAppointments: 0,
      services: [],
      notes: 'Clinic operations manager overseeing daily operations.',
    },
    {
      id: 'staff-9',
      tenantId: 'tenant-1',
      locationId: null,
      userId: null,
      name: 'Patricia Lee',
      role: 'Physician',
      email: 'patricia.lee@clinic.com',
      phone: '+1 (555) 901-2345',
      specialties: ['Pediatrics', 'General Medicine', 'Vaccinations'],
      availabilityRules: {},
      active: false,
      createdAt: '2023-06-10T08:00:00Z',
      updatedAt: '2025-12-01T10:00:00Z',
      status: 'inactive',
      workingHours: defaultWorkingHours,
      rating: 4.6,
      totalAppointments: 521,
      services: [],
      notes: 'Currently on extended leave. Expected return date TBD.',
    },
  ];
}

// =============================================================================
// UTILITY FUNCTIONS
// =============================================================================

/**
 * Parse working hours from availabilityRules JSON
 */
function parseWorkingHours(availabilityRules: Record<string, unknown>): WorkingHours {
  const rules = availabilityRules as { workingHours?: WorkingHours };
  if (rules.workingHours) {
    return rules.workingHours;
  }
  return defaultWorkingHours;
}

/**
 * Convert WorkingHours to availabilityRules format for API
 */
function workingHoursToAvailabilityRules(workingHours: WorkingHours): Record<string, unknown> {
  return { workingHours };
}

/**
 * Derive staff status from various fields
 */
function deriveStaffStatus(staff: Staff): StaffStatus {
  if (!staff.active) {
    return 'inactive';
  }

  // Check metadata for on_leave status
  const metadata = staff.availabilityRules as { status?: string };
  if (metadata?.status === 'on_leave') {
    return 'on_leave';
  }

  // Could add more logic here for determining offline status
  // For now, active staff that aren't on leave are considered active
  return 'active';
}

/**
 * Enrich a Staff object with computed fields
 */
function enrichStaffData(staff: Staff): StaffWithDetails {
  const metadata = staff.availabilityRules as {
    rating?: number;
    totalAppointments?: number;
    notes?: string;
    status?: string;
  };

  return {
    ...staff,
    status: deriveStaffStatus(staff),
    workingHours: parseWorkingHours(staff.availabilityRules),
    rating: metadata?.rating ?? 5.0,
    totalAppointments: metadata?.totalAppointments ?? 0,
    services: [],
    notes: metadata?.notes ?? '',
  };
}

// =============================================================================
// STATE INTERFACE
// =============================================================================

interface UseStaffManagementState {
  staff: StaffWithDetails[];
  stats: StaffStatsData;
  total: number;
  isLoading: boolean;
  isLoadingStats: boolean;
  error: Error | null;
}

interface UseStaffManagementOptions {
  initialPage?: number;
  initialLimit?: number;
  locationId?: string;
}

// =============================================================================
// MAIN HOOK: useStaffManagement
// =============================================================================

export function useStaffManagement(options: UseStaffManagementOptions = {}) {
  const tenantId = useTenantId();
  const { initialPage = 1, initialLimit = 20, locationId } = options;

  // Pagination state
  const [page, setPage] = useState(initialPage);
  const [limit, setLimit] = useState(initialLimit);

  // Filter state
  const [filters, setFilters] = useState<StaffFilterState>({
    search: '',
    role: 'all',
    status: 'all',
    locationId: locationId || 'all',
    serviceId: 'all',
  });

  // Data state
  const [state, setState] = useState<UseStaffManagementState>({
    staff: [],
    stats: {
      total: 0,
      active: 0,
      onLeave: 0,
      inactive: 0,
      avgRating: 0,
      byRole: {},
    },
    total: 0,
    isLoading: true,
    isLoadingStats: true,
    error: null,
  });

  // Mutation loading states
  const [isCreating, setIsCreating] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // =============================================================================
  // FETCH STAFF
  // =============================================================================

  const fetchStaff = useCallback(async () => {
    const useMockData = !tenantId || isDemoMode();

    if (useMockData) {
      setState((prev) => ({ ...prev, isLoading: true, error: null }));

      // Simulate loading delay
      await new Promise((resolve) => setTimeout(resolve, 300));

      let staffList = getMockStaff();

      // Apply filters client-side for mock data
      if (filters.role !== 'all') {
        staffList = staffList.filter(
          (s) => s.role?.toLowerCase() === filters.role.toLowerCase()
        );
      }

      if (filters.status !== 'all') {
        staffList = staffList.filter((s) => s.status === filters.status);
      }

      if (filters.locationId !== 'all') {
        staffList = staffList.filter((s) => s.locationId === filters.locationId);
      }

      if (filters.search) {
        const query = filters.search.toLowerCase();
        staffList = staffList.filter(
          (s) =>
            s.name.toLowerCase().includes(query) ||
            s.email?.toLowerCase().includes(query) ||
            s.role?.toLowerCase().includes(query)
        );
      }

      // Calculate stats from all mock data (unfiltered)
      const allStaff = getMockStaff();
      const stats = calculateStats(allStaff);

      // Paginate
      const start = (page - 1) * limit;
      const paginatedStaff = staffList.slice(start, start + limit);

      setState({
        staff: paginatedStaff,
        stats,
        total: staffList.length,
        isLoading: false,
        isLoadingStats: false,
        error: null,
      });

      return;
    }

    setState((prev) => ({ ...prev, isLoading: true, error: null }));

    try {
      // Build API filters
      const apiFilters: Record<string, string | number | boolean> = {
        page,
        limit,
      };

      if (filters.locationId !== 'all') {
        apiFilters.locationId = filters.locationId;
      }

      if (filters.status === 'active') {
        apiFilters.activeOnly = true;
      }

      // Fetch staff from API
      const response = await staffApi.list(tenantId, apiFilters);
      const rawStaff = response.data || [];

      // Enrich staff data with computed fields
      let enrichedStaff = rawStaff.map(enrichStaffData);

      // Apply client-side filters that API doesn't support
      if (filters.role !== 'all') {
        enrichedStaff = enrichedStaff.filter(
          (s) => s.role?.toLowerCase() === filters.role.toLowerCase()
        );
      }

      if (filters.status !== 'all' && filters.status !== 'active') {
        enrichedStaff = enrichedStaff.filter((s) => s.status === filters.status);
      }

      if (filters.search) {
        const query = filters.search.toLowerCase();
        enrichedStaff = enrichedStaff.filter(
          (s) =>
            s.name.toLowerCase().includes(query) ||
            s.email?.toLowerCase().includes(query) ||
            s.role?.toLowerCase().includes(query)
        );
      }

      setState((prev) => ({
        ...prev,
        staff: enrichedStaff,
        total: response.total || enrichedStaff.length,
        isLoading: false,
        error: null,
      }));
    } catch (err) {
      setState((prev) => ({
        ...prev,
        isLoading: false,
        error: err instanceof Error ? err : new Error('Failed to fetch staff'),
      }));
    }
  }, [tenantId, page, limit, filters]);

  // =============================================================================
  // FETCH STATS
  // =============================================================================

  const fetchStats = useCallback(async () => {
    const useMockData = !tenantId || isDemoMode();

    if (useMockData) {
      // Stats are calculated in fetchStaff for mock data
      return;
    }

    setState((prev) => ({ ...prev, isLoadingStats: true }));

    try {
      // Fetch all staff to calculate stats (API may provide a stats endpoint)
      const response = await staffApi.list(tenantId, { limit: 1000 });
      const allStaff = (response.data || []).map(enrichStaffData);
      const stats = calculateStats(allStaff);

      setState((prev) => ({
        ...prev,
        stats,
        isLoadingStats: false,
      }));
    } catch {
      setState((prev) => ({ ...prev, isLoadingStats: false }));
    }
  }, [tenantId]);

  // =============================================================================
  // CALCULATE STATS
  // =============================================================================

  function calculateStats(staffList: StaffWithDetails[]): StaffStatsData {
    const total = staffList.length;
    const active = staffList.filter((s) => s.status === 'active').length;
    const onLeave = staffList.filter((s) => s.status === 'on_leave').length;
    const inactive = staffList.filter((s) => s.status === 'inactive' || s.status === 'offline').length;
    const avgRating =
      staffList.length > 0
        ? staffList.reduce((sum, s) => sum + s.rating, 0) / staffList.length
        : 0;

    const byRole: Record<string, number> = {};
    staffList.forEach((s) => {
      const role = s.role || 'Other';
      byRole[role] = (byRole[role] || 0) + 1;
    });

    return {
      total,
      active,
      onLeave,
      inactive,
      avgRating,
      byRole,
    };
  }

  // =============================================================================
  // CRUD OPERATIONS
  // =============================================================================

  /**
   * Create a new staff member
   */
  const createStaff = useCallback(
    async (data: CreateStaffData): Promise<StaffWithDetails | null> => {
      const useMockData = !tenantId || isDemoMode();

      setIsCreating(true);

      if (useMockData) {
        await new Promise((resolve) => setTimeout(resolve, 500));

        const newStaff: StaffWithDetails = {
          id: `staff-${Date.now()}`,
          tenantId: 'tenant-1',
          locationId: data.locationId || null,
          userId: null,
          name: data.name,
          role: data.role || null,
          email: data.email || null,
          phone: data.phone || null,
          specialties: data.specialties || [],
          availabilityRules: workingHoursToAvailabilityRules(data.workingHours || defaultWorkingHours),
          active: data.active ?? true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          status: data.active ?? true ? 'active' : 'inactive',
          workingHours: data.workingHours || defaultWorkingHours,
          rating: 5.0,
          totalAppointments: 0,
          services: [],
          notes: data.notes || '',
        };

        setState((prev) => ({
          ...prev,
          staff: [newStaff, ...prev.staff],
          total: prev.total + 1,
          stats: {
            ...prev.stats,
            total: prev.stats.total + 1,
            active: newStaff.status === 'active' ? prev.stats.active + 1 : prev.stats.active,
          },
        }));

        setIsCreating(false);
        return newStaff;
      }

      try {
        const apiInput: CreateStaffInput = {
          name: data.name,
          email: data.email,
          phone: data.phone,
          role: data.role,
          locationId: data.locationId,
          specialties: data.specialties,
        };

        const created = await staffApi.create(tenantId, apiInput);
        const enrichedStaff = enrichStaffData(created);

        setState((prev) => ({
          ...prev,
          staff: [enrichedStaff, ...prev.staff],
          total: prev.total + 1,
        }));

        setIsCreating(false);
        return enrichedStaff;
      } catch (err) {
        setIsCreating(false);
        throw err instanceof Error ? err : new Error('Failed to create staff member');
      }
    },
    [tenantId]
  );

  /**
   * Update an existing staff member
   */
  const updateStaff = useCallback(
    async (staffId: string, data: Partial<CreateStaffData>): Promise<StaffWithDetails | null> => {
      const useMockData = !tenantId || isDemoMode();

      setIsUpdating(true);

      if (useMockData) {
        await new Promise((resolve) => setTimeout(resolve, 500));

        setState((prev) => ({
          ...prev,
          staff: prev.staff.map((s) =>
            s.id === staffId
              ? {
                  ...s,
                  ...data,
                  name: data.name ?? s.name,
                  email: data.email ?? s.email,
                  phone: data.phone ?? s.phone,
                  role: data.role ?? s.role,
                  specialties: data.specialties ?? s.specialties,
                  workingHours: data.workingHours ?? s.workingHours,
                  notes: data.notes ?? s.notes,
                  active: data.active ?? s.active,
                  status: data.active === false ? 'inactive' : s.status,
                  updatedAt: new Date().toISOString(),
                }
              : s
          ),
        }));

        setIsUpdating(false);
        return state.staff.find((s) => s.id === staffId) || null;
      }

      try {
        const apiInput: UpdateStaffInput = {
          name: data.name,
          email: data.email,
          phone: data.phone,
          role: data.role,
          locationId: data.locationId,
          specialties: data.specialties,
          active: data.active,
          availabilityRules: data.workingHours
            ? workingHoursToAvailabilityRules(data.workingHours)
            : undefined,
        };

        const updated = await staffApi.update(tenantId, staffId, apiInput);
        const enrichedStaff = enrichStaffData(updated);

        setState((prev) => ({
          ...prev,
          staff: prev.staff.map((s) => (s.id === staffId ? enrichedStaff : s)),
        }));

        setIsUpdating(false);
        return enrichedStaff;
      } catch (err) {
        setIsUpdating(false);
        throw err instanceof Error ? err : new Error('Failed to update staff member');
      }
    },
    [tenantId, state.staff]
  );

  /**
   * Delete a staff member
   */
  const deleteStaff = useCallback(
    async (staffId: string): Promise<void> => {
      const useMockData = !tenantId || isDemoMode();

      setIsDeleting(true);

      if (useMockData) {
        await new Promise((resolve) => setTimeout(resolve, 500));

        setState((prev) => {
          const deletedStaff = prev.staff.find((s) => s.id === staffId);
          return {
            ...prev,
            staff: prev.staff.filter((s) => s.id !== staffId),
            total: prev.total - 1,
            stats: {
              ...prev.stats,
              total: prev.stats.total - 1,
              active:
                deletedStaff?.status === 'active'
                  ? prev.stats.active - 1
                  : prev.stats.active,
            },
          };
        });

        setIsDeleting(false);
        return;
      }

      try {
        await staffApi.delete(tenantId, staffId);

        setState((prev) => ({
          ...prev,
          staff: prev.staff.filter((s) => s.id !== staffId),
          total: prev.total - 1,
        }));

        setIsDeleting(false);
      } catch (err) {
        setIsDeleting(false);
        throw err instanceof Error ? err : new Error('Failed to delete staff member');
      }
    },
    [tenantId]
  );

  /**
   * Toggle staff active status
   */
  const toggleStaffActive = useCallback(
    async (staffId: string): Promise<StaffWithDetails | null> => {
      const staff = state.staff.find((s) => s.id === staffId);
      if (!staff) return null;

      return updateStaff(staffId, { active: !staff.active });
    },
    [state.staff, updateStaff]
  );

  /**
   * Update staff availability/working hours
   */
  const updateAvailability = useCallback(
    async (staffId: string, schedule: WorkingHours): Promise<StaffWithDetails | null> => {
      return updateStaff(staffId, { workingHours: schedule });
    },
    [updateStaff]
  );

  // =============================================================================
  // EFFECTS
  // =============================================================================

  // Fetch data on mount and when dependencies change
  useEffect(() => {
    fetchStaff();
  }, [fetchStaff]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  // =============================================================================
  // FILTER HELPERS
  // =============================================================================

  const updateFilters = useCallback((newFilters: Partial<StaffFilterState>) => {
    setFilters((prev) => ({ ...prev, ...newFilters }));
    setPage(1); // Reset to first page when filters change
  }, []);

  const resetFilters = useCallback(() => {
    setFilters({
      search: '',
      role: 'all',
      status: 'all',
      locationId: locationId || 'all',
      serviceId: 'all',
    });
    setPage(1);
  }, [locationId]);

  // =============================================================================
  // COMPUTED VALUES
  // =============================================================================

  const totalPages = Math.ceil(state.total / limit);

  // Get unique roles from staff for filter options
  const roleOptions = useMemo(() => {
    const roles = new Set<string>();
    state.staff.forEach((s) => {
      if (s.role) roles.add(s.role);
    });
    return Array.from(roles).sort();
  }, [state.staff]);

  // =============================================================================
  // REFRESH
  // =============================================================================

  const refresh = useCallback(() => {
    fetchStaff();
    fetchStats();
  }, [fetchStaff, fetchStats]);

  // =============================================================================
  // RETURN
  // =============================================================================

  return {
    // Data
    staff: state.staff,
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

    // Filters
    filters,
    updateFilters,
    resetFilters,
    roleOptions,

    // Loading states
    isLoading: state.isLoading,
    isLoadingStats: state.isLoadingStats,
    isCreating,
    isUpdating,
    isDeleting,
    error: state.error,

    // CRUD operations
    createStaff,
    updateStaff,
    deleteStaff,
    toggleStaffActive,
    updateAvailability,

    // Actions
    refresh,
  };
}

// =============================================================================
// SINGLE STAFF DETAIL HOOK: useStaffDetail
// =============================================================================

export function useStaffDetail(staffId: string | null) {
  const tenantId = useTenantId();
  const [staff, setStaff] = useState<StaffWithDetails | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const fetchStaffDetail = useCallback(async () => {
    if (!staffId) {
      setStaff(null);
      return;
    }

    const useMockData = !tenantId || isDemoMode();

    if (useMockData) {
      setIsLoading(true);
      await new Promise((resolve) => setTimeout(resolve, 200));

      const mockStaffList = getMockStaff();
      const foundStaff = mockStaffList.find((s) => s.id === staffId);

      if (foundStaff) {
        setStaff(foundStaff);
      } else {
        setStaff(null);
      }

      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const staffDetail = await staffApi.get(tenantId, staffId);
      setStaff(enrichStaffData(staffDetail));
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Failed to fetch staff details'));
    } finally {
      setIsLoading(false);
    }
  }, [staffId, tenantId]);

  useEffect(() => {
    fetchStaffDetail();
  }, [fetchStaffDetail]);

  return {
    staff,
    isLoading,
    error,
    refresh: fetchStaffDetail,
  };
}

// =============================================================================
// DEFAULT EXPORT
// =============================================================================

export default useStaffManagement;
