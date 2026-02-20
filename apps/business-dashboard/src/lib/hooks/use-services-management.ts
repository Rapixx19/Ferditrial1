'use client';

import { useState, useCallback, useEffect, useMemo } from 'react';
import { servicesApi } from '../api/services';
import { useTenantId } from './use-auth';
import type { Service, CreateServiceInput, UpdateServiceInput, Staff } from '@/types';

// =============================================================================
// CONSTANTS & HELPERS
// =============================================================================

// Check if demo mode is enabled
const isDemoMode = (): boolean => {
  return process.env.NEXT_PUBLIC_DEMO_MODE === 'true';
};

// =============================================================================
// TYPES
// =============================================================================

// Service categories
export type ServiceCategory =
  | 'Consultation'
  | 'Treatment'
  | 'Follow-up'
  | 'Examination'
  | 'Cosmetic'
  | 'Preventive'
  | 'Other';

// Extended service type with additional fields for UI
export interface ServiceWithDetails extends Service {
  bookingsThisMonth?: number;
  assignedStaffIds?: string[];
  assignedStaff?: Staff[];
}

// Filter state
export interface ServicesFilterState {
  search: string;
  category: 'all' | ServiceCategory;
  status: 'all' | 'active' | 'inactive';
}

// Stats data
export interface ServicesStatsData {
  total: number;
  active: number;
  avgPrice: number;
  totalBookings: number;
  byCategory: Record<string, number>;
}

// =============================================================================
// MOCK DATA FOR DEMO MODE
// =============================================================================

const mockStaff: Staff[] = [
  {
    id: 'staff-1',
    tenantId: 't1',
    name: 'Dr. Sarah Johnson',
    role: 'Dentist',
    email: 'sarah@clinic.com',
    phone: '555-0101',
    specialties: ['General', 'Cosmetic'],
    availabilityRules: {},
    active: true,
    locationId: null,
    userId: null,
    createdAt: '',
    updatedAt: '',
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
    locationId: null,
    userId: null,
    createdAt: '',
    updatedAt: '',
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
    locationId: null,
    userId: null,
    createdAt: '',
    updatedAt: '',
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
    locationId: null,
    userId: null,
    createdAt: '',
    updatedAt: '',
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
    locationId: null,
    userId: null,
    createdAt: '',
    updatedAt: '',
  },
];

function getMockServices(): ServiceWithDetails[] {
  return [
    {
      id: 'svc-1',
      tenantId: 't1',
      name: 'Initial Consultation',
      description:
        'Comprehensive first-time patient evaluation including health history review and treatment planning.',
      durationMinutes: 30,
      price: 75,
      category: 'Consultation',
      requiresStaff: true,
      bufferBeforeMinutes: 0,
      bufferAfterMinutes: 10,
      active: true,
      metadata: {},
      createdAt: '2025-06-01T00:00:00Z',
      updatedAt: '2026-01-15T00:00:00Z',
      bookingsThisMonth: 24,
      assignedStaffIds: ['staff-1', 'staff-2'],
    },
    {
      id: 'svc-2',
      tenantId: 't1',
      name: 'Follow-up Appointment',
      description: 'Brief follow-up visit to check progress and adjust treatment plan if needed.',
      durationMinutes: 15,
      price: 50,
      category: 'Follow-up',
      requiresStaff: true,
      bufferBeforeMinutes: 0,
      bufferAfterMinutes: 5,
      active: true,
      metadata: {},
      createdAt: '2025-06-01T00:00:00Z',
      updatedAt: '2026-01-10T00:00:00Z',
      bookingsThisMonth: 45,
      assignedStaffIds: ['staff-1', 'staff-2', 'staff-3'],
    },
    {
      id: 'svc-3',
      tenantId: 't1',
      name: 'Deep Tissue Massage',
      description: 'Therapeutic massage focusing on deep muscle tension relief and recovery.',
      durationMinutes: 60,
      price: 120,
      category: 'Treatment',
      requiresStaff: true,
      bufferBeforeMinutes: 5,
      bufferAfterMinutes: 15,
      active: true,
      metadata: {},
      createdAt: '2025-08-15T00:00:00Z',
      updatedAt: '2026-01-18T00:00:00Z',
      bookingsThisMonth: 32,
      assignedStaffIds: ['staff-5'],
    },
    {
      id: 'svc-4',
      tenantId: 't1',
      name: 'General Check-up',
      description:
        'Routine health examination including vital signs, physical assessment, and preventive care discussion.',
      durationMinutes: 45,
      price: 100,
      category: 'Examination',
      requiresStaff: true,
      bufferBeforeMinutes: 0,
      bufferAfterMinutes: 10,
      active: true,
      metadata: {},
      createdAt: '2025-07-01T00:00:00Z',
      updatedAt: '2026-01-12T00:00:00Z',
      bookingsThisMonth: 28,
      assignedStaffIds: ['staff-1'],
    },
    {
      id: 'svc-5',
      tenantId: 't1',
      name: 'Physical Therapy Session',
      description:
        'Personalized physical therapy session for injury recovery, mobility improvement, and pain management.',
      durationMinutes: 60,
      price: 150,
      category: 'Treatment',
      requiresStaff: true,
      bufferBeforeMinutes: 5,
      bufferAfterMinutes: 10,
      active: true,
      metadata: {},
      createdAt: '2025-09-01T00:00:00Z',
      updatedAt: '2026-01-19T00:00:00Z',
      bookingsThisMonth: 18,
      assignedStaffIds: ['staff-4'],
    },
    {
      id: 'svc-6',
      tenantId: 't1',
      name: 'Dental Cleaning',
      description:
        'Professional teeth cleaning including tartar removal, polishing, and fluoride treatment.',
      durationMinutes: 60,
      price: 150,
      category: 'Treatment',
      requiresStaff: true,
      bufferBeforeMinutes: 0,
      bufferAfterMinutes: 15,
      active: true,
      metadata: {},
      createdAt: '2025-06-15T00:00:00Z',
      updatedAt: '2026-01-17T00:00:00Z',
      bookingsThisMonth: 36,
      assignedStaffIds: ['staff-3'],
    },
    {
      id: 'svc-7',
      tenantId: 't1',
      name: 'Teeth Whitening',
      description: 'Professional in-office teeth whitening treatment for a brighter smile.',
      durationMinutes: 90,
      price: 350,
      category: 'Cosmetic',
      requiresStaff: true,
      bufferBeforeMinutes: 0,
      bufferAfterMinutes: 15,
      active: true,
      metadata: {},
      createdAt: '2025-10-01T00:00:00Z',
      updatedAt: '2026-01-16T00:00:00Z',
      bookingsThisMonth: 12,
      assignedStaffIds: ['staff-1', 'staff-3'],
    },
    {
      id: 'svc-8',
      tenantId: 't1',
      name: 'Orthodontic Consultation',
      description: 'Assessment for braces, aligners, and other orthodontic treatments.',
      durationMinutes: 45,
      price: 100,
      category: 'Consultation',
      requiresStaff: true,
      bufferBeforeMinutes: 0,
      bufferAfterMinutes: 10,
      active: true,
      metadata: {},
      createdAt: '2025-11-01T00:00:00Z',
      updatedAt: '2026-01-14T00:00:00Z',
      bookingsThisMonth: 8,
      assignedStaffIds: ['staff-2'],
    },
    {
      id: 'svc-9',
      tenantId: 't1',
      name: 'Root Canal Treatment',
      description: 'Endodontic treatment to save damaged or infected teeth.',
      durationMinutes: 120,
      price: 800,
      category: 'Treatment',
      requiresStaff: true,
      bufferBeforeMinutes: 0,
      bufferAfterMinutes: 30,
      active: false,
      metadata: {},
      createdAt: '2025-07-15T00:00:00Z',
      updatedAt: '2025-12-01T00:00:00Z',
      bookingsThisMonth: 0,
      assignedStaffIds: ['staff-1'],
    },
    {
      id: 'svc-10',
      tenantId: 't1',
      name: 'Swedish Massage',
      description: 'Relaxing full-body massage using long strokes and gentle pressure.',
      durationMinutes: 60,
      price: 100,
      category: 'Treatment',
      requiresStaff: true,
      bufferBeforeMinutes: 5,
      bufferAfterMinutes: 15,
      active: true,
      metadata: {},
      createdAt: '2025-12-01T00:00:00Z',
      updatedAt: '2026-01-18T00:00:00Z',
      bookingsThisMonth: 22,
      assignedStaffIds: ['staff-5'],
    },
  ];
}

// =============================================================================
// HOOK STATE INTERFACE
// =============================================================================

interface UseServicesManagementState {
  services: ServiceWithDetails[];
  stats: ServicesStatsData;
  total: number;
  isLoading: boolean;
  isLoadingStats: boolean;
  error: Error | null;
}

interface UseServicesManagementOptions {
  initialPage?: number;
  initialLimit?: number;
}

// =============================================================================
// MAIN HOOK
// =============================================================================

export function useServicesManagement(options: UseServicesManagementOptions = {}) {
  const tenantId = useTenantId();
  const { initialPage = 1, initialLimit = 10 } = options;

  // Pagination state
  const [page, setPage] = useState(initialPage);
  const [limit, setLimit] = useState(initialLimit);

  // Filter state
  const [filters, setFilters] = useState<ServicesFilterState>({
    search: '',
    category: 'all',
    status: 'all',
  });

  // Staff data for enrichment
  const [staff] = useState<Staff[]>(mockStaff);

  // Data state
  const [state, setState] = useState<UseServicesManagementState>({
    services: [],
    stats: { total: 0, active: 0, avgPrice: 0, totalBookings: 0, byCategory: {} },
    total: 0,
    isLoading: true,
    isLoadingStats: true,
    error: null,
  });

  // Mutation loading states
  const [isCreating, setIsCreating] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isTogglingActive, setIsTogglingActive] = useState(false);

  // Fetch services from API
  const fetchServices = useCallback(async () => {
    const useMockData = !tenantId || isDemoMode();

    if (useMockData) {
      setState((prev) => ({ ...prev, isLoading: true, error: null }));

      // Simulate loading delay
      await new Promise((resolve) => setTimeout(resolve, 300));

      let services = getMockServices();

      // Apply filters client-side for mock data
      if (filters.category !== 'all') {
        services = services.filter((s) => s.category === filters.category);
      }

      if (filters.status !== 'all') {
        services = services.filter((s) =>
          filters.status === 'active' ? s.active : !s.active
        );
      }

      if (filters.search) {
        const query = filters.search.toLowerCase();
        services = services.filter(
          (s) =>
            s.name.toLowerCase().includes(query) ||
            s.description?.toLowerCase().includes(query) ||
            s.category?.toLowerCase().includes(query)
        );
      }

      // Calculate mock stats
      const allServices = getMockServices();
      const total = allServices.length;
      const active = allServices.filter((s) => s.active).length;
      const servicesWithPrice = allServices.filter((s) => s.price !== null && s.price > 0);
      const avgPrice =
        servicesWithPrice.length > 0
          ? Math.round(
              servicesWithPrice.reduce((sum, s) => sum + (s.price || 0), 0) /
                servicesWithPrice.length
            )
          : 0;
      const totalBookings = allServices.reduce((sum, s) => sum + (s.bookingsThisMonth || 0), 0);

      // Calculate by category
      const byCategory: Record<string, number> = {};
      allServices.forEach((s) => {
        const cat = s.category || 'Other';
        byCategory[cat] = (byCategory[cat] || 0) + 1;
      });

      // Paginate
      const start = (page - 1) * limit;
      const paginatedServices = services.slice(start, start + limit);

      // Enrich with staff data
      const enrichedServices = paginatedServices.map((service) => ({
        ...service,
        assignedStaff: service.assignedStaffIds
          ? staff.filter((s) => service.assignedStaffIds?.includes(s.id))
          : [],
      }));

      setState({
        services: enrichedServices,
        stats: { total, active, avgPrice, totalBookings, byCategory },
        total: services.length,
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

      if (filters.status === 'active') {
        apiFilters.activeOnly = true;
      }

      // Fetch services
      const response = await servicesApi.list(tenantId, apiFilters);
      const rawServices = response.data || [];

      // Apply client-side filters that API doesn't support
      let filteredServices = rawServices;

      if (filters.category !== 'all') {
        filteredServices = filteredServices.filter((s) => s.category === filters.category);
      }

      if (filters.status === 'inactive') {
        filteredServices = filteredServices.filter((s) => !s.active);
      }

      if (filters.search) {
        const query = filters.search.toLowerCase();
        filteredServices = filteredServices.filter(
          (s) =>
            s.name.toLowerCase().includes(query) ||
            s.description?.toLowerCase().includes(query) ||
            s.category?.toLowerCase().includes(query)
        );
      }

      // Enrich services with additional details
      const enrichedServices: ServiceWithDetails[] = filteredServices.map((service) => ({
        ...service,
        bookingsThisMonth: 0, // Would need separate API call to get actual data
      }));

      setState((prev) => ({
        ...prev,
        services: enrichedServices,
        total: response.total || enrichedServices.length,
        isLoading: false,
        error: null,
      }));
    } catch (err) {
      setState((prev) => ({
        ...prev,
        isLoading: false,
        error: err instanceof Error ? err : new Error('Failed to fetch services'),
      }));
    }
  }, [tenantId, page, limit, filters, staff]);

  // Fetch stats from API
  const fetchStats = useCallback(async () => {
    const useMockData = !tenantId || isDemoMode();

    if (useMockData) {
      // Stats are calculated in fetchServices for mock data
      return;
    }

    setState((prev) => ({ ...prev, isLoadingStats: true }));

    try {
      // Fetch all services to calculate stats
      const response = await servicesApi.list(tenantId, { limit: 1000 });
      const allServices = response.data || [];

      const total = allServices.length;
      const active = allServices.filter((s) => s.active).length;
      const servicesWithPrice = allServices.filter((s) => s.price !== null && s.price > 0);
      const avgPrice =
        servicesWithPrice.length > 0
          ? Math.round(
              servicesWithPrice.reduce((sum, s) => sum + (s.price || 0), 0) /
                servicesWithPrice.length
            )
          : 0;

      // Calculate by category
      const byCategory: Record<string, number> = {};
      allServices.forEach((s) => {
        const cat = s.category || 'Other';
        byCategory[cat] = (byCategory[cat] || 0) + 1;
      });

      setState((prev) => ({
        ...prev,
        stats: {
          total,
          active,
          avgPrice,
          totalBookings: 0, // Would need separate API
          byCategory,
        },
        isLoadingStats: false,
      }));
    } catch {
      setState((prev) => ({ ...prev, isLoadingStats: false }));
    }
  }, [tenantId]);

  // Create a new service
  const createService = useCallback(
    async (data: CreateServiceInput): Promise<ServiceWithDetails | null> => {
      const useMockData = !tenantId || isDemoMode();

      setIsCreating(true);

      if (useMockData) {
        await new Promise((resolve) => setTimeout(resolve, 500));

        const newService: ServiceWithDetails = {
          id: `svc-${Date.now()}`,
          tenantId: 'tenant-1',
          name: data.name,
          description: data.description || null,
          durationMinutes: data.durationMinutes,
          price: data.price ?? null,
          category: data.category || null,
          requiresStaff: data.requiresStaff ?? true,
          bufferBeforeMinutes: data.bufferBeforeMinutes ?? 0,
          bufferAfterMinutes: data.bufferAfterMinutes ?? 10,
          active: true,
          metadata: {},
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          bookingsThisMonth: 0,
          assignedStaffIds: [],
        };

        setState((prev) => ({
          ...prev,
          services: [newService, ...prev.services],
          total: prev.total + 1,
          stats: {
            ...prev.stats,
            total: prev.stats.total + 1,
            active: prev.stats.active + 1,
          },
        }));

        setIsCreating(false);
        return newService;
      }

      try {
        const created = await servicesApi.create(tenantId, data);

        const enrichedService: ServiceWithDetails = {
          ...created,
          bookingsThisMonth: 0,
        };

        setState((prev) => ({
          ...prev,
          services: [enrichedService, ...prev.services],
          total: prev.total + 1,
        }));

        // Refresh stats
        fetchStats();

        setIsCreating(false);
        return enrichedService;
      } catch (err) {
        setIsCreating(false);
        throw err;
      }
    },
    [tenantId, fetchStats]
  );

  // Update an existing service
  const updateService = useCallback(
    async (serviceId: string, data: UpdateServiceInput): Promise<ServiceWithDetails | null> => {
      const useMockData = !tenantId || isDemoMode();

      setIsUpdating(true);

      if (useMockData) {
        await new Promise((resolve) => setTimeout(resolve, 500));

        const existingService = state.services.find((s) => s.id === serviceId);
        if (!existingService) {
          setIsUpdating(false);
          return null;
        }

        const updatedService: ServiceWithDetails = {
          ...existingService,
          ...data,
          updatedAt: new Date().toISOString(),
        };

        setState((prev) => ({
          ...prev,
          services: prev.services.map((s) => (s.id === serviceId ? updatedService : s)),
        }));

        setIsUpdating(false);
        return updatedService;
      }

      try {
        const updated = await servicesApi.update(tenantId, serviceId, data);

        const enrichedService: ServiceWithDetails = {
          ...updated,
          bookingsThisMonth:
            state.services.find((s) => s.id === serviceId)?.bookingsThisMonth || 0,
          assignedStaffIds:
            state.services.find((s) => s.id === serviceId)?.assignedStaffIds || [],
        };

        setState((prev) => ({
          ...prev,
          services: prev.services.map((s) => (s.id === serviceId ? enrichedService : s)),
        }));

        // Refresh stats if active status changed
        if (data.active !== undefined) {
          fetchStats();
        }

        setIsUpdating(false);
        return enrichedService;
      } catch (err) {
        setIsUpdating(false);
        throw err;
      }
    },
    [tenantId, state.services, fetchStats]
  );

  // Delete a service
  const deleteService = useCallback(
    async (serviceId: string): Promise<void> => {
      const useMockData = !tenantId || isDemoMode();

      setIsDeleting(true);

      if (useMockData) {
        await new Promise((resolve) => setTimeout(resolve, 500));

        const deletedService = state.services.find((s) => s.id === serviceId);
        setState((prev) => ({
          ...prev,
          services: prev.services.filter((s) => s.id !== serviceId),
          total: prev.total - 1,
          stats: {
            ...prev.stats,
            total: prev.stats.total - 1,
            active: deletedService?.active ? prev.stats.active - 1 : prev.stats.active,
          },
        }));

        setIsDeleting(false);
        return;
      }

      try {
        await servicesApi.delete(tenantId, serviceId);

        setState((prev) => ({
          ...prev,
          services: prev.services.filter((s) => s.id !== serviceId),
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
    [tenantId, state.services, fetchStats]
  );

  // Toggle service active status
  const toggleServiceActive = useCallback(
    async (serviceId: string): Promise<ServiceWithDetails | null> => {
      const useMockData = !tenantId || isDemoMode();
      const service = state.services.find((s) => s.id === serviceId);
      if (!service) return null;

      const newActiveStatus = !service.active;

      setIsTogglingActive(true);

      if (useMockData) {
        await new Promise((resolve) => setTimeout(resolve, 300));

        setState((prev) => ({
          ...prev,
          services: prev.services.map((s) =>
            s.id === serviceId
              ? { ...s, active: newActiveStatus, updatedAt: new Date().toISOString() }
              : s
          ),
          stats: {
            ...prev.stats,
            active: newActiveStatus ? prev.stats.active + 1 : prev.stats.active - 1,
          },
        }));

        setIsTogglingActive(false);
        return { ...service, active: newActiveStatus };
      }

      try {
        const updated = await servicesApi.update(tenantId, serviceId, {
          active: newActiveStatus,
        });

        const enrichedService: ServiceWithDetails = {
          ...updated,
          bookingsThisMonth: service.bookingsThisMonth || 0,
          assignedStaffIds: service.assignedStaffIds || [],
        };

        setState((prev) => ({
          ...prev,
          services: prev.services.map((s) => (s.id === serviceId ? enrichedService : s)),
        }));

        // Refresh stats
        fetchStats();

        setIsTogglingActive(false);
        return enrichedService;
      } catch (err) {
        setIsTogglingActive(false);
        throw err;
      }
    },
    [tenantId, state.services, fetchStats]
  );

  // Fetch data on mount and when dependencies change
  useEffect(() => {
    fetchServices();
  }, [fetchServices]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  // Update filters
  const updateFilters = useCallback((newFilters: Partial<ServicesFilterState>) => {
    setFilters((prev) => ({ ...prev, ...newFilters }));
    setPage(1); // Reset to first page when filters change
  }, []);

  // Refresh function
  const refresh = useCallback(() => {
    fetchServices();
    fetchStats();
  }, [fetchServices, fetchStats]);

  // Get service by ID helper
  const getServiceById = useCallback(
    (serviceId: string): ServiceWithDetails | undefined => {
      return state.services.find((s) => s.id === serviceId);
    },
    [state.services]
  );

  // Get available categories from current services
  const availableCategories = useMemo(() => {
    const categories = new Set<ServiceCategory>();
    state.services.forEach((s) => {
      if (s.category) {
        categories.add(s.category as ServiceCategory);
      }
    });
    return Array.from(categories);
  }, [state.services]);

  const totalPages = Math.ceil(state.total / limit);

  return {
    // Data
    services: state.services,
    stats: state.stats,
    staff,
    availableCategories,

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

    // Loading states
    isLoading: state.isLoading,
    isLoadingStats: state.isLoadingStats,
    isCreating,
    isUpdating,
    isDeleting,
    isTogglingActive,
    isMutating: isCreating || isUpdating || isDeleting || isTogglingActive,

    // Error
    error: state.error,

    // Helpers
    getServiceById,

    // Actions
    refresh,
    createService,
    updateService,
    deleteService,
    toggleServiceActive,
  };
}

// =============================================================================
// SERVICE DETAIL HOOK
// =============================================================================

export function useServiceDetail(serviceId: string | null) {
  const tenantId = useTenantId();
  const [service, setService] = useState<ServiceWithDetails | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const fetchServiceDetail = useCallback(async () => {
    if (!serviceId) {
      setService(null);
      return;
    }

    const useMockData = !tenantId || isDemoMode();

    if (useMockData) {
      setIsLoading(true);
      await new Promise((resolve) => setTimeout(resolve, 200));

      const mockServices = getMockServices();
      const foundService = mockServices.find((s) => s.id === serviceId);

      if (foundService) {
        // Enrich with staff data
        const enrichedService: ServiceWithDetails = {
          ...foundService,
          assignedStaff: foundService.assignedStaffIds
            ? mockStaff.filter((s) => foundService.assignedStaffIds?.includes(s.id))
            : [],
        };
        setService(enrichedService);
      } else {
        setService(null);
      }

      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const serviceDetail = await servicesApi.get(tenantId, serviceId);

      const enrichedService: ServiceWithDetails = {
        ...serviceDetail,
        bookingsThisMonth: 0, // Would need separate API
      };

      setService(enrichedService);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Failed to fetch service details'));
    } finally {
      setIsLoading(false);
    }
  }, [serviceId, tenantId]);

  useEffect(() => {
    fetchServiceDetail();
  }, [fetchServiceDetail]);

  return {
    service,
    isLoading,
    error,
    refresh: fetchServiceDetail,
  };
}

export default useServicesManagement;
