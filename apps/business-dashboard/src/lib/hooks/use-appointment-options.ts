'use client';

import { useState, useCallback, useEffect } from 'react';
import { servicesApi } from '../api/services';
import { staffApi } from '../api/staff';
import { customersApi } from '../api/customers';
import { useTenantId } from './use-auth';
import type { Service, Staff, Customer } from '@/types';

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

// =============================================================================
// TYPES
// =============================================================================

interface UseAppointmentOptionsState {
  services: Service[];
  staff: Staff[];
  customers: Customer[];
  isLoading: boolean;
  isLoadingServices: boolean;
  isLoadingStaff: boolean;
  isLoadingCustomers: boolean;
  error: Error | null;
}

interface SelectOption {
  value: string;
  label: string;
}

// =============================================================================
// MAIN HOOK
// =============================================================================

export function useAppointmentOptions() {
  const tenantId = useTenantId();

  const [state, setState] = useState<UseAppointmentOptionsState>({
    services: [],
    staff: [],
    customers: [],
    isLoading: true,
    isLoadingServices: true,
    isLoadingStaff: true,
    isLoadingCustomers: true,
    error: null,
  });

  // Fetch services
  const fetchServices = useCallback(async () => {
    const useMockData = !tenantId || isDemoMode();

    setState(prev => ({ ...prev, isLoadingServices: true }));

    if (useMockData) {
      await new Promise(resolve => setTimeout(resolve, 200));
      setState(prev => ({
        ...prev,
        services: mockServices,
        isLoadingServices: false,
        isLoading: !prev.isLoadingStaff && !prev.isLoadingCustomers ? false : prev.isLoading,
      }));
      return;
    }

    try {
      const response = await servicesApi.list(tenantId, { activeOnly: true, limit: 100 });
      setState(prev => ({
        ...prev,
        services: response.data || [],
        isLoadingServices: false,
        isLoading: !prev.isLoadingStaff && !prev.isLoadingCustomers ? false : prev.isLoading,
      }));
    } catch (err) {
      setState(prev => ({
        ...prev,
        isLoadingServices: false,
        error: err instanceof Error ? err : new Error('Failed to fetch services'),
      }));
    }
  }, [tenantId]);

  // Fetch staff
  const fetchStaff = useCallback(async () => {
    const useMockData = !tenantId || isDemoMode();

    setState(prev => ({ ...prev, isLoadingStaff: true }));

    if (useMockData) {
      await new Promise(resolve => setTimeout(resolve, 200));
      setState(prev => ({
        ...prev,
        staff: mockStaff,
        isLoadingStaff: false,
        isLoading: !prev.isLoadingServices && !prev.isLoadingCustomers ? false : prev.isLoading,
      }));
      return;
    }

    try {
      const response = await staffApi.list(tenantId, { activeOnly: true, limit: 100 });
      setState(prev => ({
        ...prev,
        staff: response.data || [],
        isLoadingStaff: false,
        isLoading: !prev.isLoadingServices && !prev.isLoadingCustomers ? false : prev.isLoading,
      }));
    } catch (err) {
      setState(prev => ({
        ...prev,
        isLoadingStaff: false,
        error: err instanceof Error ? err : new Error('Failed to fetch staff'),
      }));
    }
  }, [tenantId]);

  // Fetch customers
  const fetchCustomers = useCallback(async () => {
    const useMockData = !tenantId || isDemoMode();

    setState(prev => ({ ...prev, isLoadingCustomers: true }));

    if (useMockData) {
      await new Promise(resolve => setTimeout(resolve, 200));
      setState(prev => ({
        ...prev,
        customers: mockCustomers,
        isLoadingCustomers: false,
        isLoading: !prev.isLoadingServices && !prev.isLoadingStaff ? false : prev.isLoading,
      }));
      return;
    }

    try {
      const response = await customersApi.list(tenantId, { limit: 100 });
      setState(prev => ({
        ...prev,
        customers: response.data || [],
        isLoadingCustomers: false,
        isLoading: !prev.isLoadingServices && !prev.isLoadingStaff ? false : prev.isLoading,
      }));
    } catch (err) {
      setState(prev => ({
        ...prev,
        isLoadingCustomers: false,
        error: err instanceof Error ? err : new Error('Failed to fetch customers'),
      }));
    }
  }, [tenantId]);

  // Fetch all data on mount
  useEffect(() => {
    fetchServices();
    fetchStaff();
    fetchCustomers();
  }, [fetchServices, fetchStaff, fetchCustomers]);

  // Refresh function
  const refresh = useCallback(() => {
    fetchServices();
    fetchStaff();
    fetchCustomers();
  }, [fetchServices, fetchStaff, fetchCustomers]);

  // Convert to select options
  const serviceOptions: SelectOption[] = state.services.map(s => ({
    value: s.id,
    label: `${s.name}${s.price ? ` - $${s.price}` : ''} (${s.durationMinutes} min)`,
  }));

  const staffOptions: SelectOption[] = state.staff.map(s => ({
    value: s.id,
    label: `${s.name}${s.role ? ` (${s.role})` : ''}`,
  }));

  const customerOptions: SelectOption[] = state.customers.map(c => ({
    value: c.id,
    label: c.name || c.email || c.phone || 'Unknown',
  }));

  // Get entity by ID helpers
  const getServiceById = useCallback((id: string): Service | undefined => {
    return state.services.find(s => s.id === id);
  }, [state.services]);

  const getStaffById = useCallback((id: string): Staff | undefined => {
    return state.staff.find(s => s.id === id);
  }, [state.staff]);

  const getCustomerById = useCallback((id: string): Customer | undefined => {
    return state.customers.find(c => c.id === id);
  }, [state.customers]);

  return {
    // Raw data
    services: state.services,
    staff: state.staff,
    customers: state.customers,

    // Select options
    serviceOptions,
    staffOptions,
    customerOptions,

    // Loading states
    isLoading: state.isLoading,
    isLoadingServices: state.isLoadingServices,
    isLoadingStaff: state.isLoadingStaff,
    isLoadingCustomers: state.isLoadingCustomers,

    // Error
    error: state.error,

    // Helpers
    getServiceById,
    getStaffById,
    getCustomerById,

    // Actions
    refresh,
  };
}

// =============================================================================
// INDIVIDUAL HOOKS (for more granular control)
// =============================================================================

export function useServices() {
  const tenantId = useTenantId();
  const [services, setServices] = useState<Service[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchServices = useCallback(async () => {
    const useMockData = !tenantId || isDemoMode();

    setIsLoading(true);
    setError(null);

    if (useMockData) {
      await new Promise(resolve => setTimeout(resolve, 200));
      setServices(mockServices);
      setIsLoading(false);
      return;
    }

    try {
      const response = await servicesApi.list(tenantId, { activeOnly: true, limit: 100 });
      setServices(response.data || []);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Failed to fetch services'));
    } finally {
      setIsLoading(false);
    }
  }, [tenantId]);

  useEffect(() => {
    fetchServices();
  }, [fetchServices]);

  const options: SelectOption[] = services.map(s => ({
    value: s.id,
    label: `${s.name}${s.price ? ` - $${s.price}` : ''} (${s.durationMinutes} min)`,
  }));

  return {
    services,
    options,
    isLoading,
    error,
    refresh: fetchServices,
    getById: (id: string) => services.find(s => s.id === id),
  };
}

export function useStaff() {
  const tenantId = useTenantId();
  const [staff, setStaff] = useState<Staff[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchStaff = useCallback(async () => {
    const useMockData = !tenantId || isDemoMode();

    setIsLoading(true);
    setError(null);

    if (useMockData) {
      await new Promise(resolve => setTimeout(resolve, 200));
      setStaff(mockStaff);
      setIsLoading(false);
      return;
    }

    try {
      const response = await staffApi.list(tenantId, { activeOnly: true, limit: 100 });
      setStaff(response.data || []);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Failed to fetch staff'));
    } finally {
      setIsLoading(false);
    }
  }, [tenantId]);

  useEffect(() => {
    fetchStaff();
  }, [fetchStaff]);

  const options: SelectOption[] = staff.map(s => ({
    value: s.id,
    label: `${s.name}${s.role ? ` (${s.role})` : ''}`,
  }));

  return {
    staff,
    options,
    isLoading,
    error,
    refresh: fetchStaff,
    getById: (id: string) => staff.find(s => s.id === id),
  };
}

export function useCustomersForDropdown() {
  const tenantId = useTenantId();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchCustomers = useCallback(async () => {
    const useMockData = !tenantId || isDemoMode();

    setIsLoading(true);
    setError(null);

    if (useMockData) {
      await new Promise(resolve => setTimeout(resolve, 200));
      setCustomers(mockCustomers);
      setIsLoading(false);
      return;
    }

    try {
      const response = await customersApi.list(tenantId, { limit: 100 });
      setCustomers(response.data || []);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Failed to fetch customers'));
    } finally {
      setIsLoading(false);
    }
  }, [tenantId]);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  const options: SelectOption[] = customers.map(c => ({
    value: c.id,
    label: c.name || c.email || c.phone || 'Unknown',
  }));

  return {
    customers,
    options,
    isLoading,
    error,
    refresh: fetchCustomers,
    getById: (id: string) => customers.find(c => c.id === id),
  };
}

export default useAppointmentOptions;
