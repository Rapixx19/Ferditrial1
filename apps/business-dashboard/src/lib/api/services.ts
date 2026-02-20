/**
 * Services API endpoints
 */

import apiClient from './client';
import type {
  Service,
  PaginatedResponse,
  CreateServiceInput,
  UpdateServiceInput,
  PaginationParams,
} from '@/types';

export const servicesApi = {
  /**
   * List services
   */
  list: (
    tenantId: string,
    filters?: PaginationParams & { activeOnly?: boolean },
  ): Promise<PaginatedResponse<Service>> =>
    apiClient.get(
      `/api/v1/tenants/${tenantId}/services`,
      filters as Record<string, string | number | boolean>,
    ),

  /**
   * Get service by ID
   */
  get: (tenantId: string, serviceId: string): Promise<Service> =>
    apiClient.get(`/api/v1/tenants/${tenantId}/services/${serviceId}`),

  /**
   * Create service
   */
  create: (tenantId: string, data: CreateServiceInput): Promise<Service> =>
    apiClient.post(`/api/v1/tenants/${tenantId}/services`, data),

  /**
   * Update service
   */
  update: (tenantId: string, serviceId: string, data: UpdateServiceInput): Promise<Service> =>
    apiClient.put(`/api/v1/tenants/${tenantId}/services/${serviceId}`, data),

  /**
   * Delete service
   */
  delete: (tenantId: string, serviceId: string): Promise<void> =>
    apiClient.delete(`/api/v1/tenants/${tenantId}/services/${serviceId}`),
};

export default servicesApi;
