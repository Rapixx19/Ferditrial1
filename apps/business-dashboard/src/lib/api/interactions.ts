/**
 * Interactions API endpoints
 */

import apiClient from './client';
import type { Interaction, PaginatedResponse, PaginationParams } from '@/types';

export interface InteractionFilters extends PaginationParams {
  customerId?: string;
  type?: 'call' | 'whatsapp' | 'sms' | 'email';
  status?: 'active' | 'completed' | 'escalated' | 'abandoned';
  escalated?: boolean;
  startDate?: string;
  endDate?: string;
}

export const interactionsApi = {
  /**
   * List interactions
   */
  list: (tenantId: string, filters?: InteractionFilters): Promise<PaginatedResponse<Interaction>> =>
    apiClient.get(
      `/api/v1/tenants/${tenantId}/interactions`,
      filters as Record<string, string | number | boolean>,
    ),

  /**
   * Get interaction by ID
   */
  get: (tenantId: string, interactionId: string): Promise<Interaction> =>
    apiClient.get(`/api/v1/tenants/${tenantId}/interactions/${interactionId}`),

  /**
   * Get customer's interactions
   */
  getByCustomer: (
    tenantId: string,
    customerId: string,
    filters?: PaginationParams,
  ): Promise<PaginatedResponse<Interaction>> =>
    apiClient.get(`/api/v1/tenants/${tenantId}/interactions/customer/${customerId}`, filters),

  /**
   * Create interaction
   */
  create: (
    tenantId: string,
    data: {
      type: Interaction['type'];
      customerId?: string;
      notes?: string;
      metadata?: Record<string, unknown>;
    },
  ): Promise<Interaction> => apiClient.post(`/api/v1/tenants/${tenantId}/interactions`, data),

  /**
   * Update interaction
   */
  update: (
    tenantId: string,
    interactionId: string,
    data: Partial<Interaction>,
  ): Promise<Interaction> =>
    apiClient.put(`/api/v1/tenants/${tenantId}/interactions/${interactionId}`, data),
};

export default interactionsApi;
