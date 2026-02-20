/**
 * Calls API endpoints
 */

import apiClient from './client';
import type { Call, CallFilters, CallStats, PaginatedResponse } from '@/types';

export const callsApi = {
  /**
   * List calls
   */
  list: (tenantId: string, filters?: CallFilters): Promise<PaginatedResponse<Call>> =>
    apiClient.get(
      `/api/v1/tenants/${tenantId}/calls`,
      filters as Record<string, string | number | boolean>,
    ),

  /**
   * Get call by ID
   */
  get: (tenantId: string, callId: string): Promise<Call> =>
    apiClient.get(`/api/v1/tenants/${tenantId}/calls/${callId}`),

  /**
   * Get call statistics
   */
  getStats: (tenantId: string, startDate?: string, endDate?: string): Promise<CallStats> =>
    apiClient.get(`/api/v1/tenants/${tenantId}/calls/stats`, { startDate, endDate }),

  /**
   * Get customer's calls
   */
  getByCustomer: (
    tenantId: string,
    customerId: string,
    filters?: CallFilters,
  ): Promise<PaginatedResponse<Call>> =>
    apiClient.get(
      `/api/v1/tenants/${tenantId}/calls/customer/${customerId}`,
      filters as Record<string, string | number | boolean>,
    ),

  /**
   * Get call transcript
   */
  getTranscript: (
    tenantId: string,
    callId: string,
  ): Promise<
    Array<{
      role: 'assistant' | 'user';
      text: string;
      timestamp?: string;
    }>
  > => apiClient.get(`/api/v1/tenants/${tenantId}/calls/${callId}/transcript`),
};

export default callsApi;
