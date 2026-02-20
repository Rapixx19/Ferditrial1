/**
 * Customer Segments API endpoints
 */

import apiClient from './client';
import type {
  CustomerSegment,
  Customer,
  PaginatedResponse,
  CreateSegmentInput,
  UpdateSegmentInput,
} from '@/types';

export const segmentsApi = {
  /**
   * List segments
   */
  list: (tenantId: string, activeOnly?: boolean): Promise<PaginatedResponse<CustomerSegment>> =>
    apiClient.get(`/api/v1/tenants/${tenantId}/segments`, { activeOnly }),

  /**
   * Get segment by ID
   */
  get: (tenantId: string, segmentId: string): Promise<CustomerSegment> =>
    apiClient.get(`/api/v1/tenants/${tenantId}/segments/${segmentId}`),

  /**
   * Create segment
   */
  create: (tenantId: string, data: CreateSegmentInput): Promise<CustomerSegment> =>
    apiClient.post(`/api/v1/tenants/${tenantId}/segments`, data),

  /**
   * Update segment
   */
  update: (
    tenantId: string,
    segmentId: string,
    data: UpdateSegmentInput,
  ): Promise<CustomerSegment> =>
    apiClient.put(`/api/v1/tenants/${tenantId}/segments/${segmentId}`, data),

  /**
   * Delete segment
   */
  delete: (tenantId: string, segmentId: string): Promise<void> =>
    apiClient.delete(`/api/v1/tenants/${tenantId}/segments/${segmentId}`),

  /**
   * Get segment members
   */
  getMembers: (
    tenantId: string,
    segmentId: string,
    filters?: { page?: number; limit?: number },
  ): Promise<PaginatedResponse<Customer>> =>
    apiClient.get(`/api/v1/tenants/${tenantId}/segments/${segmentId}/members`, filters),

  /**
   * Refresh segment membership (for dynamic segments)
   */
  refresh: (
    tenantId: string,
    segmentId: string,
  ): Promise<{
    refreshed: boolean;
    newCount: number;
    removedCount: number;
  }> => apiClient.post(`/api/v1/tenants/${tenantId}/segments/${segmentId}/refresh`),

  /**
   * Add customers to segment
   */
  addCustomers: (
    tenantId: string,
    segmentId: string,
    customerIds: string[],
  ): Promise<{
    added: number;
    skipped: number;
  }> =>
    apiClient.post(`/api/v1/tenants/${tenantId}/segments/${segmentId}/members`, { customerIds }),

  /**
   * Remove customers from segment
   */
  removeCustomers: (
    tenantId: string,
    segmentId: string,
    customerIds: string[],
  ): Promise<{
    removed: number;
  }> =>
    apiClient.post(`/api/v1/tenants/${tenantId}/segments/${segmentId}/members/remove`, {
      customerIds,
    }),
};

export default segmentsApi;
