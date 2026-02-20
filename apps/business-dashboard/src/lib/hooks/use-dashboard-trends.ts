'use client';

import { useQuery } from '@tanstack/react-query';
import { analyticsApi, type CallAnalyticsResponse, type AppointmentAnalyticsResponse } from '../api/analytics';
import { useTenantId } from './use-auth';
import { shouldUseMockData, demoDelay } from '../demo-mode';
import { queryKeys } from '../query-client';
import { getMockTrendData, type DateRangeOption, type TrendData } from '../mock-data';

function getDateRangeParams(range: DateRangeOption) {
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

function transformCallAnalyticsToTrends(
  analytics: CallAnalyticsResponse | null,
  range: DateRangeOption
): Array<{ date: string; calls: number }> {
  if (!analytics?.dailyBreakdown || analytics.dailyBreakdown.length === 0) {
    return getMockTrendData(range).callTrends;
  }

  const data = analytics.dailyBreakdown.map((d) => ({
    date: d.date,
    calls: d.count,
  }));

  if ((range === '90d' || range === '12m') && data.length > 30) {
    const step = range === '90d' ? 7 : 30;
    const aggregated: typeof data = [];

    for (let i = 0; i < data.length; i += step) {
      const chunk = data.slice(i, i + step);
      aggregated.push({
        date: chunk[0].date,
        calls: Math.round(chunk.reduce((sum, d) => sum + d.calls, 0) / chunk.length),
      });
    }
    return aggregated;
  }

  return data;
}

function transformAppointmentAnalyticsToTrends(
  analytics: AppointmentAnalyticsResponse | null,
  range: DateRangeOption
): Array<{ date: string; scheduled: number; completed: number; cancelled: number }> {
  if (!analytics?.dailyBreakdown || analytics.dailyBreakdown.length === 0) {
    return getMockTrendData(range).appointmentTrends;
  }

  const data = analytics.dailyBreakdown.map((d) => ({
    date: d.date,
    scheduled: d.scheduled,
    completed: d.completed,
    cancelled: d.cancelled,
  }));

  if ((range === '90d' || range === '12m') && data.length > 30) {
    const step = range === '90d' ? 7 : 30;
    const aggregated: typeof data = [];

    for (let i = 0; i < data.length; i += step) {
      const chunk = data.slice(i, i + step);
      aggregated.push({
        date: chunk[0].date,
        scheduled: Math.round(chunk.reduce((sum, d) => sum + d.scheduled, 0) / chunk.length),
        completed: Math.round(chunk.reduce((sum, d) => sum + d.completed, 0) / chunk.length),
        cancelled: Math.round(chunk.reduce((sum, d) => sum + d.cancelled, 0) / chunk.length),
      });
    }
    return aggregated;
  }

  return data;
}

/**
 * Hook for fetching dashboard trend data with React Query
 */
export function useDashboardTrends(dateRange: DateRangeOption = '7d') {
  const tenantId = useTenantId();
  const useMockData = shouldUseMockData(tenantId);

  return useQuery<TrendData, Error>({
    queryKey: queryKeys.dashboard.trends([dateRange]),
    queryFn: async () => {
      if (useMockData) {
        await demoDelay(300);
        return getMockTrendData(dateRange);
      }

      const dateParams = getDateRangeParams(dateRange);

      const [callAnalytics, appointmentAnalytics] = await Promise.all([
        analyticsApi.getCallAnalytics(tenantId!, dateParams).catch(() => null),
        analyticsApi.getAppointmentAnalytics(tenantId!, dateParams).catch(() => null),
      ]);

      return {
        callTrends: transformCallAnalyticsToTrends(callAnalytics, dateRange),
        appointmentTrends: transformAppointmentAnalyticsToTrends(appointmentAnalytics, dateRange),
      };
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
  });
}

export type { TrendData };
