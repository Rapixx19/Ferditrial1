/**
 * Leads & Pipelines API endpoints
 */

import apiClient from './client';
import type {
  Lead,
  LeadFilters,
  LeadStats,
  Pipeline,
  PipelineStage,
  PaginatedResponse,
  CreateLeadInput,
  UpdateLeadInput,
  CreatePipelineInput,
  UpdatePipelineInput,
  CreateStageInput,
  UpdateStageInput,
  BulkOperationResult,
} from '@/types';

export const leadsApi = {
  /**
   * List leads with filters
   */
  list: (tenantId: string, filters?: LeadFilters): Promise<PaginatedResponse<Lead>> =>
    apiClient.get(
      `/api/v1/tenants/${tenantId}/leads`,
      filters as Record<string, string | number | boolean>,
    ),

  /**
   * Get lead by ID
   */
  get: (tenantId: string, leadId: string): Promise<Lead> =>
    apiClient.get(`/api/v1/tenants/${tenantId}/leads/${leadId}`),

  /**
   * Get lead statistics
   */
  getStats: (tenantId: string, pipelineId?: string): Promise<LeadStats> =>
    apiClient.get(`/api/v1/tenants/${tenantId}/leads/stats`, { pipelineId }),

  /**
   * Create a new lead
   */
  create: (tenantId: string, data: CreateLeadInput): Promise<Lead> =>
    apiClient.post(`/api/v1/tenants/${tenantId}/leads`, data),

  /**
   * Update lead
   */
  update: (tenantId: string, leadId: string, data: UpdateLeadInput): Promise<Lead> =>
    apiClient.put(`/api/v1/tenants/${tenantId}/leads/${leadId}`, data),

  /**
   * Delete lead
   */
  delete: (tenantId: string, leadId: string): Promise<void> =>
    apiClient.delete(`/api/v1/tenants/${tenantId}/leads/${leadId}`),

  /**
   * Move lead to stage
   */
  moveToStage: (tenantId: string, leadId: string, stageId: string, notes?: string): Promise<Lead> =>
    apiClient.post(`/api/v1/tenants/${tenantId}/leads/${leadId}/move`, { stageId, notes }),

  /**
   * Assign lead to staff
   */
  assign: (tenantId: string, leadId: string, staffId: string, notes?: string): Promise<Lead> =>
    apiClient.post(`/api/v1/tenants/${tenantId}/leads/${leadId}/assign`, { staffId, notes }),

  /**
   * Convert lead to customer
   */
  convert: (
    tenantId: string,
    leadId: string,
    options?: { customerId?: string; createNewCustomer?: boolean; notes?: string },
  ): Promise<{
    lead: Lead;
    customerId?: string;
  }> => apiClient.post(`/api/v1/tenants/${tenantId}/leads/${leadId}/convert`, options),

  /**
   * Update lead score
   */
  updateScore: (tenantId: string, leadId: string, score: number): Promise<Lead> =>
    apiClient.patch(`/api/v1/tenants/${tenantId}/leads/${leadId}/score`, { score }),

  // Bulk operations
  bulk: {
    /**
     * Bulk update leads
     */
    update: (
      tenantId: string,
      ids: string[],
      updates: Partial<UpdateLeadInput>,
    ): Promise<BulkOperationResult> =>
      apiClient.put(`/api/v1/tenants/${tenantId}/leads/bulk/update`, { ids, updates }),

    /**
     * Bulk delete leads
     */
    delete: (tenantId: string, ids: string[]): Promise<BulkOperationResult> =>
      apiClient.post(`/api/v1/tenants/${tenantId}/leads/bulk/delete`, { ids }),
  },
};

export const pipelinesApi = {
  /**
   * List pipelines
   */
  list: (tenantId: string, includeInactive?: boolean): Promise<PaginatedResponse<Pipeline>> =>
    apiClient.get(`/api/v1/tenants/${tenantId}/pipelines`, { includeInactive }),

  /**
   * Get pipeline by ID
   */
  get: (tenantId: string, pipelineId: string): Promise<Pipeline> =>
    apiClient.get(`/api/v1/tenants/${tenantId}/pipelines/${pipelineId}`),

  /**
   * Get default pipeline
   */
  getDefault: (tenantId: string): Promise<Pipeline | null> =>
    apiClient.get(`/api/v1/tenants/${tenantId}/pipelines/default`),

  /**
   * Get pipeline with stats
   */
  getWithStats: (
    tenantId: string,
    pipelineId: string,
  ): Promise<{
    pipeline: Pipeline;
    stats: {
      byStage: Record<string, { count: number; value: number }>;
    };
  }> => apiClient.get(`/api/v1/tenants/${tenantId}/pipelines/${pipelineId}/stats`),

  /**
   * Create pipeline
   */
  create: (tenantId: string, data: CreatePipelineInput): Promise<Pipeline> =>
    apiClient.post(`/api/v1/tenants/${tenantId}/pipelines`, data),

  /**
   * Update pipeline
   */
  update: (tenantId: string, pipelineId: string, data: UpdatePipelineInput): Promise<Pipeline> =>
    apiClient.put(`/api/v1/tenants/${tenantId}/pipelines/${pipelineId}`, data),

  /**
   * Set as default pipeline
   */
  setDefault: (tenantId: string, pipelineId: string): Promise<Pipeline> =>
    apiClient.post(`/api/v1/tenants/${tenantId}/pipelines/${pipelineId}/set-default`),

  /**
   * Delete pipeline
   */
  delete: (tenantId: string, pipelineId: string): Promise<void> =>
    apiClient.delete(`/api/v1/tenants/${tenantId}/pipelines/${pipelineId}`),

  // Stages
  stages: {
    /**
     * Create stage
     */
    create: (
      tenantId: string,
      pipelineId: string,
      data: CreateStageInput,
    ): Promise<PipelineStage> =>
      apiClient.post(`/api/v1/tenants/${tenantId}/pipelines/${pipelineId}/stages`, data),

    /**
     * Update stage
     */
    update: (
      tenantId: string,
      pipelineId: string,
      stageId: string,
      data: UpdateStageInput,
    ): Promise<PipelineStage> =>
      apiClient.put(`/api/v1/tenants/${tenantId}/pipelines/${pipelineId}/stages/${stageId}`, data),

    /**
     * Delete stage
     */
    delete: (tenantId: string, pipelineId: string, stageId: string): Promise<void> =>
      apiClient.delete(`/api/v1/tenants/${tenantId}/pipelines/${pipelineId}/stages/${stageId}`),

    /**
     * Reorder stages
     */
    reorder: (
      tenantId: string,
      pipelineId: string,
      stages: Array<{ id: string; position: number }>,
    ): Promise<PipelineStage[]> =>
      apiClient.post(`/api/v1/tenants/${tenantId}/pipelines/${pipelineId}/stages/reorder`, {
        stages,
      }),

    /**
     * Get leads in stage
     */
    getLeads: (
      tenantId: string,
      pipelineId: string,
      stageId: string,
      filters?: { page?: number; limit?: number },
    ): Promise<{
      stage: PipelineStage;
      leads: Lead[];
      total: number;
    }> =>
      apiClient.get(
        `/api/v1/tenants/${tenantId}/pipelines/${pipelineId}/stages/${stageId}/leads`,
        filters,
      ),
  },
};

export default { leads: leadsApi, pipelines: pipelinesApi };
