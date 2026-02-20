'use client';

import { useState, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useDashboardStats, type DateRangeOption } from './use-dashboard-stats';
import { useDashboardTrends, type TrendData } from './use-dashboard-trends';
import { useDashboardActivities } from './use-dashboard-activity';
import { queryKeys } from '../query-client';

// Re-export types for backwards compatibility
export type { DateRangeOption };
export type { TrendData };

/**
 * Unified dashboard hook that composes all dashboard data queries
 * Uses React Query for caching and automatic refetching
 *
 * @example
 * const {
 *   stats,
 *   appointments,
 *   calls,
 *   activities,
 *   trends,
 *   isLoading,
 *   error,
 *   dateRange,
 *   setDateRange,
 *   refresh
 * } = useDashboard();
 */
export function useDashboard() {
  const queryClient = useQueryClient();
  const [dateRange, setDateRange] = useState<DateRangeOption>('7d');

  // Fetch all dashboard data using React Query
  const statsQuery = useDashboardStats(dateRange);
  const trendsQuery = useDashboardTrends(dateRange);
  const activityData = useDashboardActivities();

  // Combined loading state
  const isLoading = statsQuery.isLoading || trendsQuery.isLoading || activityData.isLoading;

  // First error encountered
  const error = statsQuery.error || trendsQuery.error || activityData.error;

  // Refresh all dashboard data
  const refresh = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
  }, [queryClient]);

  return {
    // Data
    stats: statsQuery.data ?? null,
    appointments: activityData.appointments,
    calls: activityData.calls,
    activities: activityData.activities,
    trends: trendsQuery.data ?? null,

    // State
    isLoading,
    error,

    // Controls
    dateRange,
    setDateRange,
    refresh,
  };
}

// Re-export the individual hooks for more granular usage
export { useDashboardStats } from './use-dashboard-stats';
export { useDashboardTrends } from './use-dashboard-trends';
export { useDashboardActivities, useDashboardAppointments, useDashboardCalls } from './use-dashboard-activity';

export default useDashboard;
