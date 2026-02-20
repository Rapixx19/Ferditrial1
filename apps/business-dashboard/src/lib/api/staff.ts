/**
 * Staff API endpoints
 */

import apiClient from './client';
import type {
  Staff,
  PaginatedResponse,
  CreateStaffInput,
  UpdateStaffInput,
  PaginationParams,
} from '@/types';

export const staffApi = {
  /**
   * List staff members
   */
  list: (
    tenantId: string,
    filters?: PaginationParams & { activeOnly?: boolean; locationId?: string },
  ): Promise<PaginatedResponse<Staff>> =>
    apiClient.get(
      `/api/v1/tenants/${tenantId}/staff`,
      filters as Record<string, string | number | boolean>,
    ),

  /**
   * Get staff by ID
   */
  get: (tenantId: string, staffId: string): Promise<Staff> =>
    apiClient.get(`/api/v1/tenants/${tenantId}/staff/${staffId}`),

  /**
   * Create staff member
   */
  create: (tenantId: string, data: CreateStaffInput): Promise<Staff> =>
    apiClient.post(`/api/v1/tenants/${tenantId}/staff`, data),

  /**
   * Update staff member
   */
  update: (tenantId: string, staffId: string, data: UpdateStaffInput): Promise<Staff> =>
    apiClient.put(`/api/v1/tenants/${tenantId}/staff/${staffId}`, data),

  /**
   * Delete staff member
   */
  delete: (tenantId: string, staffId: string): Promise<void> =>
    apiClient.delete(`/api/v1/tenants/${tenantId}/staff/${staffId}`),
};

export default staffApi;
