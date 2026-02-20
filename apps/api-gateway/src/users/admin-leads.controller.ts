import { Controller, Get, Query, UseGuards, SetMetadata } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Roles, UserRoles } from '../common/decorators/roles.decorator.js';
import { PrismaService } from '../database/prisma.service.js';
import { SKIP_TENANT_CHECK_KEY } from '../common/guards/tenant.guard.js';

// Decorator to skip tenant check for admin endpoints
const SkipTenantCheck = () => SetMetadata(SKIP_TENANT_CHECK_KEY, true);

// Lead status values: 'new', 'contacted', 'qualified', 'proposal', 'negotiation', 'won', 'lost'
// Lead source values: 'website', 'referral', 'cold_call', 'advertisement', 'phone', 'web', 'social', 'other'

interface LeadResponse {
  id: string;
  tenantId: string;
  tenantName: string;
  name: string;
  email: string | null;
  phone: string | null;
  source: string | null;
  stage: string;
  assignedTo: string | null;
  assignedUserName: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

interface LeadStats {
  total: number;
  byStage: Record<string, number>;
  bySource: Record<string, number>;
  newThisWeek: number;
  convertedThisMonth: number;
}

interface LeadsListResponse {
  data: LeadResponse[];
  stats: LeadStats;
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

interface LeadQueryDto {
  page?: string;
  limit?: string;
  stage?: string;
  source?: string;
  tenantId?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
}

/**
 * Admin leads endpoints
 * For viewing platform-wide leads
 */
@ApiTags('Admin - Leads')
@Controller('admin/leads')
@UseGuards(JwtAuthGuard)
@SkipTenantCheck()
export class AdminLeadsController {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Get all leads across the platform
   */
  @Get()
  @Roles(
    UserRoles.PLATFORM_OWNER,
    UserRoles.PLATFORM_ADMIN,
    UserRoles.ADMIN_OPERATIONS,
    UserRoles.ADMIN_SUPPORT,
    UserRoles.ADMIN_FINANCE,
  )
  @ApiOperation({ summary: 'Get all platform leads' })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false })
  @ApiQuery({ name: 'stage', required: false })
  @ApiQuery({ name: 'source', required: false })
  @ApiQuery({ name: 'tenantId', required: false })
  @ApiQuery({ name: 'search', required: false })
  async getLeads(@Query() query: LeadQueryDto): Promise<LeadsListResponse> {
    const page = parseInt(query.page || '1', 10);
    const limit = Math.min(parseInt(query.limit || '20', 10), 100);
    const skip = (page - 1) * limit;

    const now = new Date();
    const weekStart = new Date(now);
    weekStart.setDate(weekStart.getDate() - 7);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    // Build where clause
    const where: Record<string, unknown> = {};

    if (query.stage) {
      where.status = query.stage;
    }

    if (query.source) {
      where.source = query.source;
    }

    if (query.tenantId) {
      where.tenantId = query.tenantId;
    }

    if (query.startDate || query.endDate) {
      where.createdAt = {};
      if (query.startDate) {
        (where.createdAt as Record<string, Date>).gte = new Date(query.startDate);
      }
      if (query.endDate) {
        (where.createdAt as Record<string, Date>).lte = new Date(query.endDate);
      }
    }

    if (query.search) {
      where.OR = [
        { firstName: { contains: query.search, mode: 'insensitive' } },
        { lastName: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
        { company: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    // Fetch leads with pagination
    const [leads, total] = await Promise.all([
      this.prisma.lead.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          assignedTo: {
            select: { id: true, name: true },
          },
        },
      }).catch(() => []),
      this.prisma.lead.count({ where }).catch(() => 0),
    ]);

    // Get stats
    const [
      statusCountsRaw,
      sourceCountsRaw,
      newThisWeek,
      convertedThisMonth,
    ] = await Promise.all([
      this.prisma.lead.groupBy({
        by: ['status'],
        _count: { id: true },
      }).catch(() => []),
      this.prisma.lead.groupBy({
        by: ['source'],
        _count: { id: true },
      }).catch(() => []),
      this.prisma.lead.count({
        where: { createdAt: { gte: weekStart } },
      }).catch(() => 0),
      this.prisma.lead.count({
        where: {
          status: 'won',
          convertedAt: { gte: monthStart },
        },
      }).catch(() => 0),
    ]);

    // Build status counts (mapped to stage names for frontend compatibility)
    const byStage: Record<string, number> = {
      new: 0,
      contacted: 0,
      qualified: 0,
      converted: 0,
      lost: 0,
    };
    for (const item of statusCountsRaw) {
      const status = item.status;
      // Map schema status values to frontend stage names
      if (status === 'new') byStage.new = item._count.id;
      else if (status === 'contacted') byStage.contacted = item._count.id;
      else if (status === 'qualified' || status === 'proposal' || status === 'negotiation') {
        byStage.qualified = (byStage.qualified || 0) + item._count.id;
      }
      else if (status === 'won') byStage.converted = item._count.id;
      else if (status === 'lost') byStage.lost = item._count.id;
    }

    // Build source counts
    const bySource: Record<string, number> = {
      phone: 0,
      web: 0,
      referral: 0,
      social: 0,
      other: 0,
    };
    for (const item of sourceCountsRaw) {
      const source = item.source || 'other';
      if (source === 'website' || source === 'web') bySource.web = (bySource.web || 0) + item._count.id;
      else if (source === 'referral') bySource.referral = item._count.id;
      else if (source === 'phone' || source === 'cold_call') bySource.phone = (bySource.phone || 0) + item._count.id;
      else if (source === 'advertisement' || source === 'social') bySource.social = (bySource.social || 0) + item._count.id;
      else bySource.other = (bySource.other || 0) + item._count.id;
    }

    // Fetch tenant names for all leads
    const tenantIds = [...new Set(leads.map((l) => l.tenantId))];
    const tenants = await this.prisma.tenant.findMany({
      where: { id: { in: tenantIds } },
      select: { id: true, name: true },
    }).catch(() => []);
    const tenantMap = new Map(tenants.map((t) => [t.id, t.name]));

    // Transform leads
    const transformedLeads: LeadResponse[] = leads.map((lead) => {
      // Combine firstName and lastName
      const name = [lead.firstName, lead.lastName].filter(Boolean).join(' ') || 'Unknown';

      // Map status to stage for frontend
      let stage = lead.status;
      if (stage === 'won') stage = 'converted';
      else if (stage === 'proposal' || stage === 'negotiation') stage = 'qualified';

      return {
        id: lead.id,
        tenantId: lead.tenantId,
        tenantName: tenantMap.get(lead.tenantId) || 'Unknown',
        name,
        email: lead.email,
        phone: lead.phone,
        source: lead.source,
        stage,
        assignedTo: lead.assignedStaffId,
        assignedUserName: lead.assignedTo?.name || null,
        notes: lead.notes,
        createdAt: lead.createdAt.toISOString(),
        updatedAt: lead.updatedAt.toISOString(),
      };
    });

    return {
      data: transformedLeads,
      stats: {
        total,
        byStage,
        bySource,
        newThisWeek,
        convertedThisMonth,
      },
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }
}
