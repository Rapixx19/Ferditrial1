import {
  Controller,
  Get,
  Query,
  UseGuards,
  SetMetadata,
  Header,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Roles, UserRoles } from '../common/decorators/roles.decorator.js';
import { SKIP_TENANT_CHECK_KEY } from '../common/guards/tenant.guard.js';
import { PrismaService } from '../database/prisma.service.js';

// Decorator to skip tenant check for admin endpoints
const SkipTenantCheck = () => SetMetadata(SKIP_TENANT_CHECK_KEY, true);

interface AuditLogItem {
  id: string;
  userId: string | null;
  userName: string | null;
  userEmail: string | null;
  tenantId: string | null;
  tenantName: string | null;
  action: string;
  resource: string;
  resourceId: string | null;
  details: Record<string, unknown> | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
}

interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/**
 * Admin Audit Logs Controller
 * Provides admin-specific endpoints for viewing audit logs across the platform
 */
@ApiTags('Admin - Audit Logs')
@Controller('admin/audit-logs')
@UseGuards(JwtAuthGuard)
@SkipTenantCheck()
export class AdminAuditLogsController {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * List audit logs with filtering and pagination
   */
  @Get()
  @Roles(
    UserRoles.PLATFORM_OWNER,
    UserRoles.PLATFORM_ADMIN,
    UserRoles.ADMIN_OPERATIONS,
  )
  @ApiOperation({ summary: 'List all audit logs' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'action', required: false, type: String })
  @ApiQuery({ name: 'resource', required: false, type: String })
  @ApiQuery({ name: 'userId', required: false, type: String })
  @ApiQuery({ name: 'tenantId', required: false, type: String })
  @ApiQuery({ name: 'startDate', required: false, type: String })
  @ApiQuery({ name: 'endDate', required: false, type: String })
  async findAll(
    @Query('page') pageParam?: string,
    @Query('limit') limitParam?: string,
    @Query('action') action?: string,
    @Query('resource') resource?: string,
    @Query('userId') userId?: string,
    @Query('tenantId') tenantId?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ): Promise<PaginatedResponse<AuditLogItem>> {
    const page = parseInt(pageParam || '1', 10);
    const limit = parseInt(limitParam || '20', 10);
    const skip = (page - 1) * limit;

    // Build where clause
    const where: Record<string, unknown> = {};

    if (action) {
      where.action = action;
    }

    if (resource) {
      where.resource = resource;
    }

    if (userId) {
      where.userId = userId;
    }

    if (tenantId) {
      where.tenantId = tenantId;
    }

    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) {
        (where.createdAt as Record<string, Date>).gte = new Date(startDate);
      }
      if (endDate) {
        (where.createdAt as Record<string, Date>).lte = new Date(endDate);
      }
    }

    const [logs, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          user: { select: { id: true, name: true, email: true } },
          tenant: { select: { id: true, name: true } },
        },
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    const data: AuditLogItem[] = logs.map((log) => ({
      id: log.id,
      userId: log.userId,
      userName: log.user?.name || null,
      userEmail: log.user?.email || null,
      tenantId: log.tenantId,
      tenantName: log.tenant?.name || null,
      action: log.action,
      resource: log.resource,
      resourceId: log.resourceId,
      details: log.metadata as Record<string, unknown> | null,
      ipAddress: log.ipAddress,
      userAgent: log.userAgent,
      createdAt: log.createdAt.toISOString(),
    }));

    return {
      data,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Export audit logs as JSON
   */
  @Get('export')
  @Roles(
    UserRoles.PLATFORM_OWNER,
    UserRoles.PLATFORM_ADMIN,
  )
  @Header('Content-Type', 'application/json')
  @ApiOperation({ summary: 'Export audit logs' })
  @ApiQuery({ name: 'startDate', required: false, type: String })
  @ApiQuery({ name: 'endDate', required: false, type: String })
  async exportLogs(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ): Promise<{
    exportedAt: string;
    count: number;
    logs: Array<{
      id: string;
      createdAt: string;
      user: string | null;
      email: string | null;
      tenant: string | null;
      action: string;
      resource: string;
      resourceId: string | null;
      ipAddress: string | null;
    }>;
  }> {
    const where: Record<string, unknown> = {};

    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) {
        (where.createdAt as Record<string, Date>).gte = new Date(startDate);
      }
      if (endDate) {
        (where.createdAt as Record<string, Date>).lte = new Date(endDate);
      }
    }

    const dbLogs = await this.prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 10000, // Limit export to 10k records
      include: {
        user: { select: { name: true, email: true } },
        tenant: { select: { name: true } },
      },
    });

    const logs = dbLogs.map((log) => ({
      id: log.id,
      createdAt: log.createdAt.toISOString(),
      user: log.user?.name || null,
      email: log.user?.email || null,
      tenant: log.tenant?.name || null,
      action: log.action,
      resource: log.resource,
      resourceId: log.resourceId,
      ipAddress: log.ipAddress,
    }));

    return {
      exportedAt: new Date().toISOString(),
      count: logs.length,
      logs,
    };
  }
}
