'use client';

import { useState, useEffect, useCallback } from 'react';
import { apiClient, isDemoMode } from '../api/client';

export interface TimeSeriesPoint {
  date: string;
  value: number;
}

export interface MetricData {
  total: number;
  trend: TimeSeriesPoint[];
  changePercent: number;
}

export interface PlatformAnalyticsOverview {
  callVolume: MetricData;
  appointments: MetricData;
  customers: MetricData;
  messages: MetricData;
}

export interface TopTenant {
  tenantId: string;
  tenantName: string;
  metric: number;
  industry?: string;
}

export interface PlatformAnalyticsDetails {
  topTenantsByCallVolume: TopTenant[];
  topTenantsByAppointments: TopTenant[];
  topTenantsByCustomers: TopTenant[];
  tenantGrowth: TimeSeriesPoint[];
  industryDistribution: { industry: string; count: number }[];
}

// Generate demo trend data
function generateTrendData(days: number, baseValue: number, variance: number): TimeSeriesPoint[] {
  const data: TimeSeriesPoint[] = [];
  const now = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    const randomVariance = (Math.random() - 0.5) * variance * 2;
    const growthFactor = 1 + ((days - i) / days) * 0.2; // Slight upward trend
    data.push({
      date: date.toISOString().split('T')[0],
      value: Math.round(baseValue * growthFactor + randomVariance),
    });
  }
  return data;
}

// Demo data
const generateDemoOverview = (days: number): PlatformAnalyticsOverview => ({
  callVolume: {
    total: 2847,
    trend: generateTrendData(days, 90, 30),
    changePercent: 12,
  },
  appointments: {
    total: 1256,
    trend: generateTrendData(days, 40, 15),
    changePercent: 8,
  },
  customers: {
    total: 534,
    trend: generateTrendData(days, 15, 8),
    changePercent: 23,
  },
  messages: {
    total: 8932,
    trend: generateTrendData(days, 280, 80),
    changePercent: -5,
  },
});

const demoDetails: PlatformAnalyticsDetails = {
  topTenantsByCallVolume: [
    { tenantId: '1', tenantName: 'Wellness Spa Center', metric: 245, industry: 'spa' },
    { tenantId: '2', tenantName: 'Downtown Dental', metric: 198, industry: 'dental' },
    { tenantId: '3', tenantName: 'Elite Fitness Studio', metric: 176, industry: 'fitness' },
    { tenantId: '4', tenantName: 'Metro Hair Salon', metric: 142, industry: 'salon' },
    { tenantId: '5', tenantName: 'Pizza Palace', metric: 128, industry: 'restaurant' },
  ],
  topTenantsByAppointments: [
    { tenantId: '2', tenantName: 'Downtown Dental', metric: 156, industry: 'dental' },
    { tenantId: '1', tenantName: 'Wellness Spa Center', metric: 134, industry: 'spa' },
    { tenantId: '4', tenantName: 'Metro Hair Salon', metric: 112, industry: 'salon' },
    { tenantId: '3', tenantName: 'Elite Fitness Studio', metric: 98, industry: 'fitness' },
    { tenantId: '6', tenantName: 'City Vet Clinic', metric: 87, industry: 'veterinary' },
  ],
  topTenantsByCustomers: [
    { tenantId: '5', tenantName: 'Pizza Palace', metric: 89, industry: 'restaurant' },
    { tenantId: '1', tenantName: 'Wellness Spa Center', metric: 76, industry: 'spa' },
    { tenantId: '2', tenantName: 'Downtown Dental', metric: 64, industry: 'dental' },
    { tenantId: '3', tenantName: 'Elite Fitness Studio', metric: 52, industry: 'fitness' },
    { tenantId: '4', tenantName: 'Metro Hair Salon', metric: 48, industry: 'salon' },
  ],
  tenantGrowth: generateTrendData(30, 1.5, 1),
  industryDistribution: [
    { industry: 'Restaurant', count: 12 },
    { industry: 'Salon', count: 9 },
    { industry: 'Dental', count: 7 },
    { industry: 'Spa', count: 6 },
    { industry: 'Fitness', count: 5 },
    { industry: 'Veterinary', count: 4 },
    { industry: 'Other', count: 4 },
  ],
};

export function usePlatformAnalytics(days = 30) {
  const [overview, setOverview] = useState<PlatformAnalyticsOverview | null>(null);
  const [details, setDetails] = useState<PlatformAnalyticsDetails | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAnalytics = useCallback(async () => {
    if (isDemoMode) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      setOverview(generateDemoOverview(days));
      setDetails(demoDetails);
      setIsLoading(false);
      return;
    }

    try {
      const [overviewData, detailsData] = await Promise.all([
        apiClient.get<PlatformAnalyticsOverview>(`/api/v1/admin/analytics/overview?days=${days}`),
        apiClient.get<PlatformAnalyticsDetails>(`/api/v1/admin/analytics/details?days=${days}`),
      ]);
      setOverview(overviewData);
      setDetails(detailsData);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load analytics');
    } finally {
      setIsLoading(false);
    }
  }, [days]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  return { overview, details, isLoading, error, refresh: fetchAnalytics };
}
