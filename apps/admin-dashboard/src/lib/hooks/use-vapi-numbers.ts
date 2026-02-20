'use client';

import { useState, useEffect, useCallback } from 'react';
import { apiClient, isDemoMode } from '../api/client';

export type PhoneNumberStatus = 'available' | 'assigned' | 'cooling_off';
export type PhoneProvider = 'vapi' | 'twilio' | 'vonage';

export interface PhoneNumber {
  id: string;
  phoneNumber: string;
  provider: PhoneProvider;
  status: PhoneNumberStatus;
  tenantId: string | null;
  tenantName?: string;
  assignedAt: string | null;
  coolingOffUntil: string | null;
  vapiPhoneNumberId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PhoneNumberStats {
  total: number;
  available: number;
  assigned: number;
  coolingOff: number;
}

export interface PhoneNumberFilters {
  status?: PhoneNumberStatus;
  provider?: PhoneProvider;
  search?: string;
}

// API response structure (matches actual backend)
interface PhoneNumbersResponse {
  data: PhoneNumber[];
  total: number;
  page: number;
  limit: number;
}

// Demo data
const demoPhoneNumbers: PhoneNumber[] = [
  {
    id: '1',
    phoneNumber: '+1 (555) 123-4567',
    provider: 'vapi',
    status: 'assigned',
    tenantId: 'tenant-1',
    tenantName: 'Wellness Spa Center',
    assignedAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
    coolingOffUntil: null,
    vapiPhoneNumberId: 'vapi-123',
    createdAt: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: '2',
    phoneNumber: '+1 (555) 234-5678',
    provider: 'twilio',
    status: 'available',
    tenantId: null,
    tenantName: undefined,
    assignedAt: null,
    coolingOffUntil: null,
    vapiPhoneNumberId: null,
    createdAt: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: '3',
    phoneNumber: '+1 (555) 345-6789',
    provider: 'vapi',
    status: 'cooling_off',
    tenantId: null,
    tenantName: undefined,
    assignedAt: null,
    coolingOffUntil: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    vapiPhoneNumberId: 'vapi-456',
    createdAt: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: '4',
    phoneNumber: '+1 (555) 456-7890',
    provider: 'vonage',
    status: 'assigned',
    tenantId: 'tenant-2',
    tenantName: 'Downtown Dental',
    assignedAt: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString(),
    coolingOffUntil: null,
    vapiPhoneNumberId: null,
    createdAt: new Date(Date.now() - 120 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: '5',
    phoneNumber: '+1 (555) 567-8901',
    provider: 'vapi',
    status: 'available',
    tenantId: null,
    tenantName: undefined,
    assignedAt: null,
    coolingOffUntil: null,
    vapiPhoneNumberId: 'vapi-789',
    createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: '6',
    phoneNumber: '+1 (555) 678-9012',
    provider: 'twilio',
    status: 'assigned',
    tenantId: 'tenant-3',
    tenantName: 'Elite Fitness Studio',
    assignedAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
    coolingOffUntil: null,
    vapiPhoneNumberId: null,
    createdAt: new Date(Date.now() - 75 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

const demoStats: PhoneNumberStats = {
  total: 6,
  available: 2,
  assigned: 3,
  coolingOff: 1,
};

export function useVapiNumbers(filters: PhoneNumberFilters = {}) {
  const [phoneNumbers, setPhoneNumbers] = useState<PhoneNumber[]>([]);
  const [stats, setStats] = useState<PhoneNumberStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const fetchPhoneNumbers = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    if (isDemoMode) {
      await new Promise((resolve) => setTimeout(resolve, 500));

      let filtered = [...demoPhoneNumbers];

      if (filters.status) {
        filtered = filtered.filter((p) => p.status === filters.status);
      }
      if (filters.provider) {
        filtered = filtered.filter((p) => p.provider === filters.provider);
      }
      if (filters.search) {
        const search = filters.search.toLowerCase();
        filtered = filtered.filter(
          (p) =>
            p.phoneNumber.toLowerCase().includes(search) ||
            p.tenantName?.toLowerCase().includes(search),
        );
      }

      setPhoneNumbers(filtered);
      setStats(demoStats);
      setTotalPages(1);
      setIsLoading(false);
      return;
    }

    try {
      const params: Record<string, string | number> = { page, limit: 20 };
      if (filters.status) params.status = filters.status;
      if (filters.provider) params.type = filters.provider; // API uses 'type' not 'provider'
      if (filters.search) params.search = filters.search;

      const response = await apiClient.get<PhoneNumbersResponse>(
        '/api/v1/admin/phone-numbers',
        params,
      );

      const numbers = response.data || [];
      setPhoneNumbers(numbers);

      // Calculate stats from the data
      const calculatedStats: PhoneNumberStats = {
        total: response.total || numbers.length,
        available: numbers.filter((p) => p.status === 'available').length,
        assigned: numbers.filter((p) => p.status === 'assigned').length,
        coolingOff: numbers.filter((p) => p.status === 'cooling_off').length,
      };
      setStats(calculatedStats);

      // Calculate total pages from total and limit
      const limit = response.limit || 20;
      const total = response.total || numbers.length;
      setTotalPages(Math.ceil(total / limit) || 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load phone numbers');
    } finally {
      setIsLoading(false);
    }
  }, [filters.status, filters.provider, filters.search, page]);

  useEffect(() => {
    fetchPhoneNumbers();
  }, [fetchPhoneNumbers]);

  const assignNumber = async (phoneNumberId: string, tenantId: string): Promise<boolean> => {
    if (isDemoMode) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      setPhoneNumbers((prev) =>
        prev.map((p) =>
          p.id === phoneNumberId
            ? { ...p, status: 'assigned' as const, tenantId, assignedAt: new Date().toISOString() }
            : p,
        ),
      );
      return true;
    }

    try {
      await apiClient.post(`/api/v1/admin/phone-numbers/${phoneNumberId}/assign`, { tenantId });
      await fetchPhoneNumbers();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to assign phone number');
      return false;
    }
  };

  const releaseNumber = async (phoneNumberId: string): Promise<boolean> => {
    if (isDemoMode) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      setPhoneNumbers((prev) =>
        prev.map((p) =>
          p.id === phoneNumberId
            ? {
                ...p,
                status: 'cooling_off' as const,
                tenantId: null,
                tenantName: undefined,
                coolingOffUntil: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
              }
            : p,
        ),
      );
      return true;
    }

    try {
      await apiClient.post(`/api/v1/admin/phone-numbers/${phoneNumberId}/release`);
      await fetchPhoneNumbers();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to release phone number');
      return false;
    }
  };

  return {
    phoneNumbers,
    stats,
    isLoading,
    error,
    page,
    totalPages,
    setPage,
    refetch: fetchPhoneNumbers,
    assignNumber,
    releaseNumber,
  };
}
