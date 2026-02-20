'use client';

import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { leadsApi, pipelinesApi } from '../api/leads';
import { staffApi } from '../api/staff';
import { useTenantId } from './use-auth';
import { shouldUseMockData, demoDelay } from '../demo-mode';
import { queryKeys } from '../query-client';
import {
  getMockLeads,
  getMockStaff as getMockLeadStaff,
  getMockStages,
  getMockPipeline,
  calculateLeadStats,
  getStageStyle,
  calculateDaysInStage,
  type LeadWithDetails,
  type StageWithStyle,
  type LeadsStatsData,
} from '../mock-data';
import type { Pipeline, Staff, LeadFilters, LeadStatus, LeadSource } from '@/types';

// Filter state
export interface LeadsFilterState {
  search: string;
  status: 'all' | LeadStatus;
  stageId: string | 'all';
  source: 'all' | LeadSource;
  assignedStaffId: string | 'all';
}

// Re-export types
export type { LeadWithDetails, StageWithStyle, LeadsStatsData };

interface LeadsQueryResult {
  leads: LeadWithDetails[];
  total: number;
}

/**
 * Hook for fetching pipeline and stages data
 */
export function usePipelineQuery(pipelineId?: string) {
  const tenantId = useTenantId();
  const useMockData = shouldUseMockData(tenantId);

  return useQuery<{ pipeline: Pipeline; stages: StageWithStyle[]; allPipelines: Pipeline[] }, Error>({
    queryKey: queryKeys.leads.pipeline(pipelineId),
    queryFn: async () => {
      if (useMockData) {
        await demoDelay(200);
        const pipeline = getMockPipeline();
        return {
          pipeline,
          stages: getMockStages(),
          allPipelines: [pipeline],
        };
      }

      // Fetch all pipelines
      let allPipelines: Pipeline[] = [];
      try {
        const pipelinesResponse = await pipelinesApi.list(tenantId!);
        allPipelines = pipelinesResponse.data || [];
      } catch {
        // Ignore
      }

      // Fetch pipeline (use provided ID or get default)
      let pipelineData: Pipeline | null = null;
      if (pipelineId) {
        pipelineData = await pipelinesApi.get(tenantId!, pipelineId);
      } else {
        pipelineData = await pipelinesApi.getDefault(tenantId!);
      }

      if (!pipelineData) {
        const mock = getMockPipeline();
        return { pipeline: mock, stages: getMockStages(), allPipelines: [mock] };
      }

      // Get stages from pipeline
      const styledStages = (pipelineData.stages || [])
        .sort((a, b) => a.position - b.position)
        .map((stage, index) => getStageStyle(stage, index));

      return {
        pipeline: pipelineData,
        stages: styledStages,
        allPipelines,
      };
    },
    staleTime: 10 * 60 * 1000, // 10 minutes
  });
}

/**
 * Hook for fetching staff for lead assignment
 */
export function useLeadStaffQuery() {
  const tenantId = useTenantId();
  const useMockData = shouldUseMockData(tenantId);

  return useQuery<Staff[], Error>({
    queryKey: queryKeys.staff.list({ forLeads: true }),
    queryFn: async () => {
      if (useMockData) {
        await demoDelay(150);
        return getMockLeadStaff();
      }

      const response = await staffApi.list(tenantId!, { limit: 100 });
      return response.data || [];
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

/**
 * Hook for fetching leads list
 */
export function useLeadsQuery(
  filters: LeadsFilterState,
  pipelineId: string | undefined,
  page: number = 1,
  limit: number = 50
) {
  const tenantId = useTenantId();
  const useMockData = shouldUseMockData(tenantId);
  const staffQuery = useLeadStaffQuery();

  // Create staff cache map
  const staffCache = useMemo(() => {
    const cache = new Map<string, Staff>();
    (staffQuery.data || []).forEach((s) => cache.set(s.id, s));
    return cache;
  }, [staffQuery.data]);

  return useQuery<LeadsQueryResult, Error>({
    queryKey: queryKeys.leads.list({ ...filters, pipelineId, page, limit }),
    queryFn: async () => {
      if (useMockData) {
        await demoDelay(300);

        let leads = getMockLeads();

        // Apply filters client-side
        if (filters.stageId !== 'all') {
          leads = leads.filter((l) => l.stageId === filters.stageId);
        }
        if (filters.status !== 'all') {
          leads = leads.filter((l) => l.status === filters.status);
        }
        if (filters.source !== 'all') {
          leads = leads.filter((l) => l.source === filters.source);
        }
        if (filters.assignedStaffId !== 'all') {
          leads = leads.filter((l) => l.assignedStaffId === filters.assignedStaffId);
        }
        if (filters.search) {
          const query = filters.search.toLowerCase();
          leads = leads.filter(
            (l) =>
              l.displayName.toLowerCase().includes(query) ||
              l.company?.toLowerCase().includes(query) ||
              l.email?.toLowerCase().includes(query)
          );
        }

        // Paginate
        const start = (page - 1) * limit;
        const paginatedLeads = leads.slice(start, start + limit);

        return { leads: paginatedLeads, total: leads.length };
      }

      // Build API filters
      const apiFilters: LeadFilters = {
        page,
        limit,
        ...(pipelineId && { pipelineId }),
        ...(filters.stageId !== 'all' && { stageId: filters.stageId }),
        ...(filters.status !== 'all' && { status: filters.status }),
        ...(filters.source !== 'all' && { source: filters.source }),
        ...(filters.assignedStaffId !== 'all' && { assignedStaffId: filters.assignedStaffId }),
        ...(filters.search && { search: filters.search }),
      };

      const response = await leadsApi.list(tenantId!, apiFilters);
      const rawLeads = response.data || [];

      // Enrich leads
      const enrichedLeads: LeadWithDetails[] = rawLeads.map((lead) => ({
        ...lead,
        displayName: [lead.firstName, lead.lastName].filter(Boolean).join(' ') || 'Unknown',
        daysInStage: calculateDaysInStage(lead.updatedAt),
        assignedToStaff: lead.assignedStaffId ? staffCache.get(lead.assignedStaffId) : undefined,
      }));

      return { leads: enrichedLeads, total: response.total || enrichedLeads.length };
    },
    enabled: staffQuery.isSuccess || useMockData,
    staleTime: 2 * 60 * 1000, // 2 minutes
  });
}

/**
 * Hook for fetching lead statistics
 */
export function useLeadsStatsQuery(pipelineId?: string) {
  const tenantId = useTenantId();
  const useMockData = shouldUseMockData(tenantId);

  return useQuery<LeadsStatsData, Error>({
    queryKey: queryKeys.leads.stats(pipelineId),
    queryFn: async () => {
      if (useMockData) {
        await demoDelay(200);
        return calculateLeadStats(getMockLeads(), getMockStages());
      }

      const stats = await leadsApi.getStats(tenantId!, pipelineId);

      const total = stats.total || 0;
      const wonValue = stats.wonValue || 0;
      const lostValue = stats.lostValue || 0;
      const totalDecided = wonValue + lostValue;
      const conversionRate = totalDecided > 0 ? (wonValue / totalDecided) * 100 : stats.conversionRate || 0;
      const newThisWeek = stats.byStatus?.['new'] || 0;
      const pipelineValue = stats.totalValue - wonValue - lostValue;

      const byStage: Record<string, { count: number; value: number }> = {};
      (stats.byStage || []).forEach((stage) => {
        byStage[stage.stageId] = {
          count: stage.count,
          value: stage.value,
        };
      });

      return { total, newThisWeek, conversionRate, pipelineValue, byStage };
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

/**
 * Hook for fetching a single lead with details
 */
export function useLeadDetailQuery(leadId: string | null) {
  const tenantId = useTenantId();
  const useMockData = shouldUseMockData(tenantId);

  return useQuery<LeadWithDetails | null, Error>({
    queryKey: queryKeys.leads.detail(leadId || ''),
    queryFn: async () => {
      if (!leadId) return null;

      if (useMockData) {
        await demoDelay(200);
        const mockLeads = getMockLeads();
        return mockLeads.find((l) => l.id === leadId) || null;
      }

      const leadDetail = await leadsApi.get(tenantId!, leadId);

      // Fetch assigned staff if exists
      let assignedStaff: Staff | undefined;
      if (leadDetail.assignedStaffId) {
        try {
          assignedStaff = await staffApi.get(tenantId!, leadDetail.assignedStaffId);
        } catch {
          // Ignore
        }
      }

      return {
        ...leadDetail,
        displayName: [leadDetail.firstName, leadDetail.lastName].filter(Boolean).join(' ') || 'Unknown',
        daysInStage: calculateDaysInStage(leadDetail.updatedAt),
        assignedToStaff: assignedStaff,
      };
    },
    enabled: !!leadId,
    staleTime: 2 * 60 * 1000, // 2 minutes
  });
}
