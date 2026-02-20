/**
 * Customer API endpoints
 */

import apiClient from './client';
import type {
  Customer,
  CustomerContext,
  CustomerFilters,
  PaginatedResponse,
  CreateCustomerInput,
  UpdateCustomerInput,
  BulkOperationResult,
  CustomerNote,
} from '@/types';

export const customersApi = {
  /**
   * List customers with filters
   */
  list: (tenantId: string, filters?: CustomerFilters): Promise<PaginatedResponse<Customer>> =>
    apiClient.get(
      `/api/v1/tenants/${tenantId}/customers`,
      filters as Record<string, string | number | boolean>,
    ),

  /**
   * Get customer by ID
   */
  get: (tenantId: string, customerId: string): Promise<Customer> =>
    apiClient.get(`/api/v1/tenants/${tenantId}/customers/${customerId}`),

  /**
   * Create a new customer
   */
  create: (tenantId: string, data: CreateCustomerInput): Promise<Customer> =>
    apiClient.post(`/api/v1/tenants/${tenantId}/customers`, data),

  /**
   * Update customer
   */
  update: (tenantId: string, customerId: string, data: UpdateCustomerInput): Promise<Customer> =>
    apiClient.put(`/api/v1/tenants/${tenantId}/customers/${customerId}`, data),

  /**
   * Delete customer (soft delete)
   */
  delete: (tenantId: string, customerId: string): Promise<void> =>
    apiClient.delete(`/api/v1/tenants/${tenantId}/customers/${customerId}`),

  /**
   * Restore deleted customer
   */
  restore: (tenantId: string, customerId: string): Promise<Customer> =>
    apiClient.post(`/api/v1/tenants/${tenantId}/customers/${customerId}/restore`),

  /**
   * Add tag to customer
   */
  addTag: (tenantId: string, customerId: string, tag: string): Promise<Customer> =>
    apiClient.post(
      `/api/v1/tenants/${tenantId}/customers/${customerId}/tags/${encodeURIComponent(tag)}`,
    ),

  /**
   * Remove tag from customer
   */
  removeTag: (tenantId: string, customerId: string, tag: string): Promise<Customer> =>
    apiClient.delete(
      `/api/v1/tenants/${tenantId}/customers/${customerId}/tags/${encodeURIComponent(tag)}`,
    ),

  /**
   * Blacklist customer
   */
  blacklist: (tenantId: string, customerId: string): Promise<void> =>
    apiClient.post(`/api/v1/tenants/${tenantId}/customers/${customerId}/blacklist`),

  // Bulk operations
  bulk: {
    /**
     * Bulk create customers
     */
    create: (tenantId: string, customers: CreateCustomerInput[]): Promise<BulkOperationResult> =>
      apiClient.post(`/api/v1/tenants/${tenantId}/customers/bulk/create`, { customers }),

    /**
     * Bulk update customers
     */
    update: (
      tenantId: string,
      customers: Array<{ id: string } & UpdateCustomerInput>,
    ): Promise<BulkOperationResult> =>
      apiClient.put(`/api/v1/tenants/${tenantId}/customers/bulk/update`, { customers }),

    /**
     * Bulk delete customers
     */
    delete: (tenantId: string, ids: string[]): Promise<BulkOperationResult> =>
      apiClient.post(`/api/v1/tenants/${tenantId}/customers/bulk/delete`, { ids }),
  },

  // Customer context
  context: {
    /**
     * Get customer context
     */
    get: (tenantId: string, customerId: string): Promise<CustomerContext> =>
      apiClient.get(`/api/v1/tenants/${tenantId}/customer-contexts/${customerId}`),

    /**
     * Update customer context
     */
    update: (
      tenantId: string,
      customerId: string,
      data: Partial<CustomerContext>,
    ): Promise<CustomerContext> =>
      apiClient.patch(`/api/v1/tenants/${tenantId}/customer-contexts/${customerId}`, data),
  },

  // Customer notes (stored as interactions with type 'note')
  notes: {
    /**
     * Get customer notes
     */
    list: (
      tenantId: string,
      customerId: string,
    ): Promise<{ data: CustomerNote[]; total: number }> =>
      apiClient.get(`/api/v1/tenants/${tenantId}/interactions/customer/${customerId}`, {
        type: 'note',
        limit: 100,
      }),

    /**
     * Add a note to customer
     */
    create: (tenantId: string, customerId: string, content: string): Promise<CustomerNote> =>
      apiClient.post(`/api/v1/tenants/${tenantId}/interactions`, {
        customerId,
        type: 'note',
        summary: content,
        status: 'completed',
      }),

    /**
     * Update a note
     */
    update: (tenantId: string, noteId: string, content: string): Promise<CustomerNote> =>
      apiClient.put(`/api/v1/tenants/${tenantId}/interactions/${noteId}`, {
        summary: content,
      }),

    /**
     * Delete a note
     */
    delete: (tenantId: string, noteId: string): Promise<void> =>
      apiClient.delete(`/api/v1/tenants/${tenantId}/interactions/${noteId}`),
  },
};

export default customersApi;
