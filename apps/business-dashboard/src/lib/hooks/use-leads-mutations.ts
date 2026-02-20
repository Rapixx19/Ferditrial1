'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { leadsApi } from '../api/leads';
import { useTenantId } from './use-auth';
import { shouldUseMockData, demoDelay, generateDemoId } from '../demo-mode';
import { queryKeys } from '../query-client';
import { toast } from './use-toast';
import { getLeadErrorMessage } from '../error-utils';
import { getMockStaff as getMockLeadStaff, calculateDaysInStage } from '../mock-data';
import type { Lead, CreateLeadInput, UpdateLeadInput, Staff } from '@/types';
import type { LeadWithDetails } from './use-leads-query';

// Helper to enrich lead
function enrichLead(lead: Lead, staffCache?: Map<string, Staff>): LeadWithDetails {
  return {
    ...lead,
    displayName: [lead.firstName, lead.lastName].filter(Boolean).join(' ') || 'Unknown',
    daysInStage: calculateDaysInStage(lead.updatedAt),
    assignedToStaff: lead.assignedStaffId && staffCache
      ? staffCache.get(lead.assignedStaffId)
      : undefined,
  };
}

/**
 * Hook for creating a new lead
 */
export function useCreateLead() {
  const tenantId = useTenantId();
  const queryClient = useQueryClient();
  const useMockData = shouldUseMockData(tenantId);

  return useMutation<LeadWithDetails, Error, CreateLeadInput & { pipelineId?: string; stageId?: string }>({
    mutationFn: async (data) => {
      if (useMockData) {
        await demoDelay(300);
        const mockStaff = getMockLeadStaff();
        const staffCache = new Map<string, Staff>();
        mockStaff.forEach((s) => staffCache.set(s.id, s));

        const newLead: Lead = {
          id: generateDemoId('lead'),
          tenantId: 'tenant-1',
          pipelineId: data.pipelineId || 'default',
          stageId: data.stageId || 'new',
          assignedStaffId: data.assignedStaffId || null,
          customerId: null,
          firstName: data.firstName || null,
          lastName: data.lastName || null,
          email: data.email || null,
          phone: data.phone || null,
          company: data.company || null,
          jobTitle: data.jobTitle || null,
          source: data.source || null,
          status: 'new',
          score: 50,
          value: data.value || null,
          tags: data.tags || [],
          notes: data.notes || null,
          lostReason: null,
          convertedAt: null,
          lastContactedAt: null,
          nextFollowUpAt: null,
          metadata: {},
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        return enrichLead(newLead, staffCache);
      }

      const created = await leadsApi.create(tenantId!, data);
      return enrichLead(created);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.leads.all });
      toast.success('Lead created successfully');
    },
    onError: (error) => {
      toast.error('Error', getLeadErrorMessage(error, 'create'));
    },
  });
}

/**
 * Hook for updating a lead
 */
export function useUpdateLead() {
  const tenantId = useTenantId();
  const queryClient = useQueryClient();
  const useMockData = shouldUseMockData(tenantId);

  return useMutation<LeadWithDetails, Error, { leadId: string; data: UpdateLeadInput }>({
    mutationFn: async ({ leadId, data }) => {
      if (useMockData) {
        await demoDelay(300);
        const mockLead: Lead = {
          id: leadId,
          tenantId: 'tenant-1',
          pipelineId: 'default',
          stageId: data.stageId || 'new',
          assignedStaffId: data.assignedStaffId || null,
          customerId: null,
          firstName: data.firstName || null,
          lastName: data.lastName || null,
          email: data.email || null,
          phone: data.phone || null,
          company: data.company || null,
          jobTitle: data.jobTitle || null,
          source: data.source || null,
          status: data.status || 'new',
          score: data.score || 50,
          value: data.value || null,
          tags: data.tags || [],
          notes: data.notes || null,
          lostReason: null,
          convertedAt: null,
          lastContactedAt: null,
          nextFollowUpAt: null,
          metadata: {},
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        return enrichLead(mockLead);
      }

      const updated = await leadsApi.update(tenantId!, leadId, data);
      return enrichLead(updated);
    },
    onSuccess: (_, { leadId }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.leads.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.leads.detail(leadId) });
      toast.success('Lead updated successfully');
    },
    onError: (error) => {
      toast.error('Error', getLeadErrorMessage(error, 'update'));
    },
  });
}

/**
 * Hook for deleting a lead
 */
export function useDeleteLead() {
  const tenantId = useTenantId();
  const queryClient = useQueryClient();
  const useMockData = shouldUseMockData(tenantId);

  return useMutation<void, Error, string>({
    mutationFn: async (leadId) => {
      if (useMockData) {
        await demoDelay(300);
        return;
      }

      await leadsApi.delete(tenantId!, leadId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.leads.all });
      toast.success('Lead deleted successfully');
    },
    onError: (error) => {
      toast.error('Error', getLeadErrorMessage(error, 'delete'));
    },
  });
}

/**
 * Hook for moving a lead to a different stage
 */
export function useMoveLeadToStage() {
  const tenantId = useTenantId();
  const queryClient = useQueryClient();
  const useMockData = shouldUseMockData(tenantId);

  return useMutation<LeadWithDetails, Error, { leadId: string; stageId: string; notes?: string }>({
    mutationFn: async ({ leadId, stageId, notes }) => {
      if (useMockData) {
        await demoDelay(200);
        const mockLead: Lead = {
          id: leadId,
          tenantId: 'tenant-1',
          pipelineId: 'default',
          stageId,
          assignedStaffId: null,
          customerId: null,
          firstName: 'Demo',
          lastName: 'Lead',
          email: null,
          phone: null,
          company: null,
          jobTitle: null,
          source: null,
          status: 'new',
          score: 50,
          value: null,
          tags: [],
          notes: notes || null,
          lostReason: null,
          convertedAt: null,
          lastContactedAt: null,
          nextFollowUpAt: null,
          metadata: {},
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        return enrichLead(mockLead);
      }

      const updated = await leadsApi.moveToStage(tenantId!, leadId, stageId, notes);
      return enrichLead(updated);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.leads.all });
      toast.success('Lead moved successfully');
    },
    onError: (error) => {
      toast.error('Error', getLeadErrorMessage(error, 'move'));
    },
  });
}

/**
 * Hook for assigning a lead to staff
 */
export function useAssignLead() {
  const tenantId = useTenantId();
  const queryClient = useQueryClient();
  const useMockData = shouldUseMockData(tenantId);

  return useMutation<LeadWithDetails, Error, { leadId: string; staffId: string; notes?: string }>({
    mutationFn: async ({ leadId, staffId, notes }) => {
      if (useMockData) {
        await demoDelay(200);
        const mockStaff = getMockLeadStaff();
        const staffCache = new Map<string, Staff>();
        mockStaff.forEach((s) => staffCache.set(s.id, s));

        const mockLead: Lead = {
          id: leadId,
          tenantId: 'tenant-1',
          pipelineId: 'default',
          stageId: 'new',
          assignedStaffId: staffId,
          customerId: null,
          firstName: 'Demo',
          lastName: 'Lead',
          email: null,
          phone: null,
          company: null,
          jobTitle: null,
          source: null,
          status: 'new',
          score: 50,
          value: null,
          tags: [],
          notes: notes || null,
          lostReason: null,
          convertedAt: null,
          lastContactedAt: null,
          nextFollowUpAt: null,
          metadata: {},
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        return enrichLead(mockLead, staffCache);
      }

      const updated = await leadsApi.assign(tenantId!, leadId, staffId, notes);
      return enrichLead(updated);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.leads.all });
      toast.success('Lead assigned successfully');
    },
    onError: (_error) => {
      toast.error('Error', 'Failed to assign lead');
    },
  });
}
