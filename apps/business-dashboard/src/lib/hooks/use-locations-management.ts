'use client';

import { useState, useCallback, useEffect } from 'react';
import { locationsApi } from '../api/locations';
import { useTenantId } from './use-auth';
import type {
  Location,
  Staff,
  Service,
  CreateLocationInput,
  UpdateLocationInput,
} from '@/types';

// =============================================================================
// Types
// =============================================================================

// Check if demo mode is enabled
const isDemoMode = (): boolean => {
  return process.env.NEXT_PUBLIC_DEMO_MODE === 'true';
};

/**
 * Business hours for a single day
 */
export interface DayHours {
  open: string;
  close: string;
}

/**
 * Complete business hours for a week
 */
export interface BusinessHours {
  monday: DayHours | null;
  tuesday: DayHours | null;
  wednesday: DayHours | null;
  thursday: DayHours | null;
  friday: DayHours | null;
  saturday: DayHours | null;
  sunday: DayHours | null;
}

/**
 * Extended location type with additional UI fields
 */
export interface LocationWithDetails extends Location {
  businessHours?: BusinessHours;
  staffCount?: number;
  serviceCount?: number;
  assignedStaffIds?: string[];
  availableServiceIds?: string[];
  email?: string;
  isDefault?: boolean;
}

/**
 * Filter state for locations list
 */
export interface LocationsFilterState {
  search: string;
  status: 'all' | 'active' | 'inactive';
}

/**
 * Location statistics
 */
export interface LocationsStatsData {
  total: number;
  active: number;
  inactive: number;
  totalStaff: number;
  totalServices: number;
}

/**
 * Input for creating a location
 */
export interface CreateLocationData {
  name: string;
  address?: string;
  phone?: string;
  email?: string;
  timezone?: string;
  businessHours?: BusinessHours;
  active?: boolean;
}

/**
 * Input for updating a location
 */
export interface UpdateLocationData extends Partial<CreateLocationData> {}

// =============================================================================
// Default Values
// =============================================================================

const defaultBusinessHours: BusinessHours = {
  monday: { open: '09:00', close: '17:00' },
  tuesday: { open: '09:00', close: '17:00' },
  wednesday: { open: '09:00', close: '17:00' },
  thursday: { open: '09:00', close: '17:00' },
  friday: { open: '09:00', close: '17:00' },
  saturday: null,
  sunday: null,
};

// =============================================================================
// Mock Data (Demo Mode)
// =============================================================================

const mockStaff: Staff[] = [
  {
    id: 'staff-1',
    tenantId: 't1',
    name: 'Dr. Sarah Johnson',
    role: 'Physician',
    email: 'sarah@clinic.com',
    phone: '555-0101',
    specialties: ['General', 'Cosmetic'],
    availabilityRules: {},
    active: true,
    locationId: 'loc-1',
    userId: null,
    createdAt: '2025-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'staff-2',
    tenantId: 't1',
    name: 'Dr. Michael Chen',
    role: 'Orthodontist',
    email: 'michael@clinic.com',
    phone: '555-0102',
    specialties: ['Braces', 'Aligners'],
    availabilityRules: {},
    active: true,
    locationId: 'loc-1',
    userId: null,
    createdAt: '2025-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'staff-3',
    tenantId: 't1',
    name: 'Emily Davis',
    role: 'Hygienist',
    email: 'emily@clinic.com',
    phone: '555-0103',
    specialties: ['Cleaning', 'Prevention'],
    availabilityRules: {},
    active: true,
    locationId: 'loc-2',
    userId: null,
    createdAt: '2025-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'staff-4',
    tenantId: 't1',
    name: 'James Wilson',
    role: 'Therapist',
    email: 'james@clinic.com',
    phone: '555-0104',
    specialties: ['Physical Therapy', 'Rehabilitation'],
    availabilityRules: {},
    active: true,
    locationId: 'loc-2',
    userId: null,
    createdAt: '2025-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'staff-5',
    tenantId: 't1',
    name: 'Lisa Martinez',
    role: 'Massage Therapist',
    email: 'lisa@clinic.com',
    phone: '555-0105',
    specialties: ['Deep Tissue', 'Swedish'],
    availabilityRules: {},
    active: true,
    locationId: 'loc-3',
    userId: null,
    createdAt: '2025-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
];

const mockServices: Service[] = [
  {
    id: 'svc-1',
    tenantId: 't1',
    name: 'Initial Consultation',
    description: 'Comprehensive first-time evaluation',
    durationMinutes: 30,
    price: 75,
    category: 'Consultation',
    requiresStaff: true,
    bufferBeforeMinutes: 0,
    bufferAfterMinutes: 10,
    active: true,
    metadata: {},
    createdAt: '2025-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'svc-2',
    tenantId: 't1',
    name: 'Follow-up Appointment',
    description: 'Brief follow-up visit',
    durationMinutes: 15,
    price: 50,
    category: 'Follow-up',
    requiresStaff: true,
    bufferBeforeMinutes: 0,
    bufferAfterMinutes: 5,
    active: true,
    metadata: {},
    createdAt: '2025-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'svc-3',
    tenantId: 't1',
    name: 'Deep Tissue Massage',
    description: 'Therapeutic massage',
    durationMinutes: 60,
    price: 120,
    category: 'Treatment',
    requiresStaff: true,
    bufferBeforeMinutes: 5,
    bufferAfterMinutes: 15,
    active: true,
    metadata: {},
    createdAt: '2025-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'svc-4',
    tenantId: 't1',
    name: 'Dental Cleaning',
    description: 'Professional teeth cleaning',
    durationMinutes: 60,
    price: 150,
    category: 'Treatment',
    requiresStaff: true,
    bufferBeforeMinutes: 0,
    bufferAfterMinutes: 15,
    active: true,
    metadata: {},
    createdAt: '2025-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'svc-5',
    tenantId: 't1',
    name: 'Physical Therapy Session',
    description: 'Personalized therapy session',
    durationMinutes: 60,
    price: 150,
    category: 'Treatment',
    requiresStaff: true,
    bufferBeforeMinutes: 5,
    bufferAfterMinutes: 10,
    active: true,
    metadata: {},
    createdAt: '2025-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
];

function getMockLocations(): LocationWithDetails[] {
  return [
    {
      id: 'loc-1',
      tenantId: 't1',
      name: 'Main Office',
      address: '123 Healthcare Blvd, Suite 100, San Francisco, CA 94102',
      phoneNumber: '+1 (555) 123-4567',
      timezone: 'America/Los_Angeles',
      settings: {},
      active: true,
      createdAt: '2024-01-15T08:00:00Z',
      updatedAt: '2026-01-15T08:00:00Z',
      email: 'mainoffice@clinic.com',
      isDefault: true,
      businessHours: {
        monday: { open: '08:00', close: '18:00' },
        tuesday: { open: '08:00', close: '18:00' },
        wednesday: { open: '08:00', close: '18:00' },
        thursday: { open: '08:00', close: '18:00' },
        friday: { open: '08:00', close: '17:00' },
        saturday: { open: '09:00', close: '14:00' },
        sunday: null,
      },
      staffCount: 2,
      serviceCount: 4,
      assignedStaffIds: ['staff-1', 'staff-2'],
      availableServiceIds: ['svc-1', 'svc-2', 'svc-3', 'svc-4'],
    },
    {
      id: 'loc-2',
      tenantId: 't1',
      name: 'Downtown Clinic',
      address: '456 Medical Center Dr, Floor 3, San Francisco, CA 94103',
      phoneNumber: '+1 (555) 234-5678',
      timezone: 'America/Los_Angeles',
      settings: {},
      active: true,
      createdAt: '2024-06-20T09:00:00Z',
      updatedAt: '2026-01-10T10:00:00Z',
      email: 'downtown@clinic.com',
      isDefault: false,
      businessHours: {
        monday: { open: '09:00', close: '19:00' },
        tuesday: { open: '09:00', close: '19:00' },
        wednesday: { open: '09:00', close: '19:00' },
        thursday: { open: '09:00', close: '19:00' },
        friday: { open: '09:00', close: '18:00' },
        saturday: null,
        sunday: null,
      },
      staffCount: 2,
      serviceCount: 3,
      assignedStaffIds: ['staff-3', 'staff-4'],
      availableServiceIds: ['svc-1', 'svc-2', 'svc-5'],
    },
    {
      id: 'loc-3',
      tenantId: 't1',
      name: 'Wellness Center',
      address: '789 Relaxation Way, San Francisco, CA 94104',
      phoneNumber: '+1 (555) 345-6789',
      timezone: 'America/Los_Angeles',
      settings: {},
      active: true,
      createdAt: '2025-03-10T11:00:00Z',
      updatedAt: '2026-01-18T14:00:00Z',
      email: 'wellness@clinic.com',
      isDefault: false,
      businessHours: {
        monday: { open: '10:00', close: '20:00' },
        tuesday: { open: '10:00', close: '20:00' },
        wednesday: { open: '10:00', close: '20:00' },
        thursday: { open: '10:00', close: '20:00' },
        friday: { open: '10:00', close: '20:00' },
        saturday: { open: '10:00', close: '18:00' },
        sunday: { open: '12:00', close: '17:00' },
      },
      staffCount: 1,
      serviceCount: 2,
      assignedStaffIds: ['staff-5'],
      availableServiceIds: ['svc-3', 'svc-5'],
    },
    {
      id: 'loc-4',
      tenantId: 't1',
      name: 'East Bay Branch',
      address: '321 Oakland Ave, Oakland, CA 94612',
      phoneNumber: '+1 (555) 456-7890',
      timezone: 'America/Los_Angeles',
      settings: {},
      active: false,
      createdAt: '2025-08-15T10:00:00Z',
      updatedAt: '2025-12-01T09:00:00Z',
      email: 'eastbay@clinic.com',
      isDefault: false,
      businessHours: defaultBusinessHours,
      staffCount: 0,
      serviceCount: 0,
      assignedStaffIds: [],
      availableServiceIds: [],
    },
  ];
}

// =============================================================================
// Helper Functions
// =============================================================================

/**
 * Convert API location to LocationWithDetails
 */
function enrichLocation(location: Location): LocationWithDetails {
  // Parse business hours from settings if available
  const businessHours = (location.settings?.businessHours as BusinessHours) || defaultBusinessHours;
  const email = (location.settings?.email as string) || undefined;
  const isDefault = (location.settings?.isDefault as boolean) || false;
  const staffCount = (location.settings?.staffCount as number) || 0;
  const serviceCount = (location.settings?.serviceCount as number) || 0;
  const assignedStaffIds = (location.settings?.assignedStaffIds as string[]) || [];
  const availableServiceIds = (location.settings?.availableServiceIds as string[]) || [];

  return {
    ...location,
    businessHours,
    email,
    isDefault,
    staffCount,
    serviceCount,
    assignedStaffIds,
    availableServiceIds,
  };
}

/**
 * Convert CreateLocationData to CreateLocationInput
 */
function toCreateLocationInput(data: CreateLocationData): CreateLocationInput {
  return {
    name: data.name,
    address: data.address,
    phoneNumber: data.phone,
    timezone: data.timezone,
  };
}

/**
 * Convert UpdateLocationData to UpdateLocationInput
 */
function toUpdateLocationInput(data: UpdateLocationData): UpdateLocationInput {
  const input: UpdateLocationInput = {};

  if (data.name !== undefined) input.name = data.name;
  if (data.address !== undefined) input.address = data.address;
  if (data.phone !== undefined) input.phoneNumber = data.phone;
  if (data.timezone !== undefined) input.timezone = data.timezone;
  if (data.active !== undefined) input.active = data.active;

  // Store additional fields in settings
  if (data.businessHours || data.email) {
    input.settings = {
      ...(data.businessHours && { businessHours: data.businessHours }),
      ...(data.email && { email: data.email }),
    };
  }

  return input;
}

// =============================================================================
// State Types
// =============================================================================

interface UseLocationsState {
  locations: LocationWithDetails[];
  stats: LocationsStatsData;
  total: number;
  isLoading: boolean;
  isLoadingStats: boolean;
  error: Error | null;
}

interface UseLocationsOptions {
  initialPage?: number;
  initialLimit?: number;
}

// =============================================================================
// Main Hook: useLocationsManagement
// =============================================================================

/**
 * Hook for managing locations list with filtering, pagination, and CRUD operations
 */
export function useLocationsManagement(options: UseLocationsOptions = {}) {
  const tenantId = useTenantId();
  const { initialPage = 1, initialLimit = 10 } = options;

  // Pagination state
  const [page, setPage] = useState(initialPage);
  const [limit, setLimit] = useState(initialLimit);

  // Filter state
  const [filters, setFilters] = useState<LocationsFilterState>({
    search: '',
    status: 'all',
  });

  // Data state
  const [state, setState] = useState<UseLocationsState>({
    locations: [],
    stats: { total: 0, active: 0, inactive: 0, totalStaff: 0, totalServices: 0 },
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
  // Fetch Locations
  // =============================================================================

  const fetchLocations = useCallback(async () => {
    const useMockData = !tenantId || isDemoMode();

    if (useMockData) {
      setState((prev) => ({ ...prev, isLoading: true, error: null }));

      // Simulate loading delay
      await new Promise((resolve) => setTimeout(resolve, 300));

      let locations = getMockLocations();

      // Apply filters client-side for mock data
      if (filters.status !== 'all') {
        const isActive = filters.status === 'active';
        locations = locations.filter((l) => l.active === isActive);
      }

      if (filters.search) {
        const query = filters.search.toLowerCase();
        locations = locations.filter(
          (l) =>
            l.name.toLowerCase().includes(query) ||
            (l.address && l.address.toLowerCase().includes(query)) ||
            (l.phoneNumber && l.phoneNumber.includes(query)) ||
            (l.email && l.email.toLowerCase().includes(query))
        );
      }

      // Calculate stats from all mock locations (not filtered)
      const allLocations = getMockLocations();
      const stats: LocationsStatsData = {
        total: allLocations.length,
        active: allLocations.filter((l) => l.active).length,
        inactive: allLocations.filter((l) => !l.active).length,
        totalStaff: allLocations.reduce((sum, l) => sum + (l.staffCount || 0), 0),
        totalServices: new Set(allLocations.flatMap((l) => l.availableServiceIds || [])).size,
      };

      // Paginate
      const start = (page - 1) * limit;
      const paginatedLocations = locations.slice(start, start + limit);

      setState({
        locations: paginatedLocations,
        stats,
        total: locations.length,
        isLoading: false,
        isLoadingStats: false,
        error: null,
      });

      return;
    }

    setState((prev) => ({ ...prev, isLoading: true, error: null }));

    try {
      const response = await locationsApi.list(tenantId, {
        page,
        limit,
        activeOnly: filters.status === 'active' ? true : filters.status === 'inactive' ? false : undefined,
      });

      const rawLocations = response.data || [];

      // Enrich locations with additional fields
      let enrichedLocations = rawLocations.map(enrichLocation);

      // Apply search filter client-side if needed (API may not support it)
      if (filters.search) {
        const query = filters.search.toLowerCase();
        enrichedLocations = enrichedLocations.filter(
          (l) =>
            l.name.toLowerCase().includes(query) ||
            (l.address && l.address.toLowerCase().includes(query)) ||
            (l.phoneNumber && l.phoneNumber.includes(query))
        );
      }

      setState((prev) => ({
        ...prev,
        locations: enrichedLocations,
        total: response.total || enrichedLocations.length,
        isLoading: false,
        error: null,
      }));
    } catch (err) {
      setState((prev) => ({
        ...prev,
        isLoading: false,
        error: err instanceof Error ? err : new Error('Failed to fetch locations'),
      }));
    }
  }, [tenantId, page, limit, filters]);

  // =============================================================================
  // Fetch Stats
  // =============================================================================

  const fetchStats = useCallback(async () => {
    const useMockData = !tenantId || isDemoMode();

    if (useMockData) {
      // Stats are calculated in fetchLocations for mock data
      return;
    }

    setState((prev) => ({ ...prev, isLoadingStats: true }));

    try {
      // Fetch all locations to calculate stats
      const response = await locationsApi.list(tenantId, { limit: 1000 });
      const allLocations = (response.data || []).map(enrichLocation);

      const stats: LocationsStatsData = {
        total: allLocations.length,
        active: allLocations.filter((l) => l.active).length,
        inactive: allLocations.filter((l) => !l.active).length,
        totalStaff: allLocations.reduce((sum, l) => sum + (l.staffCount || 0), 0),
        totalServices: new Set(allLocations.flatMap((l) => l.availableServiceIds || [])).size,
      };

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
  // CRUD Operations
  // =============================================================================

  /**
   * Create a new location
   */
  const createLocation = useCallback(
    async (data: CreateLocationData): Promise<LocationWithDetails | null> => {
      const useMockData = !tenantId || isDemoMode();

      setIsCreating(true);

      if (useMockData) {
        await new Promise((resolve) => setTimeout(resolve, 500));

        const newLocation: LocationWithDetails = {
          id: `loc-${Date.now()}`,
          tenantId: 'tenant-1',
          name: data.name,
          address: data.address || null,
          phoneNumber: data.phone || null,
          timezone: data.timezone || 'America/Los_Angeles',
          settings: {},
          active: data.active !== false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          email: data.email,
          isDefault: false,
          businessHours: data.businessHours || defaultBusinessHours,
          staffCount: 0,
          serviceCount: 0,
          assignedStaffIds: [],
          availableServiceIds: [],
        };

        setState((prev) => ({
          ...prev,
          locations: [newLocation, ...prev.locations],
          total: prev.total + 1,
          stats: {
            ...prev.stats,
            total: prev.stats.total + 1,
            active: newLocation.active ? prev.stats.active + 1 : prev.stats.active,
            inactive: !newLocation.active ? prev.stats.inactive + 1 : prev.stats.inactive,
          },
        }));

        setIsCreating(false);
        return newLocation;
      }

      try {
        const created = await locationsApi.create(tenantId, toCreateLocationInput(data));
        const enrichedLocation = enrichLocation(created);

        setState((prev) => ({
          ...prev,
          locations: [enrichedLocation, ...prev.locations],
          total: prev.total + 1,
        }));

        // Refresh stats
        fetchStats();

        setIsCreating(false);
        return enrichedLocation;
      } catch (err) {
        setIsCreating(false);
        throw err;
      }
    },
    [tenantId, fetchStats]
  );

  /**
   * Update an existing location
   */
  const updateLocation = useCallback(
    async (locationId: string, data: UpdateLocationData): Promise<LocationWithDetails | null> => {
      const useMockData = !tenantId || isDemoMode();

      setIsUpdating(true);

      if (useMockData) {
        await new Promise((resolve) => setTimeout(resolve, 500));

        const oldLocation = state.locations.find((l) => l.id === locationId);
        if (!oldLocation) {
          setIsUpdating(false);
          return null;
        }

        const updatedLocation: LocationWithDetails = {
          ...oldLocation,
          ...data,
          phoneNumber: data.phone ?? oldLocation.phoneNumber,
          updatedAt: new Date().toISOString(),
        };

        setState((prev) => {
          const wasActive = oldLocation.active;
          const isNowActive = data.active ?? wasActive;
          const activeChange = wasActive !== isNowActive ? (isNowActive ? 1 : -1) : 0;

          return {
            ...prev,
            locations: prev.locations.map((l) => (l.id === locationId ? updatedLocation : l)),
            stats: {
              ...prev.stats,
              active: prev.stats.active + activeChange,
              inactive: prev.stats.inactive - activeChange,
            },
          };
        });

        setIsUpdating(false);
        return updatedLocation;
      }

      try {
        const updated = await locationsApi.update(tenantId, locationId, toUpdateLocationInput(data));
        const enrichedLocation = enrichLocation(updated);

        setState((prev) => ({
          ...prev,
          locations: prev.locations.map((l) => (l.id === locationId ? enrichedLocation : l)),
        }));

        // Refresh stats if active status changed
        if (data.active !== undefined) {
          fetchStats();
        }

        setIsUpdating(false);
        return enrichedLocation;
      } catch (err) {
        setIsUpdating(false);
        throw err;
      }
    },
    [tenantId, state.locations, fetchStats]
  );

  /**
   * Delete a location
   */
  const deleteLocation = useCallback(
    async (locationId: string): Promise<void> => {
      const useMockData = !tenantId || isDemoMode();

      setIsDeleting(true);

      if (useMockData) {
        await new Promise((resolve) => setTimeout(resolve, 500));

        setState((prev) => {
          const deletedLocation = prev.locations.find((l) => l.id === locationId);
          return {
            ...prev,
            locations: prev.locations.filter((l) => l.id !== locationId),
            total: prev.total - 1,
            stats: {
              ...prev.stats,
              total: prev.stats.total - 1,
              active: deletedLocation?.active ? prev.stats.active - 1 : prev.stats.active,
              inactive: !deletedLocation?.active ? prev.stats.inactive - 1 : prev.stats.inactive,
              totalStaff: prev.stats.totalStaff - (deletedLocation?.staffCount || 0),
            },
          };
        });

        setIsDeleting(false);
        return;
      }

      try {
        await locationsApi.delete(tenantId, locationId);

        setState((prev) => ({
          ...prev,
          locations: prev.locations.filter((l) => l.id !== locationId),
          total: prev.total - 1,
        }));

        // Refresh stats
        fetchStats();

        setIsDeleting(false);
      } catch (err) {
        setIsDeleting(false);
        throw err;
      }
    },
    [tenantId, fetchStats]
  );

  /**
   * Toggle location active status
   */
  const toggleLocationActive = useCallback(
    async (locationId: string): Promise<LocationWithDetails | null> => {
      const location = state.locations.find((l) => l.id === locationId);
      if (!location) return null;

      return updateLocation(locationId, { active: !location.active });
    },
    [state.locations, updateLocation]
  );

  /**
   * Set a location as the default (primary) location
   */
  const setDefaultLocation = useCallback(
    async (locationId: string): Promise<void> => {
      const useMockData = !tenantId || isDemoMode();

      if (useMockData) {
        await new Promise((resolve) => setTimeout(resolve, 300));

        setState((prev) => ({
          ...prev,
          locations: prev.locations.map((l) => ({
            ...l,
            isDefault: l.id === locationId,
          })),
        }));
        return;
      }

      // In real mode, update all locations to set the new default
      // First, unset current default
      const currentDefault = state.locations.find((l) => l.isDefault);
      if (currentDefault && currentDefault.id !== locationId) {
        await locationsApi.update(tenantId, currentDefault.id, {
          settings: { ...currentDefault.settings, isDefault: false },
        });
      }

      // Set new default
      await locationsApi.update(tenantId, locationId, {
        settings: { isDefault: true },
      });

      setState((prev) => ({
        ...prev,
        locations: prev.locations.map((l) => ({
          ...l,
          isDefault: l.id === locationId,
        })),
      }));
    },
    [tenantId, state.locations]
  );

  // =============================================================================
  // Effects
  // =============================================================================

  useEffect(() => {
    fetchLocations();
  }, [fetchLocations]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  // =============================================================================
  // Filter Updates
  // =============================================================================

  const updateFilters = useCallback((newFilters: Partial<LocationsFilterState>) => {
    setFilters((prev) => ({ ...prev, ...newFilters }));
    setPage(1); // Reset to first page when filters change
  }, []);

  // =============================================================================
  // Refresh
  // =============================================================================

  const refresh = useCallback(() => {
    fetchLocations();
    fetchStats();
  }, [fetchLocations, fetchStats]);

  // =============================================================================
  // Computed Values
  // =============================================================================

  const totalPages = Math.ceil(state.total / limit);

  // Get staff assigned to a specific location
  const getAssignedStaff = useCallback((locationId: string): Staff[] => {
    if (isDemoMode()) {
      return mockStaff.filter((s) => s.locationId === locationId);
    }
    // In real mode, this would need to be fetched separately
    return [];
  }, []);

  // Get services available at a specific location
  const getAvailableServices = useCallback((location: LocationWithDetails): Service[] => {
    if (isDemoMode()) {
      return mockServices.filter((s) => location.availableServiceIds?.includes(s.id));
    }
    // In real mode, this would need to be fetched separately
    return [];
  }, []);

  // =============================================================================
  // Return
  // =============================================================================

  return {
    // Data
    locations: state.locations,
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

    // State
    isLoading: state.isLoading,
    isLoadingStats: state.isLoadingStats,
    error: state.error,

    // Mutation states
    isCreating,
    isUpdating,
    isDeleting,

    // Actions
    refresh,
    createLocation,
    updateLocation,
    deleteLocation,
    toggleLocationActive,
    setDefaultLocation,

    // Helpers
    getAssignedStaff,
    getAvailableServices,
  };
}

// =============================================================================
// Detail Hook: useLocationDetail
// =============================================================================

/**
 * Hook for fetching a single location with full details
 */
export function useLocationDetail(locationId: string | null) {
  const tenantId = useTenantId();
  const [location, setLocation] = useState<LocationWithDetails | null>(null);
  const [assignedStaff, setAssignedStaff] = useState<Staff[]>([]);
  const [availableServices, setAvailableServices] = useState<Service[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const fetchLocationDetail = useCallback(async () => {
    if (!locationId) {
      setLocation(null);
      setAssignedStaff([]);
      setAvailableServices([]);
      return;
    }

    const useMockData = !tenantId || isDemoMode();

    if (useMockData) {
      setIsLoading(true);
      await new Promise((resolve) => setTimeout(resolve, 200));

      const mockLocations = getMockLocations();
      const foundLocation = mockLocations.find((l) => l.id === locationId);

      if (foundLocation) {
        setLocation(foundLocation);
        setAssignedStaff(mockStaff.filter((s) => s.locationId === locationId));
        setAvailableServices(
          mockServices.filter((s) => foundLocation.availableServiceIds?.includes(s.id))
        );
      } else {
        setLocation(null);
        setAssignedStaff([]);
        setAvailableServices([]);
      }

      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const locationDetail = await locationsApi.get(tenantId, locationId);
      const enrichedLocation = enrichLocation(locationDetail);

      setLocation(enrichedLocation);
      // In a real app, you would also fetch staff and services here
      setAssignedStaff([]);
      setAvailableServices([]);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Failed to fetch location details'));
    } finally {
      setIsLoading(false);
    }
  }, [locationId, tenantId]);

  useEffect(() => {
    fetchLocationDetail();
  }, [fetchLocationDetail]);

  return {
    location,
    assignedStaff,
    availableServices,
    isLoading,
    error,
    refresh: fetchLocationDetail,
  };
}

// =============================================================================
// Exports
// =============================================================================

export default useLocationsManagement;
