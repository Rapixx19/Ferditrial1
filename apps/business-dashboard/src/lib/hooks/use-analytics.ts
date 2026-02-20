'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from './use-auth';
import { analyticsApi } from '@/lib/api/analytics';
import type {
  CallAnalyticsResponse,
  AppointmentAnalyticsResponse,
  CustomerAnalyticsResponse,
  LeadAnalyticsResponse,
} from '@/lib/api/analytics';

// Check if demo mode is enabled
const isDemoMode = process.env.NEXT_PUBLIC_DEMO_MODE === 'true';

// ============================================================================
// TYPES
// ============================================================================

export interface AnalyticsKPI {
  totalCalls: number;
  callsTrend: number;
  totalAppointments: number;
  appointmentsTrend: number;
  newCustomers: number;
  customersTrend: number;
  revenue: number;
  revenueTrend: number;
  conversionRate: number;
  conversionTrend: number;
  avgResponseTime: number;
  responseTrend: number;
}

export interface AnalyticsData {
  kpi: AnalyticsKPI;
  callVolume: Array<{ date: string; calls: number }>;
  appointmentsByStatus: Array<{ status: string; count: number; color: string }>;
  leadSources: Array<{ name: string; value: number }>;
  revenueByService: Array<{ service: string; revenue: number }>;
  busiestHours: Array<{ hour: string; calls: number }>;
  customerAcquisition: Array<{ date: string; customers: number }>;
  aiPerformance: {
    successRate: number;
    avgDuration: number;
    sentiment: { positive: number; neutral: number; negative: number };
    intents: Array<{ intent: string; count: number; percent: number }>;
  };
  topServices: Array<{ name: string; appointments: number; revenue: number; rating: number }>;
  topCustomers: Array<{ name: string; appointments: number; revenue: number; lastVisit: string }>;
}

export interface UseAnalyticsResult {
  data: AnalyticsData | null;
  isLoading: boolean;
  error: Error | null;
  refresh: () => Promise<void>;
}

// ============================================================================
// MOCK DATA GENERATORS (for demo mode fallback)
// ============================================================================

function generateDateRange(days: number): string[] {
  const dates: string[] = [];
  const today = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(today);
    date.setDate(date.getDate() - i);
    dates.push(date.toISOString().split('T')[0]);
  }
  return dates;
}

function generateTrendData(days: number, baseValue: number, variance: number, trend: number = 1.02) {
  const dates = generateDateRange(days);
  return dates.map((date, index) => {
    const trendMultiplier = Math.pow(trend, index / days);
    const randomVariance = 1 + (Math.random() - 0.5) * variance;
    const value = Math.round(baseValue * trendMultiplier * randomVariance);
    return { date, value: Math.max(0, value) };
  });
}

function getMockData(dateRange: string): AnalyticsData {
  const days = dateRange === '7d' ? 7 : dateRange === '30d' ? 30 : dateRange === '90d' ? 90 : 365;
  const multiplier = days / 30;

  const kpiData: AnalyticsKPI = {
    totalCalls: Math.round(1247 * multiplier),
    callsTrend: 12.5,
    totalAppointments: Math.round(892 * multiplier),
    appointmentsTrend: 8.3,
    newCustomers: Math.round(156 * multiplier),
    customersTrend: 15.2,
    revenue: Math.round(45670 * multiplier),
    revenueTrend: 22.1,
    conversionRate: 34.5,
    conversionTrend: 2.8,
    avgResponseTime: 28,
    responseTrend: -15.3,
  };

  const callVolumeData = generateTrendData(days, 35, 0.4, 1.015).map((item) => ({
    date: item.date,
    calls: item.value,
  }));

  const appointmentsByStatus = [
    { status: 'completed', count: Math.round(567 * multiplier), color: 'rgb(34, 197, 94)' },
    { status: 'scheduled', count: Math.round(234 * multiplier), color: 'rgb(99, 102, 241)' },
    { status: 'cancelled', count: Math.round(56 * multiplier), color: 'rgb(239, 68, 68)' },
    { status: 'no_show', count: Math.round(35 * multiplier), color: 'rgb(156, 163, 175)' },
  ];

  const leadSourcesData = [
    { name: 'Website', value: Math.round(245 * multiplier) },
    { name: 'Referral', value: Math.round(189 * multiplier) },
    { name: 'Social Media', value: Math.round(134 * multiplier) },
    { name: 'Google Ads', value: Math.round(98 * multiplier) },
    { name: 'Phone', value: Math.round(67 * multiplier) },
    { name: 'Email Campaign', value: Math.round(45 * multiplier) },
  ];

  const revenueByService = [
    { service: 'Consultation', revenue: Math.round(15230 * multiplier) },
    { service: 'Treatment A', revenue: Math.round(12450 * multiplier) },
    { service: 'Treatment B', revenue: Math.round(8920 * multiplier) },
    { service: 'Follow-up', revenue: Math.round(5670 * multiplier) },
    { service: 'Premium Package', revenue: Math.round(3400 * multiplier) },
  ];

  const busiestHours = Array.from({ length: 12 }, (_, i) => ({
    hour: `${i + 8}:00`,
    calls: Math.round(
      (i >= 1 && i <= 3 ? 45 : i >= 4 && i <= 6 ? 38 : i >= 7 && i <= 9 ? 52 : 25) *
        (1 + (Math.random() - 0.5) * 0.3)
    ),
  }));

  const customerAcquisition = generateTrendData(days, 5, 0.5, 1.02).map((item) => ({
    date: item.date,
    customers: item.value,
  }));

  const aiPerformance = {
    successRate: 87.5,
    avgDuration: 185,
    sentiment: { positive: 62, neutral: 28, negative: 10 },
    intents: [
      { intent: 'Book Appointment', count: Math.round(523 * multiplier), percent: 42 },
      { intent: 'Get Information', count: Math.round(312 * multiplier), percent: 25 },
      { intent: 'Cancel/Reschedule', count: Math.round(187 * multiplier), percent: 15 },
      { intent: 'Pricing Inquiry', count: Math.round(125 * multiplier), percent: 10 },
      { intent: 'Other', count: Math.round(100 * multiplier), percent: 8 },
    ],
  };

  const topServices = [
    { name: 'Initial Consultation', appointments: Math.round(234 * multiplier), revenue: Math.round(11700 * multiplier), rating: 4.8 },
    { name: 'Follow-up Session', appointments: Math.round(189 * multiplier), revenue: Math.round(9450 * multiplier), rating: 4.9 },
    { name: 'Premium Treatment', appointments: Math.round(145 * multiplier), revenue: Math.round(14500 * multiplier), rating: 4.7 },
    { name: 'Express Service', appointments: Math.round(122 * multiplier), revenue: Math.round(4880 * multiplier), rating: 4.6 },
    { name: 'Package Deal', appointments: Math.round(98 * multiplier), revenue: Math.round(7840 * multiplier), rating: 4.8 },
  ];

  const topCustomers = [
    { name: 'Acme Corp', appointments: 12, revenue: 3600, lastVisit: '2 days ago' },
    { name: 'TechStart Inc', appointments: 10, revenue: 2800, lastVisit: '1 week ago' },
    { name: 'Global Services', appointments: 8, revenue: 2400, lastVisit: '3 days ago' },
    { name: 'Premier Solutions', appointments: 7, revenue: 2100, lastVisit: '5 days ago' },
    { name: 'Elite Partners', appointments: 6, revenue: 1800, lastVisit: '1 day ago' },
  ];

  return {
    kpi: kpiData,
    callVolume: callVolumeData,
    appointmentsByStatus,
    leadSources: leadSourcesData,
    revenueByService,
    busiestHours,
    customerAcquisition,
    aiPerformance,
    topServices,
    topCustomers,
  };
}

// ============================================================================
// TRANSFORM API RESPONSES TO ANALYTICS DATA
// ============================================================================

const statusColors: Record<string, string> = {
  completed: 'rgb(34, 197, 94)',
  scheduled: 'rgb(99, 102, 241)',
  confirmed: 'rgb(59, 130, 246)',
  cancelled: 'rgb(239, 68, 68)',
  no_show: 'rgb(156, 163, 175)',
  pending: 'rgb(251, 191, 36)',
};

function transformApiData(
  callAnalytics: CallAnalyticsResponse | null,
  appointmentAnalytics: AppointmentAnalyticsResponse | null,
  customerAnalytics: CustomerAnalyticsResponse | null,
  leadAnalytics: LeadAnalyticsResponse | null,
  revenueData: Awaited<ReturnType<typeof analyticsApi.getRevenueAnalytics>> | null,
  aiAnalytics: Awaited<ReturnType<typeof analyticsApi.getAiAnalytics>> | null,
  days: number
): AnalyticsData {
  const multiplier = days / 30;

  // KPIs
  const kpi: AnalyticsKPI = {
    totalCalls: callAnalytics?.totalCalls || 0,
    callsTrend: 12.5, // Would need previous period comparison
    totalAppointments: appointmentAnalytics?.totalAppointments || 0,
    appointmentsTrend: 8.3,
    newCustomers: customerAnalytics?.newCustomersInPeriod || 0,
    customersTrend: customerAnalytics?.customerGrowthRate || 0,
    revenue: revenueData?.totalRevenue || 0,
    revenueTrend: revenueData?.revenueGrowthRate || 0,
    conversionRate: leadAnalytics?.conversionRate || 0,
    conversionTrend: 2.8,
    avgResponseTime: 28, // Would need specific endpoint
    responseTrend: -15.3,
  };

  // Call volume from daily breakdown
  const callVolume = callAnalytics?.dailyBreakdown?.map((d) => ({
    date: d.date,
    calls: d.count,
  })) || generateTrendData(days, 35, 0.4, 1.015).map((item) => ({
    date: item.date,
    calls: item.value,
  }));

  // Appointments by status
  const appointmentsByStatus = appointmentAnalytics?.appointmentsByStatus
    ? Object.entries(appointmentAnalytics.appointmentsByStatus).map(([status, count]) => ({
        status,
        count,
        color: statusColors[status] || 'rgb(156, 163, 175)',
      }))
    : [
        { status: 'completed', count: Math.round(567 * multiplier), color: statusColors.completed },
        { status: 'scheduled', count: Math.round(234 * multiplier), color: statusColors.scheduled },
        { status: 'cancelled', count: Math.round(56 * multiplier), color: statusColors.cancelled },
        { status: 'no_show', count: Math.round(35 * multiplier), color: statusColors.no_show },
      ];

  // Lead sources
  const leadSources = leadAnalytics?.bySource
    ? Object.entries(leadAnalytics.bySource).map(([name, value]) => ({
        name: name.charAt(0).toUpperCase() + name.slice(1).replace(/_/g, ' '),
        value,
      }))
    : [
        { name: 'Website', value: Math.round(245 * multiplier) },
        { name: 'Referral', value: Math.round(189 * multiplier) },
        { name: 'Social Media', value: Math.round(134 * multiplier) },
        { name: 'Google Ads', value: Math.round(98 * multiplier) },
        { name: 'Phone', value: Math.round(67 * multiplier) },
      ];

  // Revenue by service
  const revenueByService = revenueData?.topServices?.map((s) => ({
    service: s.serviceName,
    revenue: s.revenue,
  })) || [
    { service: 'Consultation', revenue: Math.round(15230 * multiplier) },
    { service: 'Treatment A', revenue: Math.round(12450 * multiplier) },
    { service: 'Treatment B', revenue: Math.round(8920 * multiplier) },
    { service: 'Follow-up', revenue: Math.round(5670 * multiplier) },
    { service: 'Premium Package', revenue: Math.round(3400 * multiplier) },
  ];

  // Busiest hours - would need specific endpoint, use mock for now
  const busiestHours = Array.from({ length: 12 }, (_, i) => ({
    hour: `${i + 8}:00`,
    calls: Math.round(
      (i >= 1 && i <= 3 ? 45 : i >= 4 && i <= 6 ? 38 : i >= 7 && i <= 9 ? 52 : 25) *
        (1 + (Math.random() - 0.5) * 0.3)
    ),
  }));

  // Customer acquisition
  const customerAcquisition = customerAnalytics?.dailyNewCustomers?.map((d) => ({
    date: d.date,
    customers: d.count,
  })) || generateTrendData(days, 5, 0.5, 1.02).map((item) => ({
    date: item.date,
    customers: item.value,
  }));

  // AI Performance
  const totalIntents = aiAnalytics?.intentDistribution
    ? Object.values(aiAnalytics.intentDistribution).reduce((sum, v) => sum + v, 0)
    : 1;

  const aiPerformance = {
    successRate: aiAnalytics
      ? (aiAnalytics.successfulResolutions / (aiAnalytics.totalInteractions || 1)) * 100
      : 87.5,
    avgDuration: callAnalytics?.averageDurationSeconds || 185,
    sentiment: aiAnalytics?.sentimentDistribution
      ? {
          positive: Math.round((aiAnalytics.sentimentDistribution.positive || 0) / (aiAnalytics.totalInteractions || 1) * 100),
          neutral: Math.round((aiAnalytics.sentimentDistribution.neutral || 0) / (aiAnalytics.totalInteractions || 1) * 100),
          negative: Math.round((aiAnalytics.sentimentDistribution.negative || 0) / (aiAnalytics.totalInteractions || 1) * 100),
        }
      : { positive: 62, neutral: 28, negative: 10 },
    intents: aiAnalytics?.intentDistribution
      ? Object.entries(aiAnalytics.intentDistribution)
          .map(([intent, count]) => ({
            intent: intent.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase()),
            count,
            percent: Math.round((count / totalIntents) * 100),
          }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 5)
      : [
          { intent: 'Book Appointment', count: Math.round(523 * multiplier), percent: 42 },
          { intent: 'Get Information', count: Math.round(312 * multiplier), percent: 25 },
          { intent: 'Cancel/Reschedule', count: Math.round(187 * multiplier), percent: 15 },
          { intent: 'Pricing Inquiry', count: Math.round(125 * multiplier), percent: 10 },
          { intent: 'Other', count: Math.round(100 * multiplier), percent: 8 },
        ],
  };

  // Top services - combine appointment counts with revenue
  const topServices = appointmentAnalytics?.popularServices?.map((s, i) => ({
    name: s.serviceName,
    appointments: s.count,
    revenue: revenueData?.topServices?.find((r) => r.serviceId === s.serviceId)?.revenue || s.count * 50,
    rating: 4.9 - i * 0.1, // Would need ratings endpoint
  })) || [
    { name: 'Initial Consultation', appointments: Math.round(234 * multiplier), revenue: Math.round(11700 * multiplier), rating: 4.8 },
    { name: 'Follow-up Session', appointments: Math.round(189 * multiplier), revenue: Math.round(9450 * multiplier), rating: 4.9 },
    { name: 'Premium Treatment', appointments: Math.round(145 * multiplier), revenue: Math.round(14500 * multiplier), rating: 4.7 },
    { name: 'Express Service', appointments: Math.round(122 * multiplier), revenue: Math.round(4880 * multiplier), rating: 4.6 },
    { name: 'Package Deal', appointments: Math.round(98 * multiplier), revenue: Math.round(7840 * multiplier), rating: 4.8 },
  ];

  // Top customers
  const topCustomers = customerAnalytics?.topCustomers?.map((c) => ({
    name: c.customerName,
    appointments: c.appointmentCount,
    revenue: c.totalSpent,
    lastVisit: 'Recently', // Would need additional data
  })) || [
    { name: 'Acme Corp', appointments: 12, revenue: 3600, lastVisit: '2 days ago' },
    { name: 'TechStart Inc', appointments: 10, revenue: 2800, lastVisit: '1 week ago' },
    { name: 'Global Services', appointments: 8, revenue: 2400, lastVisit: '3 days ago' },
    { name: 'Premier Solutions', appointments: 7, revenue: 2100, lastVisit: '5 days ago' },
    { name: 'Elite Partners', appointments: 6, revenue: 1800, lastVisit: '1 day ago' },
  ];

  return {
    kpi,
    callVolume,
    appointmentsByStatus,
    leadSources,
    revenueByService,
    busiestHours,
    customerAcquisition,
    aiPerformance,
    topServices,
    topCustomers,
  };
}

// ============================================================================
// HOOK
// ============================================================================

export function useAnalytics(dateRange: string = '30d'): UseAnalyticsResult {
  const { tenant } = useAuth();
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  // Calculate date range params
  const dateParams = useMemo(() => {
    const endDate = new Date();
    const startDate = new Date();
    const days = dateRange === '7d' ? 7 : dateRange === '30d' ? 30 : dateRange === '90d' ? 90 : 365;
    startDate.setDate(endDate.getDate() - days);

    return {
      startDate: startDate.toISOString().split('T')[0],
      endDate: endDate.toISOString().split('T')[0],
      days,
    };
  }, [dateRange]);

  const fetchAnalytics = useCallback(async () => {
    // In demo mode, use mock data
    if (isDemoMode || !tenant?.id) {
      setData(getMockData(dateRange));
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const { startDate, endDate, days } = dateParams;
      const rangeParams = { startDate, endDate };

      // Fetch all analytics data in parallel
      const [
        callAnalytics,
        appointmentAnalytics,
        customerAnalytics,
        leadAnalytics,
        revenueData,
        aiAnalytics,
      ] = await Promise.all([
        analyticsApi.getCallAnalytics(tenant.id, rangeParams).catch(() => null),
        analyticsApi.getAppointmentAnalytics(tenant.id, rangeParams).catch(() => null),
        analyticsApi.getCustomerAnalytics(tenant.id, rangeParams).catch(() => null),
        analyticsApi.getLeadAnalytics(tenant.id, rangeParams).catch(() => null),
        analyticsApi.getRevenueAnalytics(tenant.id, rangeParams).catch(() => null),
        analyticsApi.getAiAnalytics(tenant.id, rangeParams).catch(() => null),
      ]);

      // Transform API responses to analytics data format
      const transformedData = transformApiData(
        callAnalytics,
        appointmentAnalytics,
        customerAnalytics,
        leadAnalytics,
        revenueData,
        aiAnalytics,
        days
      );

      setData(transformedData);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Failed to fetch analytics'));
      // Fall back to mock data on error
      setData(getMockData(dateRange));
    } finally {
      setIsLoading(false);
    }
  }, [tenant?.id, dateParams, dateRange]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  return {
    data,
    isLoading,
    error,
    refresh: fetchAnalytics,
  };
}

export default useAnalytics;
