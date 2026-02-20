'use client';

import { useState, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  useCustomersQuery,
  useAllCustomersQuery,
  useCustomerDetailQuery,
  type CustomerWithDetails,
  type CustomersFilterState,
  type CustomerStats,
} from './use-customers-query';
import {
  useCreateCustomer,
  useUpdateCustomer,
  useDeleteCustomer,
  useAddCustomerTag,
  useRemoveCustomerTag,
  useBlacklistCustomer,
  useToggleCustomerVip,
} from './use-customers-mutations';
import { queryKeys } from '../query-client';
import type { CreateCustomerInput, UpdateCustomerInput } from '@/types';

// Re-export types for backwards compatibility
export type { CustomerWithDetails, CustomersFilterState, CustomerStats };

interface UseCustomersOptions {
  initialPage?: number;
  initialLimit?: number;
}

/**
 * Unified customers hook that composes query and mutation hooks
 * Uses React Query for caching and automatic refetching
 *
 * @example
 * const {
 *   customers,
 *   stats,
 *   isLoading,
 *   createCustomer,
 *   updateCustomer,
 *   deleteCustomer,
 * } = useCustomers();
 */
export function useCustomers(options: UseCustomersOptions = {}) {
  const { initialPage = 1, initialLimit = 10 } = options;
  const queryClient = useQueryClient();

  // Pagination state
  const [page, setPage] = useState(initialPage);
  const [limit, setLimit] = useState(initialLimit);

  // Filter state
  const [filters, setFilters] = useState<CustomersFilterState>({
    search: '',
    tags: [],
    vip: 'all',
    status: 'all',
    includeDeleted: false,
  });

  // Queries
  const customersQuery = useCustomersQuery(filters, page, limit);
  const allCustomersQuery = useAllCustomersQuery();

  // Mutations
  const createMutation = useCreateCustomer();
  const updateMutation = useUpdateCustomer();
  const deleteMutation = useDeleteCustomer();
  const addTagMutation = useAddCustomerTag();
  const removeTagMutation = useRemoveCustomerTag();
  const blacklistMutation = useBlacklistCustomer();
  const toggleVipMutation = useToggleCustomerVip();

  // Update filters
  const updateFilters = useCallback((newFilters: Partial<CustomersFilterState>) => {
    setFilters((prev) => ({ ...prev, ...newFilters }));
    setPage(1); // Reset to first page when filters change
  }, []);

  // Reset filters
  const resetFilters = useCallback(() => {
    setFilters({
      search: '',
      tags: [],
      vip: 'all',
      status: 'all',
      includeDeleted: false,
    });
    setPage(1);
  }, []);

  // Refresh
  const refresh = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: queryKeys.customers.all });
  }, [queryClient]);

  // Wrapper functions for mutations with backwards-compatible signatures
  const createCustomer = useCallback(
    async (data: CreateCustomerInput): Promise<CustomerWithDetails | null> => {
      try {
        return await createMutation.mutateAsync(data);
      } catch {
        return null;
      }
    },
    [createMutation]
  );

  const updateCustomer = useCallback(
    async (customerId: string, data: UpdateCustomerInput): Promise<CustomerWithDetails | null> => {
      try {
        return await updateMutation.mutateAsync({ customerId, data });
      } catch {
        return null;
      }
    },
    [updateMutation]
  );

  const deleteCustomer = useCallback(
    async (customerId: string): Promise<void> => {
      await deleteMutation.mutateAsync(customerId);
    },
    [deleteMutation]
  );

  const addTag = useCallback(
    async (customerId: string, tag: string): Promise<CustomerWithDetails | null> => {
      try {
        return await addTagMutation.mutateAsync({ customerId, tag });
      } catch {
        return null;
      }
    },
    [addTagMutation]
  );

  const removeTag = useCallback(
    async (customerId: string, tag: string): Promise<CustomerWithDetails | null> => {
      try {
        return await removeTagMutation.mutateAsync({ customerId, tag });
      } catch {
        return null;
      }
    },
    [removeTagMutation]
  );

  const toggleVip = useCallback(
    async (customerId: string): Promise<CustomerWithDetails | null> => {
      const customer = customersQuery.data?.customers.find((c) => c.id === customerId);
      if (!customer) return null;

      try {
        return await toggleVipMutation.mutateAsync({
          customerId,
          currentVip: customer.vip,
        });
      } catch {
        return null;
      }
    },
    [toggleVipMutation, customersQuery.data?.customers]
  );

  const blacklistCustomer = useCallback(
    async (customerId: string): Promise<void> => {
      await blacklistMutation.mutateAsync(customerId);
    },
    [blacklistMutation]
  );

  const totalPages = Math.ceil((customersQuery.data?.total || 0) / limit);

  return {
    // Data
    customers: customersQuery.data?.customers || [],
    stats: allCustomersQuery.stats,
    allTags: allCustomersQuery.allTags,

    // Pagination
    page,
    limit,
    total: customersQuery.data?.total || 0,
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

    // State
    isLoading: customersQuery.isLoading,
    isLoadingStats: allCustomersQuery.isLoading,
    error: customersQuery.error,

    // CRUD Actions
    createCustomer,
    updateCustomer,
    deleteCustomer,

    // Tag Actions
    addTag,
    removeTag,

    // Other Actions
    toggleVip,
    blacklistCustomer,
    refresh,
  };
}

/**
 * Hook for fetching a single customer with full details
 */
export function useCustomerDetail(customerId: string | null) {
  const detailQuery = useCustomerDetailQuery(customerId);
  const updateMutation = useUpdateCustomer();
  const addTagMutation = useAddCustomerTag();
  const removeTagMutation = useRemoveCustomerTag();

  const updateCustomer = useCallback(
    async (data: UpdateCustomerInput): Promise<CustomerWithDetails | null> => {
      if (!customerId) return null;
      try {
        return await updateMutation.mutateAsync({ customerId, data });
      } catch {
        return null;
      }
    },
    [updateMutation, customerId]
  );

  const addTag = useCallback(
    async (tag: string): Promise<CustomerWithDetails | null> => {
      if (!customerId) return null;
      try {
        return await addTagMutation.mutateAsync({ customerId, tag });
      } catch {
        return null;
      }
    },
    [addTagMutation, customerId]
  );

  const removeTag = useCallback(
    async (tag: string): Promise<CustomerWithDetails | null> => {
      if (!customerId) return null;
      try {
        return await removeTagMutation.mutateAsync({ customerId, tag });
      } catch {
        return null;
      }
    },
    [removeTagMutation, customerId]
  );

  return {
    customer: detailQuery.data?.customer || null,
    context: detailQuery.data?.context || null,
    isLoading: detailQuery.isLoading,
    error: detailQuery.error,
    refresh: detailQuery.refetch,
    updateCustomer,
    addTag,
    removeTag,
  };
}

// Re-export individual hooks for granular usage
export {
  useCustomersQuery,
  useAllCustomersQuery,
  useCustomerDetailQuery,
} from './use-customers-query';

export {
  useCreateCustomer,
  useUpdateCustomer,
  useDeleteCustomer,
  useAddCustomerTag,
  useRemoveCustomerTag,
  useBlacklistCustomer,
  useToggleCustomerVip,
} from './use-customers-mutations';

export default useCustomers;
