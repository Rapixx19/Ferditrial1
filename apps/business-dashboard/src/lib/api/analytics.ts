/**
 * Analytics API endpoints
 *
 * Maps to backend analytics controller at /analytics/tenants/:tenantId/*
 */

import apiClient from './client';
import type { DashboardStats } from '@/types';

export interface DateRangeParams {
  startDate?: string;
  endDate?: string;
  [key: string]: string | undefined;
}

// Dashboard summary response from backend
export interface DashboardSummaryResponse {
  period: {
    startDate: string;
    endDate: string;
  };
  calls: {
    total: number;
    today: number;
    weekChange: number;
  };
  appointments: {
    total: number;
    upcoming: number;
    todayScheduled: number;
  };
  customers: {
    total: number;
    newThisWeek: number;
  };
  costs: {
    totalThisMonth: number;
    averagePerCall: number;
  };
  recentActivity: Array<{
    type: 'call' | 'appointment' | 'customer';
    id: string;
    description: string;
    timestamp: string;
  }>;
}

// Call analytics response from backend
export interface CallAnalyticsResponse {
  totalCalls: number;
  totalDurationSeconds: number;
  averageDurationSeconds: number;
  callsByDirection: { inbound: number; outbound: number };
  callsByOutcome: Record<string, number>;
  callsBySentiment: Record<string, number>;
  callsByIntent: Record<string, number>;
  callsByProvider: Record<string, number>;
  totalCost: number;
  dailyBreakdown: Array<{
    date: string;
    count: number;
    totalDuration: number;
    cost: number;
  }>;
}

// Appointment analytics response from backend
export interface AppointmentAnalyticsResponse {
  totalAppointments: number;
  appointmentsByStatus: Record<string, number>;
  noShowRate: number;
  cancellationRate: number;
  completionRate: number;
  averageAppointmentsPerDay: number;
  dailyBreakdown: Array<{
    date: string;
    scheduled: number;
    completed: number;
    cancelled: number;
    noShow: number;
  }>;
  popularServices: Array<{ serviceId: string; serviceName: string; count: number }>;
  popularStaff: Array<{ staffId: string; staffName: string; count: number }>;
}

// Customer analytics response from backend
export interface CustomerAnalyticsResponse {
  totalCustomers: number;
  newCustomersInPeriod: number;
  returningCustomers: number;
  customerGrowthRate: number;
  averageAppointmentsPerCustomer: number;
  dailyNewCustomers: Array<{ date: string; count: number }>;
  topCustomers: Array<{
    customerId: string;
    customerName: string;
    appointmentCount: number;
    totalSpent: number;
  }>;
}

// Lead analytics response
export interface LeadAnalyticsResponse {
  totalLeads: number;
  newLeads: number;
  convertedLeads: number;
  conversionRate: number;
  averageTimeToConvert: number | null;
  bySource: Record<string, number>;
  byStage: Array<{ stageId: string; stageName: string; count: number; value: number }>;
  trends: Array<{ date: string; new: number; converted: number; lost: number }>;
}

export const analyticsApi = {
  /**
   * Get dashboard summary (quick overview)
   * GET /analytics/tenants/:tenantId/dashboard
   */
  getDashboardSummary: (tenantId: string): Promise<DashboardSummaryResponse> =>
    apiClient.get(`/api/v1/analytics/tenants/${tenantId}/dashboard`),

  /**
   * Get dashboard overview stats (transformed to DashboardStats format)
   * This aggregates data from multiple endpoints for the dashboard
   */
  getDashboard: async (tenantId: string, dateRange?: DateRangeParams): Promise<DashboardStats> => {
    // Fetch dashboard summary, call analytics, customer analytics, and lead analytics in parallel
    const [summary, callAnalytics, customerAnalytics, leadAnalytics] = await Promise.all([
      analyticsApi.getDashboardSummary(tenantId),
      analyticsApi.getCallAnalytics(tenantId, dateRange).catch(() => null),
      analyticsApi.getCustomerAnalytics(tenantId, dateRange).catch(() => null),
      analyticsApi.getLeadAnalytics(tenantId, dateRange).catch(() => null),
    ]);

    // Transform backend response to DashboardStats format
    return {
      customers: {
        total: summary.customers.total,
        newThisMonth: summary.customers.newThisWeek,
        vipCount: customerAnalytics?.topCustomers?.length || 0,
      },
      appointments: {
        total: summary.appointments.total,
        todayCount: summary.appointments.todayScheduled,
        upcomingCount: summary.appointments.upcoming,
        completedThisMonth: 0, // Requires separate endpoint
      },
      calls: {
        totalCalls: callAnalytics?.totalCalls || summary.calls.total,
        totalDurationSeconds: callAnalytics?.totalDurationSeconds || 0,
        averageDurationSeconds: callAnalytics?.averageDurationSeconds || 0,
        callsByDirection: callAnalytics?.callsByDirection || { inbound: 0, outbound: 0 },
        callsByOutcome: callAnalytics?.callsByOutcome || {},
        callsByIntent: callAnalytics?.callsByIntent || {},
        totalCost: callAnalytics?.totalCost || summary.costs.totalThisMonth,
      },
      messages: {
        totalMessages: 0, // Would need separate endpoint
        messagesByChannel: { whatsapp: 0, sms: 0, email: 0 },
        messagesByDirection: { inbound: 0, outbound: 0 },
        messagesByStatus: {},
      },
      leads: {
        total: leadAnalytics?.totalLeads || 0,
        byStatus: leadAnalytics?.bySource || {},
        byStage: leadAnalytics?.byStage || [],
        bySource: leadAnalytics?.bySource || {},
        avgScore: 0,
        totalValue: 0,
        wonValue: 0,
        lostValue: 0,
        conversionRate: leadAnalytics?.conversionRate || 0,
      },
    };
  },

  /**
   * Get call analytics
   * GET /analytics/tenants/:tenantId/calls
   */
  getCallAnalytics: (
    tenantId: string,
    dateRange?: DateRangeParams,
  ): Promise<CallAnalyticsResponse> =>
    apiClient.get(`/api/v1/analytics/tenants/${tenantId}/calls`, dateRange),

  /**
   * Get appointment analytics
   * GET /analytics/tenants/:tenantId/appointments
   */
  getAppointmentAnalytics: (
    tenantId: string,
    dateRange?: DateRangeParams,
  ): Promise<AppointmentAnalyticsResponse> =>
    apiClient.get(`/api/v1/analytics/tenants/${tenantId}/appointments`, dateRange),

  /**
   * Get customer analytics
   * GET /analytics/tenants/:tenantId/customers
   */
  getCustomerAnalytics: (
    tenantId: string,
    dateRange?: DateRangeParams,
  ): Promise<CustomerAnalyticsResponse> =>
    apiClient.get(`/api/v1/analytics/tenants/${tenantId}/customers`, dateRange),

  /**
   * Get revenue analytics summary
   * GET /analytics/tenants/:tenantId/revenue
   */
  getRevenueAnalytics: (
    tenantId: string,
    dateRange?: DateRangeParams,
  ): Promise<{
    period: { startDate: string; endDate: string };
    totalRevenue: number;
    totalAppointments: number;
    averageTransactionValue: number;
    revenueGrowthRate: number;
    topServices: Array<{ serviceId: string; serviceName: string; revenue: number }>;
    topStaff: Array<{ staffId: string; staffName: string; revenue: number }>;
    dailyRevenue: Array<{ date: string; revenue: number }>;
  }> => apiClient.get(`/api/v1/analytics/tenants/${tenantId}/revenue`, dateRange),

  /**
   * Get lead analytics
   */
  getLeadAnalytics: (
    tenantId: string,
    dateRange?: DateRangeParams,
  ): Promise<LeadAnalyticsResponse> =>
    apiClient.get(`/api/v1/analytics/tenants/${tenantId}/leads`, dateRange),

  /**
   * Get AI performance analytics
   */
  getAiAnalytics: (
    tenantId: string,
    dateRange?: DateRangeParams,
  ): Promise<{
    totalInteractions: number;
    successfulResolutions: number;
    escalationRate: number;
    averageConfidence: number;
    intentDistribution: Record<string, number>;
    sentimentDistribution: Record<string, number>;
  }> => apiClient.get(`/api/v1/analytics/tenants/${tenantId}/ai`, dateRange),
};

export default analyticsApi;
