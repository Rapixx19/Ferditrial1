import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import { Prisma } from '@prisma/client';
import {
  CallAnalyticsResponse,
  AppointmentAnalyticsResponse,
  CustomerAnalyticsResponse,
  CostAnalyticsResponse,
  DashboardSummaryResponse,
  RevenuePeriod,
  RevenueByPeriodResponse,
  RevenueByServiceResponse,
  RevenueByStaffResponse,
  RevenueTrendsResponse,
  AverageTransactionValueResponse,
  RevenueAnalyticsSummaryResponse,
} from './dto/analytics.dto.js';

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Get call analytics for a tenant
   */
  async getCallAnalytics(
    tenantId: string,
    startDate?: Date,
    endDate?: Date,
  ): Promise<CallAnalyticsResponse> {
    const dateFilter = this.buildDateFilter(startDate, endDate);

    const calls = await this.prisma.call.findMany({
      where: {
        tenantId,
        ...(dateFilter && { createdAt: dateFilter }),
      },
      select: {
        id: true,
        direction: true,
        durationSeconds: true,
        outcome: true,
        sentiment: true,
        intent: true,
        voiceProvider: true,
        vapiCost: true,
        createdAt: true,
      },
    });

    const totalCalls = calls.length;
    const totalDurationSeconds = calls.reduce((sum, c) => sum + (c.durationSeconds || 0), 0);
    const averageDurationSeconds =
      totalCalls > 0 ? Math.round(totalDurationSeconds / totalCalls) : 0;

    const callsByDirection = {
      inbound: calls.filter((c) => c.direction === 'inbound').length,
      outbound: calls.filter((c) => c.direction === 'outbound').length,
    };

    const callsByOutcome = this.groupBy(calls, 'outcome');
    const callsBySentiment = this.groupBy(calls, 'sentiment');
    const callsByIntent = this.groupBy(calls, 'intent');
    const callsByProvider = this.groupBy(calls, 'voiceProvider');

    const totalCost = calls.reduce((sum, c) => sum + (c.vapiCost ? Number(c.vapiCost) : 0), 0);

    // Daily breakdown
    const dailyMap = new Map<string, { count: number; totalDuration: number; cost: number }>();
    calls.forEach((call) => {
      const date = call.createdAt.toISOString().split('T')[0];
      const existing = dailyMap.get(date) || { count: 0, totalDuration: 0, cost: 0 };
      dailyMap.set(date, {
        count: existing.count + 1,
        totalDuration: existing.totalDuration + (call.durationSeconds || 0),
        cost: existing.cost + (call.vapiCost ? Number(call.vapiCost) : 0),
      });
    });

    const dailyBreakdown = Array.from(dailyMap.entries())
      .map(([date, data]) => ({ date, ...data }))
      .sort((a, b) => a.date.localeCompare(b.date));

    return {
      totalCalls,
      totalDurationSeconds,
      averageDurationSeconds,
      callsByDirection,
      callsByOutcome,
      callsBySentiment,
      callsByIntent,
      callsByProvider,
      totalCost: Math.round(totalCost * 100) / 100,
      dailyBreakdown,
    };
  }

  /**
   * Get appointment analytics for a tenant
   */
  async getAppointmentAnalytics(
    tenantId: string,
    startDate?: Date,
    endDate?: Date,
  ): Promise<AppointmentAnalyticsResponse> {
    const dateFilter = this.buildDateFilter(startDate, endDate);

    const appointments = await this.prisma.appointment.findMany({
      where: {
        tenantId,
        ...(dateFilter && { createdAt: dateFilter }),
      },
      select: {
        id: true,
        status: true,
        serviceId: true,
        staffId: true,
        startTime: true,
        service: { select: { id: true, name: true } },
        staff: { select: { id: true, name: true } },
      },
    });

    const totalAppointments = appointments.length;
    const appointmentsByStatus = this.groupBy(appointments, 'status');

    const completed = appointmentsByStatus['completed'] || 0;
    const cancelled = appointmentsByStatus['cancelled'] || 0;
    const noShow = appointmentsByStatus['no_show'] || 0;

    const noShowRate =
      totalAppointments > 0 ? Math.round((noShow / totalAppointments) * 100) / 100 : 0;
    const cancellationRate =
      totalAppointments > 0 ? Math.round((cancelled / totalAppointments) * 100) / 100 : 0;
    const completionRate =
      totalAppointments > 0 ? Math.round((completed / totalAppointments) * 100) / 100 : 0;

    // Daily breakdown
    const dailyMap = new Map<
      string,
      { scheduled: number; completed: number; cancelled: number; noShow: number }
    >();
    appointments.forEach((appt) => {
      const date = appt.startTime.toISOString().split('T')[0];
      const existing = dailyMap.get(date) || {
        scheduled: 0,
        completed: 0,
        cancelled: 0,
        noShow: 0,
      };
      dailyMap.set(date, {
        scheduled: existing.scheduled + 1,
        completed: existing.completed + (appt.status === 'completed' ? 1 : 0),
        cancelled: existing.cancelled + (appt.status === 'cancelled' ? 1 : 0),
        noShow: existing.noShow + (appt.status === 'no_show' ? 1 : 0),
      });
    });

    const dailyBreakdown = Array.from(dailyMap.entries())
      .map(([date, data]) => ({ date, ...data }))
      .sort((a, b) => a.date.localeCompare(b.date));

    const daysInPeriod = dailyMap.size || 1;
    const averageAppointmentsPerDay = Math.round((totalAppointments / daysInPeriod) * 10) / 10;

    // Popular services
    const serviceMap = new Map<string, { name: string; count: number }>();
    appointments.forEach((appt) => {
      if (appt.serviceId && appt.service) {
        const existing = serviceMap.get(appt.serviceId) || { name: appt.service.name, count: 0 };
        serviceMap.set(appt.serviceId, { name: existing.name, count: existing.count + 1 });
      }
    });
    const popularServices = Array.from(serviceMap.entries())
      .map(([serviceId, data]) => ({ serviceId, serviceName: data.name, count: data.count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    // Popular staff
    const staffMap = new Map<string, { name: string; count: number }>();
    appointments.forEach((appt) => {
      if (appt.staffId && appt.staff) {
        const existing = staffMap.get(appt.staffId) || { name: appt.staff.name, count: 0 };
        staffMap.set(appt.staffId, { name: existing.name, count: existing.count + 1 });
      }
    });
    const popularStaff = Array.from(staffMap.entries())
      .map(([staffId, data]) => ({ staffId, staffName: data.name, count: data.count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    return {
      totalAppointments,
      appointmentsByStatus,
      noShowRate,
      cancellationRate,
      completionRate,
      averageAppointmentsPerDay,
      dailyBreakdown,
      popularServices,
      popularStaff,
    };
  }

  /**
   * Get customer analytics for a tenant
   */
  async getCustomerAnalytics(
    tenantId: string,
    startDate?: Date,
    endDate?: Date,
  ): Promise<CustomerAnalyticsResponse> {
    const dateFilter = this.buildDateFilter(startDate, endDate);

    // Total customers
    const totalCustomers = await this.prisma.customer.count({
      where: { tenantId },
    });

    // New customers in period
    const newCustomers = await this.prisma.customer.findMany({
      where: {
        tenantId,
        ...(dateFilter && { createdAt: dateFilter }),
      },
      select: {
        id: true,
        createdAt: true,
      },
    });

    const newCustomersInPeriod = newCustomers.length;

    // Customers with multiple appointments (returning)
    const customersWithAppointments = await this.prisma.customer.findMany({
      where: { tenantId },
      select: {
        id: true,
        name: true,
        _count: { select: { appointments: true } },
        appointments: {
          select: { price: true },
          where: dateFilter ? { createdAt: dateFilter } : undefined,
        },
      },
    });

    const returningCustomers = customersWithAppointments.filter(
      (c) => c._count.appointments > 1,
    ).length;
    const totalAppointments = customersWithAppointments.reduce(
      (sum, c) => sum + c._count.appointments,
      0,
    );
    const averageAppointmentsPerCustomer =
      totalCustomers > 0 ? Math.round((totalAppointments / totalCustomers) * 10) / 10 : 0;

    // Growth rate (comparing new customers in period to previous period)
    let customerGrowthRate = 0;
    if (startDate && endDate) {
      const periodLength = endDate.getTime() - startDate.getTime();
      const previousStart = new Date(startDate.getTime() - periodLength);
      const previousEnd = new Date(startDate.getTime());

      const previousNewCustomers = await this.prisma.customer.count({
        where: {
          tenantId,
          createdAt: { gte: previousStart, lte: previousEnd },
        },
      });

      if (previousNewCustomers > 0) {
        customerGrowthRate =
          Math.round(((newCustomersInPeriod - previousNewCustomers) / previousNewCustomers) * 100) /
          100;
      }
    }

    // Daily new customers
    const dailyMap = new Map<string, number>();
    newCustomers.forEach((customer) => {
      const date = customer.createdAt.toISOString().split('T')[0];
      dailyMap.set(date, (dailyMap.get(date) || 0) + 1);
    });
    const dailyNewCustomers = Array.from(dailyMap.entries())
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => a.date.localeCompare(b.date));

    // Top customers by appointments
    const topCustomers = customersWithAppointments
      .map((c) => ({
        customerId: c.id,
        customerName: c.name,
        appointmentCount: c._count.appointments,
        totalSpent: c.appointments.reduce((sum, a) => sum + (a.price ? Number(a.price) : 0), 0),
      }))
      .sort((a, b) => b.appointmentCount - a.appointmentCount)
      .slice(0, 10);

    return {
      totalCustomers,
      newCustomersInPeriod,
      returningCustomers,
      customerGrowthRate,
      averageAppointmentsPerCustomer,
      dailyNewCustomers,
      topCustomers,
    };
  }

  /**
   * Get cost analytics for a tenant (Vapi costs)
   */
  async getCostAnalytics(
    tenantId: string,
    startDate?: Date,
    endDate?: Date,
  ): Promise<CostAnalyticsResponse> {
    const dateFilter = this.buildDateFilter(startDate, endDate);

    const calls = await this.prisma.call.findMany({
      where: {
        tenantId,
        vapiCost: { not: null },
        ...(dateFilter && { createdAt: dateFilter }),
      },
      select: {
        vapiCost: true,
        outcome: true,
        createdAt: true,
      },
    });

    const totalVapiCost = calls.reduce((sum, c) => sum + (c.vapiCost ? Number(c.vapiCost) : 0), 0);
    const averageCostPerCall =
      calls.length > 0 ? Math.round((totalVapiCost / calls.length) * 100) / 100 : 0;

    // Cost by day
    const dailyMap = new Map<string, { cost: number; callCount: number }>();
    calls.forEach((call) => {
      const date = call.createdAt.toISOString().split('T')[0];
      const existing = dailyMap.get(date) || { cost: 0, callCount: 0 };
      dailyMap.set(date, {
        cost: existing.cost + (call.vapiCost ? Number(call.vapiCost) : 0),
        callCount: existing.callCount + 1,
      });
    });
    const costByDay = Array.from(dailyMap.entries())
      .map(([date, data]) => ({
        date,
        cost: Math.round(data.cost * 100) / 100,
        callCount: data.callCount,
      }))
      .sort((a, b) => a.date.localeCompare(b.date));

    // Cost by outcome
    const costByOutcome: Record<string, number> = {};
    calls.forEach((call) => {
      const outcome = call.outcome || 'unknown';
      costByOutcome[outcome] =
        (costByOutcome[outcome] || 0) + (call.vapiCost ? Number(call.vapiCost) : 0);
    });
    Object.keys(costByOutcome).forEach((key) => {
      costByOutcome[key] = Math.round(costByOutcome[key] * 100) / 100;
    });

    // Estimate monthly cost based on daily average
    const daysInPeriod = dailyMap.size || 1;
    const dailyAverage = totalVapiCost / daysInPeriod;
    const estimatedMonthlyCost = Math.round(dailyAverage * 30 * 100) / 100;

    return {
      totalVapiCost: Math.round(totalVapiCost * 100) / 100,
      averageCostPerCall,
      costByDay,
      costByOutcome,
      estimatedMonthlyCost,
    };
  }

  /**
   * Get dashboard summary for a tenant
   */
  async getDashboardSummary(tenantId: string): Promise<DashboardSummaryResponse> {
    const now = new Date();
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date(now);
    todayEnd.setHours(23, 59, 59, 999);

    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const twoWeeksAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    // Call stats
    const [totalCalls, todayCalls, thisWeekCalls, lastWeekCalls] = await Promise.all([
      this.prisma.call.count({ where: { tenantId } }),
      this.prisma.call.count({
        where: { tenantId, createdAt: { gte: todayStart, lte: todayEnd } },
      }),
      this.prisma.call.count({ where: { tenantId, createdAt: { gte: weekAgo } } }),
      this.prisma.call.count({ where: { tenantId, createdAt: { gte: twoWeeksAgo, lt: weekAgo } } }),
    ]);
    const weekChange =
      lastWeekCalls > 0 ? Math.round(((thisWeekCalls - lastWeekCalls) / lastWeekCalls) * 100) : 0;

    // Appointment stats
    const [totalAppointments, upcomingAppointments, todayAppointments] = await Promise.all([
      this.prisma.appointment.count({ where: { tenantId } }),
      this.prisma.appointment.count({
        where: { tenantId, startTime: { gte: now }, status: { in: ['scheduled', 'confirmed'] } },
      }),
      this.prisma.appointment.count({
        where: { tenantId, startTime: { gte: todayStart, lte: todayEnd } },
      }),
    ]);

    // Customer stats
    const [totalCustomers, newCustomersThisWeek] = await Promise.all([
      this.prisma.customer.count({ where: { tenantId } }),
      this.prisma.customer.count({ where: { tenantId, createdAt: { gte: weekAgo } } }),
    ]);

    // Cost stats
    const monthCosts = await this.prisma.call.aggregate({
      where: { tenantId, createdAt: { gte: monthStart }, vapiCost: { not: null } },
      _sum: { vapiCost: true },
      _count: true,
    });
    const totalThisMonth = monthCosts._sum.vapiCost ? Number(monthCosts._sum.vapiCost) : 0;
    const averagePerCall = monthCosts._count > 0 ? totalThisMonth / monthCosts._count : 0;

    // Recent activity
    const [recentCalls, recentAppointments, recentCustomers] = await Promise.all([
      this.prisma.call.findMany({
        where: { tenantId },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: { id: true, phoneNumber: true, intent: true, createdAt: true },
      }),
      this.prisma.appointment.findMany({
        where: { tenantId },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: { id: true, status: true, startTime: true, createdAt: true },
      }),
      this.prisma.customer.findMany({
        where: { tenantId },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: { id: true, name: true, createdAt: true },
      }),
    ]);

    const recentActivity = [
      ...recentCalls.map((c) => ({
        type: 'call' as const,
        id: c.id,
        description: `Call from ${c.phoneNumber || 'Unknown'} - ${c.intent || 'General'}`,
        timestamp: c.createdAt,
      })),
      ...recentAppointments.map((a) => ({
        type: 'appointment' as const,
        id: a.id,
        description: `Appointment ${a.status} for ${a.startTime.toLocaleDateString()}`,
        timestamp: a.createdAt,
      })),
      ...recentCustomers.map((c) => ({
        type: 'customer' as const,
        id: c.id,
        description: `New customer: ${c.name}`,
        timestamp: c.createdAt,
      })),
    ]
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, 10);

    return {
      period: {
        startDate: weekAgo.toISOString().split('T')[0],
        endDate: now.toISOString().split('T')[0],
      },
      calls: {
        total: totalCalls,
        today: todayCalls,
        weekChange,
      },
      appointments: {
        total: totalAppointments,
        upcoming: upcomingAppointments,
        todayScheduled: todayAppointments,
      },
      customers: {
        total: totalCustomers,
        newThisWeek: newCustomersThisWeek,
      },
      costs: {
        totalThisMonth: Math.round(totalThisMonth * 100) / 100,
        averagePerCall: Math.round(averagePerCall * 100) / 100,
      },
      recentActivity,
    };
  }

  // ============================================================================
  // REVENUE ANALYTICS
  // ============================================================================

  /**
   * Get revenue by period (daily, weekly, monthly)
   */
  async getRevenueByPeriod(
    tenantId: string,
    period: RevenuePeriod = 'daily',
    startDate?: Date,
    endDate?: Date,
  ): Promise<RevenueByPeriodResponse> {
    const dateFilter = this.buildDateFilter(startDate, endDate);

    // Get completed appointments with prices
    const appointments = await this.prisma.appointment.findMany({
      where: {
        tenantId,
        status: 'completed',
        price: { not: null },
        ...(dateFilter && { createdAt: dateFilter }),
      },
      select: {
        id: true,
        price: true,
        createdAt: true,
      },
    });

    // Group by period
    const periodMap = new Map<string, { revenue: number; count: number }>();

    appointments.forEach((appt) => {
      const periodKey = this.getPeriodKey(appt.createdAt, period);
      const existing = periodMap.get(periodKey) || { revenue: 0, count: 0 };
      periodMap.set(periodKey, {
        revenue: existing.revenue + (appt.price ? Number(appt.price) : 0),
        count: existing.count + 1,
      });
    });

    const totalRevenue = appointments.reduce((sum, a) => sum + (a.price ? Number(a.price) : 0), 0);

    const breakdown = Array.from(periodMap.entries())
      .map(([periodStart, data]) => ({
        periodStart,
        periodEnd: this.getPeriodEnd(new Date(periodStart), period),
        revenue: Math.round(data.revenue * 100) / 100,
        appointmentCount: data.count,
        averageTransactionValue:
          data.count > 0 ? Math.round((data.revenue / data.count) * 100) / 100 : 0,
      }))
      .sort((a, b) => a.periodStart.localeCompare(b.periodStart));

    return {
      period,
      totalRevenue: Math.round(totalRevenue * 100) / 100,
      periodCount: breakdown.length,
      breakdown,
    };
  }

  /**
   * Get revenue breakdown by service
   */
  async getRevenueByService(
    tenantId: string,
    startDate?: Date,
    endDate?: Date,
  ): Promise<RevenueByServiceResponse> {
    const dateFilter = this.buildDateFilter(startDate, endDate);

    const appointments = await this.prisma.appointment.findMany({
      where: {
        tenantId,
        status: 'completed',
        price: { not: null },
        serviceId: { not: null },
        ...(dateFilter && { createdAt: dateFilter }),
      },
      select: {
        id: true,
        price: true,
        serviceId: true,
        service: { select: { id: true, name: true } },
      },
    });

    const totalRevenue = appointments.reduce((sum, a) => sum + (a.price ? Number(a.price) : 0), 0);

    // Group by service
    const serviceMap = new Map<string, { name: string; revenue: number; count: number }>();

    appointments.forEach((appt) => {
      if (appt.serviceId && appt.service) {
        const existing = serviceMap.get(appt.serviceId) || {
          name: appt.service.name,
          revenue: 0,
          count: 0,
        };
        serviceMap.set(appt.serviceId, {
          name: existing.name,
          revenue: existing.revenue + (appt.price ? Number(appt.price) : 0),
          count: existing.count + 1,
        });
      }
    });

    const services = Array.from(serviceMap.entries())
      .map(([serviceId, data]) => ({
        serviceId,
        serviceName: data.name,
        revenue: Math.round(data.revenue * 100) / 100,
        appointmentCount: data.count,
        averagePrice: data.count > 0 ? Math.round((data.revenue / data.count) * 100) / 100 : 0,
        percentageOfTotal:
          totalRevenue > 0 ? Math.round((data.revenue / totalRevenue) * 10000) / 100 : 0,
      }))
      .sort((a, b) => b.revenue - a.revenue);

    return {
      totalRevenue: Math.round(totalRevenue * 100) / 100,
      serviceCount: services.length,
      services,
    };
  }

  /**
   * Get revenue breakdown by staff member
   */
  async getRevenueByStaff(
    tenantId: string,
    startDate?: Date,
    endDate?: Date,
  ): Promise<RevenueByStaffResponse> {
    const dateFilter = this.buildDateFilter(startDate, endDate);

    const appointments = await this.prisma.appointment.findMany({
      where: {
        tenantId,
        status: 'completed',
        price: { not: null },
        staffId: { not: null },
        ...(dateFilter && { createdAt: dateFilter }),
      },
      select: {
        id: true,
        price: true,
        staffId: true,
        staff: { select: { id: true, name: true } },
      },
    });

    const totalRevenue = appointments.reduce((sum, a) => sum + (a.price ? Number(a.price) : 0), 0);

    // Group by staff
    const staffMap = new Map<string, { name: string; revenue: number; count: number }>();

    appointments.forEach((appt) => {
      if (appt.staffId && appt.staff) {
        const existing = staffMap.get(appt.staffId) || {
          name: appt.staff.name,
          revenue: 0,
          count: 0,
        };
        staffMap.set(appt.staffId, {
          name: existing.name,
          revenue: existing.revenue + (appt.price ? Number(appt.price) : 0),
          count: existing.count + 1,
        });
      }
    });

    const staff = Array.from(staffMap.entries())
      .map(([staffId, data]) => ({
        staffId,
        staffName: data.name,
        revenue: Math.round(data.revenue * 100) / 100,
        appointmentCount: data.count,
        averagePrice: data.count > 0 ? Math.round((data.revenue / data.count) * 100) / 100 : 0,
        percentageOfTotal:
          totalRevenue > 0 ? Math.round((data.revenue / totalRevenue) * 10000) / 100 : 0,
      }))
      .sort((a, b) => b.revenue - a.revenue);

    return {
      totalRevenue: Math.round(totalRevenue * 100) / 100,
      staffCount: staff.length,
      staff,
    };
  }

  /**
   * Get revenue trends over time with comparison to previous period
   */
  async getRevenueTrends(
    tenantId: string,
    startDate?: Date,
    endDate?: Date,
  ): Promise<RevenueTrendsResponse> {
    const now = new Date();
    const effectiveEndDate = endDate || now;
    const effectiveStartDate = startDate || new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000); // Default 30 days
    const periodLength = effectiveEndDate.getTime() - effectiveStartDate.getTime();

    // Previous period for comparison
    const previousStartDate = new Date(effectiveStartDate.getTime() - periodLength);
    const previousEndDate = new Date(effectiveStartDate.getTime());

    // Current period appointments
    const currentAppointments = await this.prisma.appointment.findMany({
      where: {
        tenantId,
        status: 'completed',
        price: { not: null },
        createdAt: { gte: effectiveStartDate, lte: effectiveEndDate },
      },
      select: {
        price: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'asc' },
    });

    // Previous period appointments
    const previousAppointments = await this.prisma.appointment.findMany({
      where: {
        tenantId,
        status: 'completed',
        price: { not: null },
        createdAt: { gte: previousStartDate, lte: previousEndDate },
      },
      select: {
        price: true,
      },
    });

    const currentPeriodRevenue = currentAppointments.reduce(
      (sum, a) => sum + (a.price ? Number(a.price) : 0),
      0,
    );
    const previousPeriodRevenue = previousAppointments.reduce(
      (sum, a) => sum + (a.price ? Number(a.price) : 0),
      0,
    );

    const growthAmount = currentPeriodRevenue - previousPeriodRevenue;
    const growthRate =
      previousPeriodRevenue > 0
        ? Math.round((growthAmount / previousPeriodRevenue) * 10000) / 100
        : 0;

    let trend: 'up' | 'down' | 'stable' = 'stable';
    if (growthRate > 5) trend = 'up';
    else if (growthRate < -5) trend = 'down';

    // Daily trend data with cumulative
    const dailyMap = new Map<string, number>();
    currentAppointments.forEach((appt) => {
      const date = appt.createdAt.toISOString().split('T')[0];
      dailyMap.set(date, (dailyMap.get(date) || 0) + (appt.price ? Number(appt.price) : 0));
    });

    let cumulative = 0;
    const trendData = Array.from(dailyMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([date, revenue]) => {
        cumulative += revenue;
        return {
          date,
          revenue: Math.round(revenue * 100) / 100,
          cumulativeRevenue: Math.round(cumulative * 100) / 100,
        };
      });

    // Project monthly revenue based on daily average
    const daysInPeriod = dailyMap.size || 1;
    const dailyAverage = currentPeriodRevenue / daysInPeriod;
    const projectedMonthlyRevenue = Math.round(dailyAverage * 30 * 100) / 100;

    return {
      currentPeriodRevenue: Math.round(currentPeriodRevenue * 100) / 100,
      previousPeriodRevenue: Math.round(previousPeriodRevenue * 100) / 100,
      growthRate,
      growthAmount: Math.round(growthAmount * 100) / 100,
      trend,
      trendData,
      projectedMonthlyRevenue,
    };
  }

  /**
   * Get average transaction value analytics
   */
  async getAverageTransactionValue(
    tenantId: string,
    startDate?: Date,
    endDate?: Date,
  ): Promise<AverageTransactionValueResponse> {
    const dateFilter = this.buildDateFilter(startDate, endDate);

    const appointments = await this.prisma.appointment.findMany({
      where: {
        tenantId,
        status: 'completed',
        price: { not: null },
        ...(dateFilter && { createdAt: dateFilter }),
      },
      select: {
        id: true,
        price: true,
        createdAt: true,
        serviceId: true,
        service: { select: { id: true, name: true } },
      },
    });

    const totalRevenue = appointments.reduce((sum, a) => sum + (a.price ? Number(a.price) : 0), 0);
    const totalTransactions = appointments.length;
    const overallAverage =
      totalTransactions > 0 ? Math.round((totalRevenue / totalTransactions) * 100) / 100 : 0;

    // Average by service
    const serviceMap = new Map<string, { name: string; total: number; count: number }>();
    appointments.forEach((appt) => {
      if (appt.serviceId && appt.service) {
        const existing = serviceMap.get(appt.serviceId) || {
          name: appt.service.name,
          total: 0,
          count: 0,
        };
        serviceMap.set(appt.serviceId, {
          name: existing.name,
          total: existing.total + (appt.price ? Number(appt.price) : 0),
          count: existing.count + 1,
        });
      }
    });

    const byService = Array.from(serviceMap.entries())
      .map(([serviceId, data]) => ({
        serviceId,
        serviceName: data.name,
        averageValue: data.count > 0 ? Math.round((data.total / data.count) * 100) / 100 : 0,
        transactionCount: data.count,
      }))
      .sort((a, b) => b.averageValue - a.averageValue);

    // Average by day
    const dailyMap = new Map<string, { total: number; count: number }>();
    appointments.forEach((appt) => {
      const date = appt.createdAt.toISOString().split('T')[0];
      const existing = dailyMap.get(date) || { total: 0, count: 0 };
      dailyMap.set(date, {
        total: existing.total + (appt.price ? Number(appt.price) : 0),
        count: existing.count + 1,
      });
    });

    const byPeriod = Array.from(dailyMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([date, data]) => ({
        date,
        averageValue: data.count > 0 ? Math.round((data.total / data.count) * 100) / 100 : 0,
        transactionCount: data.count,
      }));

    // Price distribution
    const distribution = {
      under50: 0,
      from50to100: 0,
      from100to200: 0,
      from200to500: 0,
      over500: 0,
    };

    appointments.forEach((appt) => {
      const price = appt.price ? Number(appt.price) : 0;
      if (price < 50) distribution.under50++;
      else if (price < 100) distribution.from50to100++;
      else if (price < 200) distribution.from100to200++;
      else if (price < 500) distribution.from200to500++;
      else distribution.over500++;
    });

    return {
      overallAverage,
      totalTransactions,
      totalRevenue: Math.round(totalRevenue * 100) / 100,
      byService,
      byPeriod,
      distribution,
    };
  }

  /**
   * Get comprehensive revenue analytics summary
   */
  async getRevenueAnalyticsSummary(
    tenantId: string,
    startDate?: Date,
    endDate?: Date,
  ): Promise<RevenueAnalyticsSummaryResponse> {
    const now = new Date();
    const effectiveEndDate = endDate || now;
    const effectiveStartDate = startDate || new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const periodLength = effectiveEndDate.getTime() - effectiveStartDate.getTime();

    // Previous period for growth calculation
    const previousStartDate = new Date(effectiveStartDate.getTime() - periodLength);
    const previousEndDate = new Date(effectiveStartDate.getTime());

    const appointments = await this.prisma.appointment.findMany({
      where: {
        tenantId,
        status: 'completed',
        price: { not: null },
        createdAt: { gte: effectiveStartDate, lte: effectiveEndDate },
      },
      select: {
        id: true,
        price: true,
        createdAt: true,
        serviceId: true,
        staffId: true,
        service: { select: { id: true, name: true } },
        staff: { select: { id: true, name: true } },
      },
    });

    const previousAppointments = await this.prisma.appointment.findMany({
      where: {
        tenantId,
        status: 'completed',
        price: { not: null },
        createdAt: { gte: previousStartDate, lte: previousEndDate },
      },
      select: {
        price: true,
      },
    });

    const totalRevenue = appointments.reduce((sum, a) => sum + (a.price ? Number(a.price) : 0), 0);
    const previousRevenue = previousAppointments.reduce(
      (sum, a) => sum + (a.price ? Number(a.price) : 0),
      0,
    );
    const revenueGrowthRate =
      previousRevenue > 0
        ? Math.round(((totalRevenue - previousRevenue) / previousRevenue) * 10000) / 100
        : 0;
    const totalAppointments = appointments.length;
    const averageTransactionValue =
      totalAppointments > 0 ? Math.round((totalRevenue / totalAppointments) * 100) / 100 : 0;

    // Top services
    const serviceMap = new Map<string, { name: string; revenue: number }>();
    appointments.forEach((appt) => {
      if (appt.serviceId && appt.service) {
        const existing = serviceMap.get(appt.serviceId) || { name: appt.service.name, revenue: 0 };
        serviceMap.set(appt.serviceId, {
          name: existing.name,
          revenue: existing.revenue + (appt.price ? Number(appt.price) : 0),
        });
      }
    });

    const topServices = Array.from(serviceMap.entries())
      .map(([serviceId, data]) => ({
        serviceId,
        serviceName: data.name,
        revenue: Math.round(data.revenue * 100) / 100,
      }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    // Top staff
    const staffMap = new Map<string, { name: string; revenue: number }>();
    appointments.forEach((appt) => {
      if (appt.staffId && appt.staff) {
        const existing = staffMap.get(appt.staffId) || { name: appt.staff.name, revenue: 0 };
        staffMap.set(appt.staffId, {
          name: existing.name,
          revenue: existing.revenue + (appt.price ? Number(appt.price) : 0),
        });
      }
    });

    const topStaff = Array.from(staffMap.entries())
      .map(([staffId, data]) => ({
        staffId,
        staffName: data.name,
        revenue: Math.round(data.revenue * 100) / 100,
      }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    // Daily revenue
    const dailyMap = new Map<string, number>();
    appointments.forEach((appt) => {
      const date = appt.createdAt.toISOString().split('T')[0];
      dailyMap.set(date, (dailyMap.get(date) || 0) + (appt.price ? Number(appt.price) : 0));
    });

    const dailyRevenue = Array.from(dailyMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([date, revenue]) => ({
        date,
        revenue: Math.round(revenue * 100) / 100,
      }));

    return {
      period: {
        startDate: effectiveStartDate.toISOString().split('T')[0],
        endDate: effectiveEndDate.toISOString().split('T')[0],
      },
      totalRevenue: Math.round(totalRevenue * 100) / 100,
      totalAppointments,
      averageTransactionValue,
      revenueGrowthRate,
      topServices,
      topStaff,
      dailyRevenue,
    };
  }

  // ============================================================================
  // PRIVATE HELPERS
  // ============================================================================

  private buildDateFilter(startDate?: Date, endDate?: Date): Prisma.DateTimeFilter | undefined {
    if (!startDate && !endDate) return undefined;

    const filter: Prisma.DateTimeFilter = {};
    if (startDate) filter.gte = startDate;
    if (endDate) filter.lte = endDate;
    return filter;
  }

  private groupBy<T extends Record<string, unknown>>(
    items: T[],
    key: keyof T,
  ): Record<string, number> {
    const result: Record<string, number> = {};
    items.forEach((item) => {
      const value = String(item[key] || 'unknown');
      result[value] = (result[value] || 0) + 1;
    });
    return result;
  }

  /**
   * Get period key for grouping (daily, weekly, monthly)
   */
  private getPeriodKey(date: Date, period: RevenuePeriod): string {
    const d = new Date(date);
    switch (period) {
      case 'daily':
        return d.toISOString().split('T')[0];
      case 'weekly': {
        // Get the Monday of the week
        const day = d.getDay();
        const diff = d.getDate() - day + (day === 0 ? -6 : 1);
        const monday = new Date(d);
        monday.setDate(diff);
        return monday.toISOString().split('T')[0];
      }
      case 'monthly':
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
      default:
        return d.toISOString().split('T')[0];
    }
  }

  /**
   * Get period end date string
   */
  private getPeriodEnd(periodStart: Date, period: RevenuePeriod): string {
    const d = new Date(periodStart);
    switch (period) {
      case 'daily':
        return d.toISOString().split('T')[0];
      case 'weekly': {
        d.setDate(d.getDate() + 6);
        return d.toISOString().split('T')[0];
      }
      case 'monthly': {
        d.setMonth(d.getMonth() + 1);
        d.setDate(0); // Last day of the month
        return d.toISOString().split('T')[0];
      }
      default:
        return d.toISOString().split('T')[0];
    }
  }
}
