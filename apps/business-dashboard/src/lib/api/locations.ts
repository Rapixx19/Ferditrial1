/**
 * Locations API endpoints
 */

import apiClient from './client';
import type {
  Location,
  PaginatedResponse,
  CreateLocationInput,
  UpdateLocationInput,
  PaginationParams,
} from '@/types';

export const locationsApi = {
  /**
   * List locations
   */
  list: (
    tenantId: string,
    filters?: PaginationParams & { activeOnly?: boolean },
  ): Promise<PaginatedResponse<Location>> =>
    apiClient.get(
      `/api/v1/tenants/${tenantId}/locations`,
      filters as Record<string, string | number | boolean>,
    ),

  /**
   * Get location by ID
   */
  get: (tenantId: string, locationId: string): Promise<Location> =>
    apiClient.get(`/api/v1/tenants/${tenantId}/locations/${locationId}`),

  /**
   * Create location
   */
  create: (tenantId: string, data: CreateLocationInput): Promise<Location> =>
    apiClient.post(`/api/v1/tenants/${tenantId}/locations`, data),

  /**
   * Update location
   */
  update: (tenantId: string, locationId: string, data: UpdateLocationInput): Promise<Location> =>
    apiClient.put(`/api/v1/tenants/${tenantId}/locations/${locationId}`, data),

  /**
   * Delete location
   */
  delete: (tenantId: string, locationId: string): Promise<void> =>
    apiClient.delete(`/api/v1/tenants/${tenantId}/locations/${locationId}`),
};

export default locationsApi;
