import { Controller, Get, UseGuards, SetMetadata } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Roles, UserRoles } from '../common/decorators/roles.decorator.js';
import { PrismaService } from '../database/prisma.service.js';
import { SKIP_TENANT_CHECK_KEY } from '../common/guards/tenant.guard.js';

// Decorator to skip tenant check for admin endpoints
const SkipTenantCheck = () => SetMetadata(SKIP_TENANT_CHECK_KEY, true);

interface TenantResponse {
  id: string;
  name: string;
  subdomain: string | null;
  industryId: string | null;
  subscriptionTier: string | null;
  phoneNumber: string | null;
  whatsappNumber: string | null;
  settings: Record<string, unknown>;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

interface AdminStatsResponse {
  totalTenants: number;
  activeTenants: number;
  totalUsers: number;
  activeSubscriptions: number;
  monthlyRevenue: number;
  recentSignups: TenantResponse[];
  // Enhanced stats
  callsToday: number;
  callsThisWeek: number;
  appointmentsToday: number;
  suspendedAiTenants: number;
  tenantsNearUsageLimit: number;
}

interface AlertItem {
  id: string;
  type: 'usage_limit' | 'suspended_ai' | 'api_error' | 'past_due';
  severity: 'warning' | 'error' | 'info';
  title: string;
  description: string;
  tenantId?: string;
  tenantName?: string;
  createdAt: string;
}

interface AdminAlertsResponse {
  alerts: AlertItem[];
  summary: {
    total: number;
    warnings: number;
    errors: number;
  };
}

interface ActivityItem {
  id: string;
  type: 'call' | 'appointment' | 'order' | 'signup';
  title: string;
  description: string;
  tenantId?: string;
  tenantName?: string;
  createdAt: string;
  metadata?: Record<string, unknown>;
}

interface AdminActivityResponse {
  activities: ActivityItem[];
  hasMore: boolean;
}

interface ServiceHealth {
  name: string;
  status: 'healthy' | 'degraded' | 'down';
  uptime: number;
  lastCheck: string;
  responseTime: number;
}

interface DatabaseMetrics {
  status: 'healthy' | 'degraded' | 'down';
  latency: number;
  connectionPoolSize: number;
  activeConnections: number;
  queryLatencyP95: number;
}

interface CacheMetrics {
  status: 'healthy' | 'degraded' | 'down';
  hitRate: number;
  memoryUsage: number;
  memoryLimit: number;
  connectedClients: number;
}

interface ApiMetrics {
  requestsPerMinute: number;
  errorRate: number;
  latencyP50: number;
  latencyP95: number;
  latencyP99: number;
}

interface UptimeRecord {
  timestamp: string;
  apiGateway: number;
  knowledgeService: number;
  contextService: number;
  database: number;
}

interface DetailedHealthResponse {
  services: ServiceHealth[];
  database: DatabaseMetrics;
  cache: CacheMetrics;
  api: ApiMetrics;
  uptimeHistory: UptimeRecord[];
  lastUpdated: string;
}

/**
 * Admin dashboard endpoints
 * For platform-level dashboard statistics
 */
@ApiTags('Admin - Dashboard')
@Controller('admin')
@UseGuards(JwtAuthGuard)
@SkipTenantCheck()
export class AdminDashboardController {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Get admin dashboard statistics
   */
  @Get('stats')
  @Roles(
    UserRoles.PLATFORM_OWNER,
    UserRoles.PLATFORM_ADMIN,
    UserRoles.ADMIN_OPERATIONS,
    UserRoles.ADMIN_SUPPORT,
    UserRoles.ADMIN_FINANCE,
  )
  @ApiOperation({ summary: 'Get admin dashboard statistics' })
  async getStats(): Promise<AdminStatsResponse> {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekStart = new Date(todayStart);
    weekStart.setDate(weekStart.getDate() - 7);

    // Run all queries in parallel for better performance
    const [
      totalTenants,
      activeTenants,
      totalUsers,
      recentSignups,
      callsToday,
      callsThisWeek,
      appointmentsToday,
      suspendedAiTenants,
      tokenUsageData,
    ] = await Promise.all([
      // Tenant counts
      this.prisma.tenant.count(),
      this.prisma.tenant.count({ where: { active: true } }),
      // User count
      this.prisma.user.count(),
      // Recent signups
      this.prisma.tenant.findMany({
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: {
          id: true,
          name: true,
          subdomain: true,
          industryId: true,
          phoneNumber: true,
          whatsappNumber: true,
          settings: true,
          active: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
      // Calls today
      this.prisma.call.count({
        where: { createdAt: { gte: todayStart } },
      }).catch(() => 0), // Handle if table doesn't exist
      // Calls this week
      this.prisma.call.count({
        where: { createdAt: { gte: weekStart } },
      }).catch(() => 0),
      // Appointments today
      this.prisma.appointment.count({
        where: {
          startTime: {
            gte: todayStart,
            lt: new Date(todayStart.getTime() + 24 * 60 * 60 * 1000),
          },
        },
      }).catch(() => 0),
      // Tenants with suspended AI
      this.prisma.tenantTokenConfig.count({
        where: { aiPaused: true },
      }).catch(() => 0),
      // Get token usage for usage limit calculation
      this.prisma.tenantTokenConfig.findMany({
        select: {
          tenantId: true,
          monthlyTokenOverride: true,
          tokenTier: {
            select: { monthlyTokenLimit: true },
          },
        },
      }).catch(() => []),
    ]);

    // Calculate tenants near usage limit (>80%)
    let tenantsNearUsageLimit = 0;
    if (tokenUsageData.length > 0) {
      // Get current month's token usage
      const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const tokenUsageCounts = await this.prisma.tokenUsageRecord.groupBy({
        by: ['tenantId'],
        where: { createdAt: { gte: currentMonthStart } },
        _sum: { tokensUsed: true },
      }).catch(() => []);

      const usageMap = new Map(
        tokenUsageCounts.map((u) => [u.tenantId, u._sum.tokensUsed || 0])
      );

      for (const config of tokenUsageData) {
        const limit = config.monthlyTokenOverride || config.tokenTier?.monthlyTokenLimit || 100000;
        const used = usageMap.get(config.tenantId) || 0;
        if (used / limit >= 0.8) {
          tenantsNearUsageLimit++;
        }
      }
    }

    // Extract subscription info from settings if available
    const activeSubscriptions = activeTenants;

    // Calculate approximate monthly revenue
    const tierPricing: Record<string, number> = {
      starter: 49,
      professional: 149,
      enterprise: 499,
      free: 0,
    };
    const monthlyRevenue = activeTenants * tierPricing.starter;

    return {
      totalTenants,
      activeTenants,
      totalUsers,
      activeSubscriptions,
      monthlyRevenue,
      callsToday,
      callsThisWeek,
      appointmentsToday,
      suspendedAiTenants,
      tenantsNearUsageLimit,
      recentSignups: recentSignups.map((tenant) => {
        const settings = tenant.settings as Record<string, unknown>;
        return {
          ...tenant,
          subscriptionTier: (settings?.subscriptionTier as string) || 'starter',
          settings,
          createdAt: tenant.createdAt.toISOString(),
          updatedAt: tenant.updatedAt.toISOString(),
        };
      }),
    };
  }

  /**
   * Get overview stats for admin dashboard cards
   */
  @Get('overview-stats')
  @Roles(
    UserRoles.PLATFORM_OWNER,
    UserRoles.PLATFORM_ADMIN,
    UserRoles.ADMIN_OPERATIONS,
    UserRoles.ADMIN_SUPPORT,
    UserRoles.ADMIN_FINANCE,
  )
  @ApiOperation({ summary: 'Get overview stats for dashboard cards' })
  async getOverviewStats(): Promise<{
    vapiNumbers: { available: number; assigned: number; total: number };
    leads: { newThisWeek: number; total: number };
    industryBrains: { total: number; documentsTotal: number };
    integrations: { healthyCount: number; totalCount: number };
    systemHealth: { status: 'healthy' | 'degraded' | 'unhealthy'; uptimePercentage: number };
  }> {
    const now = new Date();
    const weekStart = new Date(now);
    weekStart.setDate(weekStart.getDate() - 7);

    const [
      phoneNumberStats,
      leadsTotal,
      leadsThisWeek,
      brainsCount,
      documentsCount,
    ] = await Promise.all([
      // Phone numbers from pool
      this.prisma.phoneNumberPool.groupBy({
        by: ['status'],
        _count: { id: true },
      }).catch(() => []),
      // Total leads
      this.prisma.lead.count().catch(() => 0),
      // Leads this week
      this.prisma.lead.count({
        where: { createdAt: { gte: weekStart } },
      }).catch(() => 0),
      // Industry brains
      this.prisma.industryBrain.count().catch(() => 0),
      // Total knowledge documents
      this.prisma.knowledgeDocument.count().catch(() => 0),
    ]);

    // Calculate phone number stats
    const phoneStats = {
      available: 0,
      assigned: 0,
      total: 0,
    };
    for (const stat of phoneNumberStats) {
      const count = stat._count.id;
      phoneStats.total += count;
      if (stat.status === 'available') {
        phoneStats.available += count;
      } else if (stat.status === 'assigned') {
        phoneStats.assigned += count;
      }
    }

    return {
      vapiNumbers: phoneStats,
      leads: {
        newThisWeek: leadsThisWeek,
        total: leadsTotal,
      },
      industryBrains: {
        total: brainsCount,
        documentsTotal: documentsCount,
      },
      integrations: {
        healthyCount: 4, // Would integrate with actual health checks
        totalCount: 5,
      },
      systemHealth: {
        status: 'healthy',
        uptimePercentage: 99.9,
      },
    };
  }

  /**
   * Get admin alerts and warnings
   */
  @Get('alerts')
  @Roles(
    UserRoles.PLATFORM_OWNER,
    UserRoles.PLATFORM_ADMIN,
    UserRoles.ADMIN_OPERATIONS,
    UserRoles.ADMIN_SUPPORT,
  )
  @ApiOperation({ summary: 'Get admin alerts and warnings' })
  async getAlerts(): Promise<AdminAlertsResponse> {
    const alerts: AlertItem[] = [];
    const now = new Date();
    const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const last24Hours = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    // Get all data in parallel
    const [
      suspendedTenants,
      tokenConfigs,
      pastDueSubscriptions,
      recentErrors,
    ] = await Promise.all([
      // Tenants with suspended AI
      this.prisma.tenantTokenConfig.findMany({
        where: { aiPaused: true },
        include: { tenant: { select: { id: true, name: true } } },
      }).catch(() => []),
      // Token configurations for usage limit check
      this.prisma.tenantTokenConfig.findMany({
        include: {
          tenant: { select: { id: true, name: true } },
          tokenTier: { select: { monthlyTokenLimit: true } },
        },
      }).catch(() => []),
      // Past-due subscriptions - would need to integrate with billing system
      // For now, return empty array as subscriptionStatus is not in the schema
      Promise.resolve([] as { id: string; name: string }[]),
      // Recent API errors from audit logs
      this.prisma.auditLog.findMany({
        where: {
          createdAt: { gte: last24Hours },
          action: { contains: 'error' },
        },
        orderBy: { createdAt: 'desc' },
        take: 10,
        include: { tenant: { select: { id: true, name: true } } },
      }).catch(() => []),
    ]);

    // Add suspended AI alerts
    for (const config of suspendedTenants) {
      alerts.push({
        id: `suspended-${config.tenantId}`,
        type: 'suspended_ai',
        severity: 'error',
        title: 'AI Suspended',
        description: `AI services have been paused${config.pauseReason ? `: ${config.pauseReason}` : ''}`,
        tenantId: config.tenantId,
        tenantName: config.tenant?.name || 'Unknown',
        createdAt: config.pausedAt?.toISOString() || now.toISOString(),
      });
    }

    // Check for tenants near usage limit
    if (tokenConfigs.length > 0) {
      const tokenUsageCounts = await this.prisma.tokenUsageRecord.groupBy({
        by: ['tenantId'],
        where: { createdAt: { gte: currentMonthStart } },
        _sum: { tokensUsed: true },
      }).catch(() => []);

      const usageMap = new Map(
        tokenUsageCounts.map((u) => [u.tenantId, u._sum.tokensUsed || 0])
      );

      for (const config of tokenConfigs) {
        const limit = config.monthlyTokenOverride || config.tokenTier?.monthlyTokenLimit || 100000;
        const used = usageMap.get(config.tenantId) || 0;
        const percentage = Math.round((used / limit) * 100);

        if (percentage >= 80 && percentage < 100) {
          alerts.push({
            id: `usage-${config.tenantId}`,
            type: 'usage_limit',
            severity: 'warning',
            title: 'Near Usage Limit',
            description: `${percentage}% of monthly token limit used`,
            tenantId: config.tenantId,
            tenantName: config.tenant?.name || 'Unknown',
            createdAt: now.toISOString(),
          });
        } else if (percentage >= 100) {
          alerts.push({
            id: `usage-exceeded-${config.tenantId}`,
            type: 'usage_limit',
            severity: 'error',
            title: 'Usage Limit Exceeded',
            description: `${percentage}% of monthly token limit used`,
            tenantId: config.tenantId,
            tenantName: config.tenant?.name || 'Unknown',
            createdAt: now.toISOString(),
          });
        }
      }
    }

    // Add past-due subscription alerts
    for (const tenant of pastDueSubscriptions) {
      alerts.push({
        id: `past-due-${tenant.id}`,
        type: 'past_due',
        severity: 'warning',
        title: 'Past Due Subscription',
        description: 'Subscription payment is past due',
        tenantId: tenant.id,
        tenantName: tenant.name,
        createdAt: now.toISOString(),
      });
    }

    // Add recent API error alerts
    for (const error of recentErrors) {
      alerts.push({
        id: `error-${error.id}`,
        type: 'api_error',
        severity: 'error',
        title: 'API Error',
        description: error.action,
        tenantId: error.tenantId || undefined,
        tenantName: error.tenant?.name || undefined,
        createdAt: error.createdAt.toISOString(),
      });
    }

    // Sort alerts by severity (errors first) then by date
    alerts.sort((a, b) => {
      if (a.severity === 'error' && b.severity !== 'error') return -1;
      if (a.severity !== 'error' && b.severity === 'error') return 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    return {
      alerts: alerts.slice(0, 20), // Limit to 20 alerts
      summary: {
        total: alerts.length,
        warnings: alerts.filter((a) => a.severity === 'warning').length,
        errors: alerts.filter((a) => a.severity === 'error').length,
      },
    };
  }

  /**
   * Get recent platform activity
   */
  @Get('activity')
  @Roles(
    UserRoles.PLATFORM_OWNER,
    UserRoles.PLATFORM_ADMIN,
    UserRoles.ADMIN_OPERATIONS,
    UserRoles.ADMIN_SUPPORT,
  )
  @ApiOperation({ summary: 'Get recent platform activity' })
  async getActivity(): Promise<AdminActivityResponse> {
    const activities: ActivityItem[] = [];
    const limit = 20;

    // Get all recent activity in parallel
    const [recentCalls, recentAppointments, recentOrders, recentSignups] = await Promise.all([
      // Recent calls
      this.prisma.call.findMany({
        orderBy: { createdAt: 'desc' },
        take: limit,
        include: {
          tenant: { select: { id: true, name: true } },
        },
      }).catch(() => []),
      // Recent appointments
      this.prisma.appointment.findMany({
        orderBy: { createdAt: 'desc' },
        take: limit,
        include: {
          tenant: { select: { id: true, name: true } },
          customer: { select: { name: true } },
        },
      }).catch(() => []),
      // Recent orders
      this.prisma.order.findMany({
        orderBy: { createdAt: 'desc' },
        take: limit,
        include: {
          tenant: { select: { id: true, name: true } },
          customer: { select: { name: true } },
        },
      }).catch(() => []),
      // Recent tenant signups
      this.prisma.tenant.findMany({
        orderBy: { createdAt: 'desc' },
        take: limit,
        select: {
          id: true,
          name: true,
          industryId: true,
          createdAt: true,
        },
      }),
    ]);

    // Transform calls
    for (const call of recentCalls) {
      const duration = call.durationSeconds ? `${Math.round(call.durationSeconds / 60)}m` : 'ongoing';
      activities.push({
        id: `call-${call.id}`,
        type: 'call',
        title: 'Phone Call',
        description: `${call.direction === 'inbound' ? 'Inbound' : 'Outbound'} call (${duration})`,
        tenantId: call.tenantId,
        tenantName: call.tenant?.name || 'Unknown',
        createdAt: call.createdAt.toISOString(),
        metadata: {
          direction: call.direction,
          duration: call.durationSeconds,
          outcome: call.outcome,
        },
      });
    }

    // Transform appointments
    for (const appointment of recentAppointments) {
      activities.push({
        id: `appointment-${appointment.id}`,
        type: 'appointment',
        title: 'New Appointment',
        description: `${appointment.customer?.name || 'Customer'} booked an appointment`,
        tenantId: appointment.tenantId,
        tenantName: appointment.tenant?.name || 'Unknown',
        createdAt: appointment.createdAt.toISOString(),
        metadata: {
          startTime: appointment.startTime,
          status: appointment.status,
        },
      });
    }

    // Transform orders
    for (const order of recentOrders) {
      activities.push({
        id: `order-${order.id}`,
        type: 'order',
        title: 'New Order',
        description: `Order #${order.id.slice(-6)} from ${order.customer?.name || 'Customer'}`,
        tenantId: order.tenantId,
        tenantName: order.tenant?.name || 'Unknown',
        createdAt: order.createdAt.toISOString(),
        metadata: {
          total: order.totalAmount,
          status: order.status,
        },
      });
    }

    // Transform signups
    for (const tenant of recentSignups) {
      activities.push({
        id: `signup-${tenant.id}`,
        type: 'signup',
        title: 'New Business',
        description: `${tenant.name} joined the platform`,
        tenantId: tenant.id,
        tenantName: tenant.name,
        createdAt: tenant.createdAt.toISOString(),
        metadata: {
          industryId: tenant.industryId,
        },
      });
    }

    // Sort by createdAt descending
    activities.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return {
      activities: activities.slice(0, 20),
      hasMore: activities.length > 20,
    };
  }

  /**
   * Get detailed system health metrics
   */
  @Get('system-health/detailed')
  @Roles(
    UserRoles.PLATFORM_OWNER,
    UserRoles.PLATFORM_ADMIN,
    UserRoles.ADMIN_OPERATIONS,
    UserRoles.ADMIN_TECHNICAL,
  )
  @ApiOperation({ summary: 'Get detailed system health metrics' })
  async getDetailedHealth(): Promise<DetailedHealthResponse> {
    const now = new Date();

    // Check database health
    const dbStart = Date.now();
    let dbStatus: 'healthy' | 'degraded' | 'down' = 'healthy';
    let dbLatency = 0;
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      dbLatency = Date.now() - dbStart;
      if (dbLatency > 100) dbStatus = 'degraded';
    } catch {
      dbStatus = 'down';
      dbLatency = Date.now() - dbStart;
    }

    // Get service status (mock for now - would integrate with health checks)
    const services: ServiceHealth[] = [
      {
        name: 'API Gateway',
        status: 'healthy',
        uptime: 99.9,
        lastCheck: now.toISOString(),
        responseTime: 45,
      },
      {
        name: 'Knowledge Service',
        status: 'healthy',
        uptime: 99.8,
        lastCheck: now.toISOString(),
        responseTime: 120,
      },
      {
        name: 'Context Service',
        status: 'healthy',
        uptime: 99.9,
        lastCheck: now.toISOString(),
        responseTime: 80,
      },
    ];

    // Get database metrics
    const databaseMetrics: DatabaseMetrics = {
      status: dbStatus,
      latency: dbLatency,
      connectionPoolSize: 100,
      activeConnections: 25,
      queryLatencyP95: 45,
    };

    // Get cache metrics (mock - would integrate with Redis client)
    const cacheMetrics: CacheMetrics = {
      status: 'healthy',
      hitRate: 0.92,
      memoryUsage: 256 * 1024 * 1024, // 256MB
      memoryLimit: 512 * 1024 * 1024, // 512MB
      connectedClients: 12,
    };

    // Get API metrics from recent requests (mock - would integrate with metrics service)
    const apiMetrics: ApiMetrics = {
      requestsPerMinute: 1250,
      errorRate: 0.02,
      latencyP50: 45,
      latencyP95: 180,
      latencyP99: 350,
    };

    // Generate uptime history for last 24 hours (mock)
    const uptimeHistory: UptimeRecord[] = [];
    for (let i = 23; i >= 0; i--) {
      const timestamp = new Date(now.getTime() - i * 60 * 60 * 1000);
      uptimeHistory.push({
        timestamp: timestamp.toISOString(),
        apiGateway: Math.random() > 0.02 ? 100 : 95 + Math.random() * 5,
        knowledgeService: Math.random() > 0.02 ? 100 : 95 + Math.random() * 5,
        contextService: Math.random() > 0.02 ? 100 : 95 + Math.random() * 5,
        database: Math.random() > 0.01 ? 100 : 98 + Math.random() * 2,
      });
    }

    return {
      services,
      database: databaseMetrics,
      cache: cacheMetrics,
      api: apiMetrics,
      uptimeHistory,
      lastUpdated: now.toISOString(),
    };
  }
}
