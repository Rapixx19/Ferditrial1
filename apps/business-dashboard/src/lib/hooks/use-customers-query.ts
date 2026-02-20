'use client';

import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { customersApi } from '../api/customers';
import { useTenantId } from './use-auth';
import { shouldUseMockData, demoDelay } from '../demo-mode';
import { queryKeys } from '../query-client';
import {
  getMockCustomers,
  getMockCustomerContext,
  calculateCustomerStats,
  type MockCustomerWithDetails,
  type CustomerStats,
} from '../mock-data';
import type { Customer, CustomerContext, CustomerFilters } from '@/types';

// Extended customer type with computed fields
export interface CustomerWithDetails extends Customer {
  displayName: string;
  lastContactDate: Date | null;
  daysSinceLastContact: number | null;
  context?: CustomerContext;
}

// Filter state
export interface CustomersFilterState {
  search: string;
  tags: string[];
  vip: 'all' | 'vip' | 'regular';
  status: 'all' | 'active' | 'blacklisted';
  includeDeleted: boolean;
}

// Calculate days since last contact
function calculateDaysSinceLastContact(updatedAt: string): number {
  const updated = new Date(updatedAt);
  const now = new Date();
  const diffTime = Math.abs(now.getTime() - updated.getTime());
  return Math.floor(diffTime / (1000 * 60 * 60 * 24));
}

// Enrich customer with computed fields
function enrichCustomer(customer: Customer): CustomerWithDetails {
  return {
    ...customer,
    displayName: customer.name || customer.email || customer.phone || 'Unknown',
    lastContactDate: customer.updatedAt ? new Date(customer.updatedAt) : null,
    daysSinceLastContact: customer.updatedAt
      ? calculateDaysSinceLastContact(customer.updatedAt)
      : null,
  };
}

interface CustomersQueryResult {
  customers: CustomerWithDetails[];
  total: number;
}

/**
 * Hook for fetching customers list with React Query
 */
export function useCustomersQuery(
  filters: CustomersFilterState,
  page: number = 1,
  limit: number = 10
) {
  const tenantId = useTenantId();
  const useMockData = shouldUseMockData(tenantId);

  return useQuery<CustomersQueryResult, Error>({
    queryKey: queryKeys.customers.list({ ...filters, page, limit }),
    queryFn: async () => {
      if (useMockData) {
        await demoDelay(300);

        let customers = getMockCustomers();

        // Apply filters client-side for mock data
        if (filters.search) {
          const query = filters.search.toLowerCase();
          customers = customers.filter(
            (c) =>
              c.displayName.toLowerCase().includes(query) ||
              c.email?.toLowerCase().includes(query) ||
              c.phone?.includes(query)
          );
        }

        if (filters.tags.length > 0) {
          customers = customers.filter((c) =>
            filters.tags.some((tag) => c.tags.includes(tag))
          );
        }

        if (filters.vip === 'vip') {
          customers = customers.filter((c) => c.vip);
        } else if (filters.vip === 'regular') {
          customers = customers.filter((c) => !c.vip);
        }

        if (filters.status === 'blacklisted') {
          customers = customers.filter((c) => c.blacklisted);
        } else if (filters.status === 'active') {
          customers = customers.filter((c) => !c.blacklisted);
        }

        // Paginate
        const start = (page - 1) * limit;
        const paginatedCustomers = customers.slice(start, start + limit);

        return {
          customers: paginatedCustomers,
          total: customers.length,
        };
      }

      // Build API filters
      const apiFilters: CustomerFilters = {
        page,
        limit,
        ...(filters.search && { search: filters.search }),
        ...(filters.tags.length > 0 && { tags: filters.tags }),
        ...(filters.vip === 'vip' && { vip: true }),
        ...(filters.vip === 'regular' && { vip: false }),
        ...(filters.status === 'blacklisted' && { blacklisted: true }),
        ...(filters.status === 'active' && { blacklisted: false }),
        ...(filters.includeDeleted && { includeDeleted: true }),
      };

      const response = await customersApi.list(tenantId!, apiFilters);
      const enrichedCustomers = (response.data || []).map(enrichCustomer);

      return {
        customers: enrichedCustomers,
        total: response.total || enrichedCustomers.length,
      };
    },
    staleTime: 2 * 60 * 1000, // 2 minutes
  });
}

/**
 * Hook for fetching all customers (for stats calculation)
 */
export function useAllCustomersQuery() {
  const tenantId = useTenantId();
  const useMockData = shouldUseMockData(tenantId);

  const query = useQuery<CustomerWithDetails[], Error>({
    queryKey: queryKeys.customers.all,
    queryFn: async () => {
      if (useMockData) {
        await demoDelay(200);
        return getMockCustomers();
      }

      const response = await customersApi.list(tenantId!, { limit: 1000 });
      return (response.data || []).map(enrichCustomer);
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Compute stats from all customers
  const stats = useMemo<CustomerStats>(() => {
    if (!query.data) {
      return {
        total: 0,
        vip: 0,
        newThisMonth: 0,
        blacklisted: 0,
        activeConversations: 0,
        tagCounts: {},
      };
    }
    return calculateCustomerStats(query.data as MockCustomerWithDetails[]);
  }, [query.data]);

  // Get all unique tags
  const allTags = useMemo(() => {
    if (!query.data) return [];
    const tags = new Set<string>();
    query.data.forEach((c) => {
      c.tags.forEach((tag) => tags.add(tag));
    });
    return Array.from(tags).sort();
  }, [query.data]);

  return {
    ...query,
    stats,
    allTags,
  };
}

/**
 * Hook for fetching a single customer with details
 */
export function useCustomerDetailQuery(customerId: string | null) {
  const tenantId = useTenantId();
  const useMockData = shouldUseMockData(tenantId);

  return useQuery<{ customer: CustomerWithDetails; context: CustomerContext | null }, Error>({
    queryKey: queryKeys.customers.detail(customerId || ''),
    queryFn: async () => {
      if (!customerId) {
        throw new Error('Customer ID is required');
      }

      if (useMockData) {
        await demoDelay(200);

        const mockCustomers = getMockCustomers();
        const foundCustomer = mockCustomers.find((c) => c.id === customerId);

        if (!foundCustomer) {
          throw new Error('Customer not found');
        }

        const context = getMockCustomerContext(customerId);
        return { customer: foundCustomer, context };
      }

      const [customerData, contextData] = await Promise.all([
        customersApi.get(tenantId!, customerId),
        customersApi.context.get(tenantId!, customerId).catch(() => null),
      ]);

      return {
        customer: enrichCustomer(customerData),
        context: contextData,
      };
    },
    enabled: !!customerId,
    staleTime: 2 * 60 * 1000, // 2 minutes
  });
}

export { type CustomerStats };
