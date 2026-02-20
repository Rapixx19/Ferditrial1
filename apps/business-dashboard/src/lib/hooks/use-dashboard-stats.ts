'use client';

import { useQuery } from '@tanstack/react-query';
import { analyticsApi, type DateRangeParams } from '../api/analytics';
import { useTenantId } from './use-auth';
import { shouldUseMockData, demoDelay } from '../demo-mode';
import { queryKeys } from '../query-client';
import { getMockDashboardStats } from '../mock-data';
import type { DashboardStats } from '@/types';

export type DateRangeOption = '7d' | '30d' | '90d' | '12m';

function getDateRangeParams(range: DateRangeOption): DateRangeParams {
  const endDate = new Date();
  const startDate = new Date();

  switch (range) {
    case '7d':
      startDate.setDate(startDate.getDate() - 7);
      break;
    case '30d':
      startDate.setDate(startDate.getDate() - 30);
      break;
    case '90d':
      startDate.setDate(startDate.getDate() - 90);
      break;
    case '12m':
      startDate.setFullYear(startDate.getFullYear() - 1);
      break;
  }

  return {
    startDate: startDate.toISOString(),
    endDate: endDate.toISOString(),
  };
}

/**
 * Hook for fetching dashboard statistics with React Query
 */
export function useDashboardStats(dateRange: DateRangeOption = '7d') {
  const tenantId = useTenantId();
  const useMockData = shouldUseMockData(tenantId);

  return useQuery<DashboardStats, Error>({
    queryKey: queryKeys.dashboard.stats([dateRange]),
    queryFn: async () => {
      if (useMockData) {
        await demoDelay(400);
        return getMockDashboardStats();
      }

      const dateParams = getDateRangeParams(dateRange);
      const stats = await analyticsApi.getDashboard(tenantId!, dateParams);

      if (!stats) {
        return getMockDashboardStats();
      }

      return stats;
    },
    staleTime: 2 * 60 * 1000, // 2 minutes
    gcTime: 5 * 60 * 1000, // 5 minutes
  });
}
