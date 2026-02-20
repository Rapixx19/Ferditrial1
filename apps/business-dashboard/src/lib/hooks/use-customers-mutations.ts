'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { customersApi } from '../api/customers';
import { useTenantId } from './use-auth';
import { shouldUseMockData, demoDelay, generateDemoId } from '../demo-mode';
import { queryKeys } from '../query-client';
import { toast } from './use-toast';
import { getCustomerErrorMessage } from '../error-utils';
import type { Customer, CreateCustomerInput, UpdateCustomerInput } from '@/types';
import type { CustomerWithDetails } from './use-customers-query';

// Helper to enrich customer
function enrichCustomer(customer: Customer): CustomerWithDetails {
  return {
    ...customer,
    displayName: customer.name || customer.email || customer.phone || 'Unknown',
    lastContactDate: customer.updatedAt ? new Date(customer.updatedAt) : null,
    daysSinceLastContact: customer.updatedAt
      ? Math.floor(
          Math.abs(new Date().getTime() - new Date(customer.updatedAt).getTime()) /
            (1000 * 60 * 60 * 24)
        )
      : null,
  };
}

/**
 * Hook for creating a new customer
 */
export function useCreateCustomer() {
  const tenantId = useTenantId();
  const queryClient = useQueryClient();
  const useMockData = shouldUseMockData(tenantId);

  return useMutation<CustomerWithDetails, Error, CreateCustomerInput>({
    mutationFn: async (data) => {
      if (useMockData) {
        await demoDelay(300);
        const newCustomer: Customer = {
          id: generateDemoId('cust'),
          tenantId: 'tenant-1',
          phone: data.phone || null,
          email: data.email || null,
          name: data.name || null,
          languagePreference: data.languagePreference || 'en',
          preferences: data.preferences || {},
          tags: data.tags || [],
          vip: data.vip || false,
          blacklisted: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        return enrichCustomer(newCustomer);
      }

      const created = await customersApi.create(tenantId!, data);
      return enrichCustomer(created);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.customers.all });
      toast.success('Customer created successfully');
    },
    onError: (error) => {
      toast.error('Error', getCustomerErrorMessage(error, 'create'));
    },
  });
}

/**
 * Hook for updating an existing customer
 */
export function useUpdateCustomer() {
  const tenantId = useTenantId();
  const queryClient = useQueryClient();
  const useMockData = shouldUseMockData(tenantId);

  return useMutation<
    CustomerWithDetails,
    Error,
    { customerId: string; data: UpdateCustomerInput }
  >({
    mutationFn: async ({ customerId, data }) => {
      if (useMockData) {
        await demoDelay(300);
        // Return a mock updated customer
        const mockCustomer: Customer = {
          id: customerId,
          tenantId: 'tenant-1',
          phone: data.phone || null,
          email: data.email || null,
          name: data.name || null,
          languagePreference: data.languagePreference || 'en',
          preferences: data.preferences || {},
          tags: data.tags || [],
          vip: data.vip || false,
          blacklisted: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        return enrichCustomer(mockCustomer);
      }

      const updated = await customersApi.update(tenantId!, customerId, data);
      return enrichCustomer(updated);
    },
    onSuccess: (_, { customerId }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.customers.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.customers.detail(customerId) });
      toast.success('Customer updated successfully');
    },
    onError: (error) => {
      toast.error('Error', getCustomerErrorMessage(error, 'update'));
    },
  });
}

/**
 * Hook for deleting a customer
 */
export function useDeleteCustomer() {
  const tenantId = useTenantId();
  const queryClient = useQueryClient();
  const useMockData = shouldUseMockData(tenantId);

  return useMutation<void, Error, string>({
    mutationFn: async (customerId) => {
      if (useMockData) {
        await demoDelay(300);
        return;
      }

      await customersApi.delete(tenantId!, customerId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.customers.all });
      toast.success('Customer deleted successfully');
    },
    onError: (error) => {
      toast.error('Error', getCustomerErrorMessage(error, 'delete'));
    },
  });
}

/**
 * Hook for adding a tag to a customer
 */
export function useAddCustomerTag() {
  const tenantId = useTenantId();
  const queryClient = useQueryClient();
  const useMockData = shouldUseMockData(tenantId);

  return useMutation<CustomerWithDetails, Error, { customerId: string; tag: string }>({
    mutationFn: async ({ customerId, tag }) => {
      if (useMockData) {
        await demoDelay(200);
        const mockCustomer: Customer = {
          id: customerId,
          tenantId: 'tenant-1',
          phone: null,
          email: null,
          name: 'Demo Customer',
          languagePreference: 'en',
          preferences: {},
          tags: [tag],
          vip: false,
          blacklisted: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        return enrichCustomer(mockCustomer);
      }

      const updated = await customersApi.addTag(tenantId!, customerId, tag);
      return enrichCustomer(updated);
    },
    onSuccess: (_, { customerId }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.customers.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.customers.detail(customerId) });
      toast.success('Tag added successfully');
    },
    onError: (_error) => {
      toast.error('Error', 'Failed to add tag');
    },
  });
}

/**
 * Hook for removing a tag from a customer
 */
export function useRemoveCustomerTag() {
  const tenantId = useTenantId();
  const queryClient = useQueryClient();
  const useMockData = shouldUseMockData(tenantId);

  return useMutation<CustomerWithDetails, Error, { customerId: string; tag: string }>({
    mutationFn: async ({ customerId, tag }) => {
      if (useMockData) {
        await demoDelay(200);
        const mockCustomer: Customer = {
          id: customerId,
          tenantId: 'tenant-1',
          phone: null,
          email: null,
          name: 'Demo Customer',
          languagePreference: 'en',
          preferences: {},
          tags: [],
          vip: false,
          blacklisted: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        return enrichCustomer(mockCustomer);
      }

      const updated = await customersApi.removeTag(tenantId!, customerId, tag);
      return enrichCustomer(updated);
    },
    onSuccess: (_, { customerId }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.customers.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.customers.detail(customerId) });
      toast.success('Tag removed successfully');
    },
    onError: (_error) => {
      toast.error('Error', 'Failed to remove tag');
    },
  });
}

/**
 * Hook for blacklisting a customer
 */
export function useBlacklistCustomer() {
  const tenantId = useTenantId();
  const queryClient = useQueryClient();
  const useMockData = shouldUseMockData(tenantId);

  return useMutation<void, Error, string>({
    mutationFn: async (customerId) => {
      if (useMockData) {
        await demoDelay(300);
        return;
      }

      await customersApi.blacklist(tenantId!, customerId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.customers.all });
      toast.success('Customer blacklisted');
    },
    onError: (_error) => {
      toast.error('Error', 'Failed to blacklist customer');
    },
  });
}

/**
 * Hook for toggling VIP status
 */
export function useToggleCustomerVip() {
  const tenantId = useTenantId();
  const queryClient = useQueryClient();
  const useMockData = shouldUseMockData(tenantId);

  return useMutation<CustomerWithDetails, Error, { customerId: string; currentVip: boolean }>({
    mutationFn: async ({ customerId, currentVip }) => {
      if (useMockData) {
        await demoDelay(200);
        const mockCustomer: Customer = {
          id: customerId,
          tenantId: 'tenant-1',
          phone: null,
          email: null,
          name: 'Demo Customer',
          languagePreference: 'en',
          preferences: {},
          tags: [],
          vip: !currentVip,
          blacklisted: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        return enrichCustomer(mockCustomer);
      }

      const updated = await customersApi.update(tenantId!, customerId, { vip: !currentVip });
      return enrichCustomer(updated);
    },
    onSuccess: (data, { currentVip }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.customers.all });
      toast.success(currentVip ? 'VIP status removed' : 'Customer marked as VIP');
    },
    onError: (_error) => {
      toast.error('Error', 'Failed to update VIP status');
    },
  });
}
