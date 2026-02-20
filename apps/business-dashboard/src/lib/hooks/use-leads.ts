'use client';

import { useState, useCallback, useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  useLeadsQuery,
  usePipelineQuery,
  useLeadStaffQuery,
  useLeadsStatsQuery,
  useLeadDetailQuery,
  type LeadsFilterState,
  type LeadWithDetails,
  type StageWithStyle,
  type LeadsStatsData,
} from './use-leads-query';
import {
  useCreateLead,
  useUpdateLead,
  useDeleteLead,
  useMoveLeadToStage,
  useAssignLead,
} from './use-leads-mutations';
import { queryKeys } from '../query-client';
import type { CreateLeadInput, UpdateLeadInput, Lead } from '@/types';

// Re-export types for backwards compatibility
export type { LeadWithDetails, StageWithStyle, LeadsStatsData, LeadsFilterState };

interface UseLeadsOptions {
  initialPage?: number;
  initialLimit?: number;
  pipelineId?: string;
}

/**
 * Unified leads hook that composes query and mutation hooks
 * Uses React Query for caching and automatic refetching
 *
 * @example
 * const {
 *   leads,
 *   stats,
 *   pipeline,
 *   stages,
 *   leadsByStage,
 *   isLoading,
 *   createLead,
 *   updateLead,
 *   moveLeadToStage,
 * } = useLeads();
 */
export function useLeads(options: UseLeadsOptions = {}) {
  const { initialPage = 1, initialLimit = 50, pipelineId } = options;
  const queryClient = useQueryClient();

  // Pagination state
  const [page, setPage] = useState(initialPage);
  const [limit, setLimit] = useState(initialLimit);

  // Filter state
  const [filters, setFilters] = useState<LeadsFilterState>({
    search: '',
    status: 'all',
    stageId: 'all',
    source: 'all',
    assignedStaffId: 'all',
  });

  // Queries
  const pipelineQuery = usePipelineQuery(pipelineId);
  const staffQuery = useLeadStaffQuery();
  const leadsQuery = useLeadsQuery(filters, pipelineQuery.data?.pipeline.id, page, limit);
  const statsQuery = useLeadsStatsQuery(pipelineQuery.data?.pipeline.id);

  // Mutations
  const createMutation = useCreateLead();
  const updateMutation = useUpdateLead();
  const deleteMutation = useDeleteLead();
  const moveMutation = useMoveLeadToStage();
  const assignMutation = useAssignLead();

  // Get leads grouped by stage (for Kanban view)
  const leadsByStage = useMemo(() => {
    const grouped: Record<string, LeadWithDetails[]> = {};
    const stages = pipelineQuery.data?.stages || [];
    const leads = leadsQuery.data?.leads || [];

    stages.forEach((stage) => {
      grouped[stage.id] = leads.filter((lead) => lead.stageId === stage.id);
    });

    return grouped;
  }, [pipelineQuery.data?.stages, leadsQuery.data?.leads]);

  // Update filters
  const updateFilters = useCallback((newFilters: Partial<LeadsFilterState>) => {
    setFilters((prev) => ({ ...prev, ...newFilters }));
    setPage(1);
  }, []);

  // Refresh
  const refresh = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: queryKeys.leads.all });
  }, [queryClient]);

  // Wrapper functions for mutations with backwards-compatible signatures
  const createLead = useCallback(
    async (data: CreateLeadInput): Promise<Lead | null> => {
      try {
        const result = await createMutation.mutateAsync({
          ...data,
          pipelineId: data.pipelineId || pipelineQuery.data?.pipeline.id,
        });
        return result;
      } catch {
        return null;
      }
    },
    [createMutation, pipelineQuery.data?.pipeline.id]
  );

  const updateLead = useCallback(
    async (leadId: string, data: UpdateLeadInput): Promise<Lead | null> => {
      try {
        return await updateMutation.mutateAsync({ leadId, data });
      } catch {
        return null;
      }
    },
    [updateMutation]
  );

  const deleteLead = useCallback(
    async (leadId: string): Promise<void> => {
      await deleteMutation.mutateAsync(leadId);
    },
    [deleteMutation]
  );

  const moveLeadToStage = useCallback(
    async (leadId: string, stageId: string, notes?: string): Promise<Lead | null> => {
      try {
        return await moveMutation.mutateAsync({ leadId, stageId, notes });
      } catch {
        return null;
      }
    },
    [moveMutation]
  );

  const assignLead = useCallback(
    async (leadId: string, staffId: string, notes?: string): Promise<Lead | null> => {
      try {
        return await assignMutation.mutateAsync({ leadId, staffId, notes });
      } catch {
        return null;
      }
    },
    [assignMutation]
  );

  const totalPages = Math.ceil((leadsQuery.data?.total || 0) / limit);
  const isLoading = pipelineQuery.isLoading || leadsQuery.isLoading;

  return {
    // Data
    leads: leadsQuery.data?.leads || [],
    stats: statsQuery.data || { total: 0, newThisWeek: 0, conversionRate: 0, pipelineValue: 0, byStage: {} },
    pipeline: pipelineQuery.data?.pipeline || null,
    pipelines: pipelineQuery.data?.allPipelines || [],
    stages: pipelineQuery.data?.stages || [],
    staff: staffQuery.data || [],

    // Computed
    leadsByStage,

    // Pagination
    page,
    limit,
    total: leadsQuery.data?.total || 0,
    totalPages,
    setPage,
    setLimit: (newLimit: number) => {
      setLimit(newLimit);
      setPage(1);
    },

    // Filters
    filters,
    updateFilters,

    // State
    isLoading,
    isLoadingStats: statsQuery.isLoading,
    error: leadsQuery.error || pipelineQuery.error,

    // Actions
    refresh,
    moveLeadToStage,
    createLead,
    updateLead,
    deleteLead,
    assignLead,
  };
}

/**
 * Hook for fetching a single lead with full details
 */
export function useLeadDetail(leadId: string | null) {
  const detailQuery = useLeadDetailQuery(leadId);
  const updateMutation = useUpdateLead();

  const updateLead = useCallback(
    async (data: UpdateLeadInput): Promise<Lead | null> => {
      if (!leadId) return null;
      try {
        return await updateMutation.mutateAsync({ leadId, data });
      } catch {
        return null;
      }
    },
    [updateMutation, leadId]
  );

  return {
    lead: detailQuery.data || null,
    isLoading: detailQuery.isLoading,
    error: detailQuery.error,
    refresh: detailQuery.refetch,
    updateLead,
  };
}

// Re-export individual hooks for granular usage
export {
  useLeadsQuery,
  usePipelineQuery,
  useLeadStaffQuery,
  useLeadsStatsQuery,
  useLeadDetailQuery,
} from './use-leads-query';

export {
  useCreateLead,
  useUpdateLead,
  useDeleteLead,
  useMoveLeadToStage,
  useAssignLead,
} from './use-leads-mutations';

export default useLeads;
