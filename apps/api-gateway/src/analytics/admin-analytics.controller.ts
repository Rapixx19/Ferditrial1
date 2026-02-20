import { Controller, Get, Query, UseGuards, SetMetadata } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Roles, UserRoles } from '../common/decorators/roles.decorator.js';
import { PrismaService } from '../database/prisma.service.js';
import { SKIP_TENANT_CHECK_KEY } from '../common/guards/tenant.guard.js';

// Decorator to skip tenant check for admin endpoints
const SkipTenantCheck = () => SetMetadata(SKIP_TENANT_CHECK_KEY, true);

interface TimeSeriesPoint {
  date: string;
  value: number;
}

interface PlatformAnalyticsOverview {
  callVolume: {
    total: number;
    trend: TimeSeriesPoint[];
    changePercent: number;
  };
  appointments: {
    total: number;
    trend: TimeSeriesPoint[];
    changePercent: number;
  };
  customers: {
    total: number;
    trend: TimeSeriesPoint[];
    changePercent: number;
  };
  messages: {
    total: number;
    trend: TimeSeriesPoint[];
    changePercent: number;
  };
}

interface TopTenant {
  tenantId: string;
  tenantName: string;
  metric: number;
  industry?: string;
}

interface PlatformAnalyticsDetails {
  topTenantsByCallVolume: TopTenant[];
  topTenantsByAppointments: TopTenant[];
  topTenantsByCustomers: TopTenant[];
  tenantGrowth: TimeSeriesPoint[];
  industryDistribution: { industry: string; count: number }[];
}

/**
 * Admin platform-wide analytics endpoints
 * For cross-tenant analytics and reporting
 */
@ApiTags('Admin - Analytics')
@Controller('admin/analytics')
@UseGuards(JwtAuthGuard)
@SkipTenantCheck()
export class AdminAnalyticsController {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Get platform-wide analytics overview
   */
  @Get('overview')
  @Roles(
    UserRoles.PLATFORM_OWNER,
    UserRoles.PLATFORM_ADMIN,
    UserRoles.ADMIN_OPERATIONS,
    UserRoles.ADMIN_FINANCE,
  )
  @ApiOperation({ summary: 'Get platform-wide analytics overview' })
  @ApiQuery({ name: 'days', required: false, type: Number, description: 'Number of days to analyze (default: 30)' })
  async getOverview(@Query('days') daysParam?: string): Promise<PlatformAnalyticsOverview> {
    const days = parseInt(daysParam || '30', 10);
    const now = new Date();
    const startDate = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
    const previousStartDate = new Date(startDate.getTime() - days * 24 * 60 * 60 * 1000);

    // Generate date range for trend data
    const dates: Date[] = [];
    for (let i = 0; i < days; i++) {
      dates.push(new Date(startDate.getTime() + i * 24 * 60 * 60 * 1000));
    }

    // Fetch all metrics in parallel
    const [
      callsCurrentPeriod,
      callsPreviousPeriod,
      appointmentsCurrentPeriod,
      appointmentsPreviousPeriod,
      customersCurrentPeriod,
      customersPreviousPeriod,
      messagesCurrentPeriod,
      messagesPreviousPeriod,
      callsByDay,
      appointmentsByDay,
      customersByDay,
      messagesByDay,
    ] = await Promise.all([
      // Call counts
      this.prisma.call.count({
        where: { createdAt: { gte: startDate } },
      }).catch(() => 0),
      this.prisma.call.count({
        where: { createdAt: { gte: previousStartDate, lt: startDate } },
      }).catch(() => 0),
      // Appointment counts
      this.prisma.appointment.count({
        where: { createdAt: { gte: startDate } },
      }).catch(() => 0),
      this.prisma.appointment.count({
        where: { createdAt: { gte: previousStartDate, lt: startDate } },
      }).catch(() => 0),
      // Customer counts
      this.prisma.customer.count({
        where: { createdAt: { gte: startDate } },
      }).catch(() => 0),
      this.prisma.customer.count({
        where: { createdAt: { gte: previousStartDate, lt: startDate } },
      }).catch(() => 0),
      // Message counts
      this.prisma.message.count({
        where: { createdAt: { gte: startDate } },
      }).catch(() => 0),
      this.prisma.message.count({
        where: { createdAt: { gte: previousStartDate, lt: startDate } },
      }).catch(() => 0),
      // Daily breakdowns for trends
      this.getCallsByDay(startDate, now),
      this.getAppointmentsByDay(startDate, now),
      this.getCustomersByDay(startDate, now),
      this.getMessagesByDay(startDate, now),
    ]);

    const calculateChangePercent = (current: number, previous: number): number => {
      if (previous === 0) return current > 0 ? 100 : 0;
      return Math.round(((current - previous) / previous) * 100);
    };

    return {
      callVolume: {
        total: callsCurrentPeriod,
        trend: this.fillTrend(dates, callsByDay),
        changePercent: calculateChangePercent(callsCurrentPeriod, callsPreviousPeriod),
      },
      appointments: {
        total: appointmentsCurrentPeriod,
        trend: this.fillTrend(dates, appointmentsByDay),
        changePercent: calculateChangePercent(appointmentsCurrentPeriod, appointmentsPreviousPeriod),
      },
      customers: {
        total: customersCurrentPeriod,
        trend: this.fillTrend(dates, customersByDay),
        changePercent: calculateChangePercent(customersCurrentPeriod, customersPreviousPeriod),
      },
      messages: {
        total: messagesCurrentPeriod,
        trend: this.fillTrend(dates, messagesByDay),
        changePercent: calculateChangePercent(messagesCurrentPeriod, messagesPreviousPeriod),
      },
    };
  }

  /**
   * Get detailed platform analytics
   */
  @Get('details')
  @Roles(
    UserRoles.PLATFORM_OWNER,
    UserRoles.PLATFORM_ADMIN,
    UserRoles.ADMIN_OPERATIONS,
  )
  @ApiOperation({ summary: 'Get detailed platform analytics' })
  @ApiQuery({ name: 'days', required: false, type: Number, description: 'Number of days to analyze (default: 30)' })
  async getDetails(@Query('days') daysParam?: string): Promise<PlatformAnalyticsDetails> {
    const days = parseInt(daysParam || '30', 10);
    const now = new Date();
    const startDate = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);

    const [
      topByCallVolume,
      topByAppointments,
      topByCustomers,
      tenantsByDay,
      industryData,
    ] = await Promise.all([
      // Top tenants by call volume
      this.prisma.call.groupBy({
        by: ['tenantId'],
        where: { createdAt: { gte: startDate } },
        _count: { id: true },
        orderBy: { _count: { id: 'desc' } },
        take: 10,
      }).catch(() => []),
      // Top tenants by appointments
      this.prisma.appointment.groupBy({
        by: ['tenantId'],
        where: { createdAt: { gte: startDate } },
        _count: { id: true },
        orderBy: { _count: { id: 'desc' } },
        take: 10,
      }).catch(() => []),
      // Top tenants by customers
      this.prisma.customer.groupBy({
        by: ['tenantId'],
        where: { createdAt: { gte: startDate } },
        _count: { id: true },
        orderBy: { _count: { id: 'desc' } },
        take: 10,
      }).catch(() => []),
      // Tenant growth by day
      this.getTenantsByDay(startDate, now),
      // Industry distribution
      this.prisma.tenant.groupBy({
        by: ['industryId'],
        where: { active: true },
        _count: { id: true },
      }),
    ]);

    // Get tenant names for top lists
    const tenantIds = new Set<string>();
    topByCallVolume.forEach((t) => tenantIds.add(t.tenantId));
    topByAppointments.forEach((t) => tenantIds.add(t.tenantId));
    topByCustomers.forEach((t) => tenantIds.add(t.tenantId));

    const tenants = await this.prisma.tenant.findMany({
      where: { id: { in: Array.from(tenantIds) } },
      select: { id: true, name: true, industryId: true },
    });
    const tenantMap = new Map(tenants.map((t) => [t.id, t]));

    // Generate date range for trend data
    const dates: Date[] = [];
    for (let i = 0; i < days; i++) {
      dates.push(new Date(startDate.getTime() + i * 24 * 60 * 60 * 1000));
    }

    return {
      topTenantsByCallVolume: topByCallVolume.map((t) => ({
        tenantId: t.tenantId,
        tenantName: tenantMap.get(t.tenantId)?.name || 'Unknown',
        metric: t._count.id,
        industry: tenantMap.get(t.tenantId)?.industryId || undefined,
      })),
      topTenantsByAppointments: topByAppointments.map((t) => ({
        tenantId: t.tenantId,
        tenantName: tenantMap.get(t.tenantId)?.name || 'Unknown',
        metric: t._count.id,
        industry: tenantMap.get(t.tenantId)?.industryId || undefined,
      })),
      topTenantsByCustomers: topByCustomers.map((t) => ({
        tenantId: t.tenantId,
        tenantName: tenantMap.get(t.tenantId)?.name || 'Unknown',
        metric: t._count.id,
        industry: tenantMap.get(t.tenantId)?.industryId || undefined,
      })),
      tenantGrowth: this.fillTrend(dates, tenantsByDay),
      industryDistribution: industryData.map((i) => ({
        industry: i.industryId || 'Not specified',
        count: i._count.id,
      })),
    };
  }

  // Helper methods for daily breakdowns
  private async getCallsByDay(startDate: Date, endDate: Date): Promise<Map<string, number>> {
    const results = await this.prisma.$queryRaw<{ date: Date; count: bigint }[]>`
      SELECT DATE("createdAt") as date, COUNT(*) as count
      FROM "CallLog"
      WHERE "createdAt" >= ${startDate} AND "createdAt" < ${endDate}
      GROUP BY DATE("createdAt")
    `.catch(() => []);
    return new Map(results.map((r) => [r.date.toISOString().split('T')[0], Number(r.count)]));
  }

  private async getAppointmentsByDay(startDate: Date, endDate: Date): Promise<Map<string, number>> {
    const results = await this.prisma.$queryRaw<{ date: Date; count: bigint }[]>`
      SELECT DATE("createdAt") as date, COUNT(*) as count
      FROM "Appointment"
      WHERE "createdAt" >= ${startDate} AND "createdAt" < ${endDate}
      GROUP BY DATE("createdAt")
    `.catch(() => []);
    return new Map(results.map((r) => [r.date.toISOString().split('T')[0], Number(r.count)]));
  }

  private async getCustomersByDay(startDate: Date, endDate: Date): Promise<Map<string, number>> {
    const results = await this.prisma.$queryRaw<{ date: Date; count: bigint }[]>`
      SELECT DATE("createdAt") as date, COUNT(*) as count
      FROM "Customer"
      WHERE "createdAt" >= ${startDate} AND "createdAt" < ${endDate}
      GROUP BY DATE("createdAt")
    `.catch(() => []);
    return new Map(results.map((r) => [r.date.toISOString().split('T')[0], Number(r.count)]));
  }

  private async getMessagesByDay(startDate: Date, endDate: Date): Promise<Map<string, number>> {
    const results = await this.prisma.$queryRaw<{ date: Date; count: bigint }[]>`
      SELECT DATE("createdAt") as date, COUNT(*) as count
      FROM "Message"
      WHERE "createdAt" >= ${startDate} AND "createdAt" < ${endDate}
      GROUP BY DATE("createdAt")
    `.catch(() => []);
    return new Map(results.map((r) => [r.date.toISOString().split('T')[0], Number(r.count)]));
  }

  private async getTenantsByDay(startDate: Date, endDate: Date): Promise<Map<string, number>> {
    const results = await this.prisma.$queryRaw<{ date: Date; count: bigint }[]>`
      SELECT DATE("createdAt") as date, COUNT(*) as count
      FROM "Tenant"
      WHERE "createdAt" >= ${startDate} AND "createdAt" < ${endDate}
      GROUP BY DATE("createdAt")
    `.catch(() => []);
    return new Map(results.map((r) => [r.date.toISOString().split('T')[0], Number(r.count)]));
  }

  private fillTrend(dates: Date[], dataMap: Map<string, number>): TimeSeriesPoint[] {
    return dates.map((d) => {
      const dateStr = d.toISOString().split('T')[0];
      return {
        date: dateStr,
        value: dataMap.get(dateStr) || 0,
      };
    });
  }
}
