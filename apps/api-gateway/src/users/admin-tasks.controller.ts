import {
  Controller,
  Get,
  Query,
  Param,
  Post,
  Body,
  UseGuards,
  SetMetadata,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery, ApiParam } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Roles, UserRoles } from '../common/decorators/roles.decorator.js';
import { SKIP_TENANT_CHECK_KEY } from '../common/guards/tenant.guard.js';
import { PrismaService } from '../database/prisma.service.js';

// Decorator to skip tenant check for admin endpoints
const SkipTenantCheck = () => SetMetadata(SKIP_TENANT_CHECK_KEY, true);

interface TaskItem {
  id: string;
  title: string;
  description: string | null;
  type: string;
  status: string;
  priority: string;
  source: string;
  aiConfidence: number | null;
  requiresReview: boolean;
  dueAt: string | null;
  completedAt: string | null;
  createdAt: string;
  tenantId: string;
  tenantName: string | null;
  assignedStaffId: string | null;
  assignedStaffName: string | null;
  customerId: string | null;
}

interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

interface TaskStats {
  total: number;
  pending: number;
  inProgress: number;
  completed: number;
  cancelled: number;
  overdue: number;
  aiExtracted: number;
  requiresReview: number;
  byPriority: { priority: string; count: number }[];
  byType: { type: string; count: number }[];
  byTenant: { tenantId: string; tenantName: string; count: number }[];
}

interface StaffWorkload {
  staffId: string;
  staffName: string;
  staffEmail: string;
  tenantId: string;
  tenantName: string | null;
  pendingTasks: number;
  inProgressTasks: number;
  completedTasks: number;
  overdueTasks: number;
  totalTasks: number;
}

/**
 * Admin Tasks Controller
 * Provides admin-specific endpoints for viewing and supervising AI task assignments across the platform
 */
@ApiTags('Admin - Tasks')
@Controller('admin/tasks')
@UseGuards(JwtAuthGuard)
@SkipTenantCheck()
export class AdminTasksController {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Get task statistics across all tenants
   */
  @Get('stats')
  @Roles(UserRoles.PLATFORM_OWNER, UserRoles.PLATFORM_ADMIN, UserRoles.ADMIN_OPERATIONS)
  @ApiOperation({ summary: 'Get platform-wide task statistics' })
  async getTaskStats(): Promise<TaskStats> {
    const now = new Date();

    // Get basic counts
    const [total, pending, inProgress, completed, cancelled, aiExtracted, requiresReview] =
      await Promise.all([
        this.prisma.task.count(),
        this.prisma.task.count({ where: { status: 'pending' } }),
        this.prisma.task.count({ where: { status: 'in_progress' } }),
        this.prisma.task.count({ where: { status: 'completed' } }),
        this.prisma.task.count({ where: { status: 'cancelled' } }),
        this.prisma.task.count({ where: { source: 'ai_extracted' } }),
        this.prisma.task.count({ where: { requiresReview: true } }),
      ]);

    // Get overdue count
    const overdue = await this.prisma.task.count({
      where: {
        status: { in: ['pending', 'in_progress'] },
        dueAt: { lt: now },
      },
    });

    // Get counts by priority
    const priorityGroups = await this.prisma.task.groupBy({
      by: ['priority'],
      _count: { id: true },
    });

    const byPriority = priorityGroups.map((g) => ({
      priority: g.priority,
      count: g._count.id,
    }));

    // Get counts by type
    const typeGroups = await this.prisma.task.groupBy({
      by: ['type'],
      _count: { id: true },
    });

    const byType = typeGroups.map((g) => ({
      type: g.type,
      count: g._count.id,
    }));

    // Get counts by tenant
    const tenantGroups = await this.prisma.task.groupBy({
      by: ['tenantId'],
      _count: { id: true },
      orderBy: { _count: { id: 'desc' } },
      take: 10,
    });

    const tenantIds = tenantGroups.map((g) => g.tenantId);
    const tenants = await this.prisma.tenant.findMany({
      where: { id: { in: tenantIds } },
      select: { id: true, name: true },
    });

    const tenantMap = new Map(tenants.map((t) => [t.id, t.name]));

    const byTenant = tenantGroups.map((g) => ({
      tenantId: g.tenantId,
      tenantName: tenantMap.get(g.tenantId) || 'Unknown',
      count: g._count.id,
    }));

    return {
      total,
      pending,
      inProgress,
      completed,
      cancelled,
      overdue,
      aiExtracted,
      requiresReview,
      byPriority,
      byType,
      byTenant,
    };
  }

  /**
   * List all tasks with filtering and pagination
   */
  @Get()
  @Roles(UserRoles.PLATFORM_OWNER, UserRoles.PLATFORM_ADMIN, UserRoles.ADMIN_OPERATIONS)
  @ApiOperation({ summary: 'List all tasks across tenants' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'status', required: false, type: String })
  @ApiQuery({ name: 'priority', required: false, type: String })
  @ApiQuery({ name: 'type', required: false, type: String })
  @ApiQuery({ name: 'source', required: false, type: String })
  @ApiQuery({ name: 'tenantId', required: false, type: String })
  @ApiQuery({ name: 'staffId', required: false, type: String })
  @ApiQuery({ name: 'requiresReview', required: false, type: Boolean })
  @ApiQuery({ name: 'overdue', required: false, type: Boolean })
  async findAll(
    @Query('page') pageParam?: string,
    @Query('limit') limitParam?: string,
    @Query('status') status?: string,
    @Query('priority') priority?: string,
    @Query('type') type?: string,
    @Query('source') source?: string,
    @Query('tenantId') tenantId?: string,
    @Query('staffId') staffId?: string,
    @Query('requiresReview') requiresReviewParam?: string,
    @Query('overdue') overdueParam?: string,
  ): Promise<PaginatedResponse<TaskItem>> {
    const page = parseInt(pageParam || '1', 10);
    const limit = parseInt(limitParam || '20', 10);
    const skip = (page - 1) * limit;
    const requiresReview = requiresReviewParam === 'true';
    const overdue = overdueParam === 'true';
    const now = new Date();

    // Build where clause
    const where: Record<string, unknown> = {};

    if (status) where.status = status;
    if (priority) where.priority = priority;
    if (type) where.type = type;
    if (source) where.source = source;
    if (tenantId) where.tenantId = tenantId;
    if (staffId) where.assignedStaffId = staffId;
    if (requiresReview) where.requiresReview = true;
    if (overdue) {
      where.status = { in: ['pending', 'in_progress'] };
      where.dueAt = { lt: now };
    }

    const [tasks, total] = await Promise.all([
      this.prisma.task.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
      }),
      this.prisma.task.count({ where }),
    ]);

    // Fetch related data separately
    const taskTenantIds = [...new Set(tasks.map((t) => t.tenantId))];
    const taskStaffIds = [...new Set(tasks.map((t) => t.assignedStaffId).filter(Boolean))] as string[];

    const [tenants, staff] = await Promise.all([
      this.prisma.tenant.findMany({
        where: { id: { in: taskTenantIds } },
        select: { id: true, name: true },
      }),
      taskStaffIds.length > 0
        ? this.prisma.user.findMany({
            where: { id: { in: taskStaffIds } },
            select: { id: true, name: true, email: true },
          })
        : [],
    ]);

    const tenantMap = new Map(tenants.map((t) => [t.id, t.name]));
    const staffMap = new Map(staff.map((s) => [s.id, s.name]));

    const data: TaskItem[] = tasks.map((task) => ({
      id: task.id,
      title: task.title,
      description: task.description,
      type: task.type,
      status: task.status,
      priority: task.priority,
      source: task.source,
      aiConfidence: task.aiConfidence,
      requiresReview: task.requiresReview,
      dueAt: task.dueAt?.toISOString() || null,
      completedAt: task.completedAt?.toISOString() || null,
      createdAt: task.createdAt.toISOString(),
      tenantId: task.tenantId,
      tenantName: tenantMap.get(task.tenantId) || null,
      assignedStaffId: task.assignedStaffId,
      assignedStaffName: task.assignedStaffId ? staffMap.get(task.assignedStaffId) || null : null,
      customerId: task.customerId,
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
   * Get tasks requiring review (low AI confidence)
   */
  @Get('review-queue')
  @Roles(UserRoles.PLATFORM_OWNER, UserRoles.PLATFORM_ADMIN, UserRoles.ADMIN_OPERATIONS)
  @ApiOperation({ summary: 'Get tasks requiring admin review' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async getReviewQueue(
    @Query('page') pageParam?: string,
    @Query('limit') limitParam?: string,
  ): Promise<PaginatedResponse<TaskItem>> {
    const page = parseInt(pageParam || '1', 10);
    const limit = parseInt(limitParam || '20', 10);
    const skip = (page - 1) * limit;

    const where = {
      requiresReview: true,
      status: { in: ['pending', 'in_progress'] },
    };

    const [tasks, total] = await Promise.all([
      this.prisma.task.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ aiConfidence: 'asc' }, { createdAt: 'desc' }],
      }),
      this.prisma.task.count({ where }),
    ]);

    // Fetch related data separately
    const taskTenantIds = [...new Set(tasks.map((t) => t.tenantId))];
    const taskStaffIds = [...new Set(tasks.map((t) => t.assignedStaffId).filter(Boolean))] as string[];

    const [tenants, staff] = await Promise.all([
      this.prisma.tenant.findMany({
        where: { id: { in: taskTenantIds } },
        select: { id: true, name: true },
      }),
      taskStaffIds.length > 0
        ? this.prisma.user.findMany({
            where: { id: { in: taskStaffIds } },
            select: { id: true, name: true, email: true },
          })
        : [],
    ]);

    const tenantMap = new Map(tenants.map((t) => [t.id, t.name]));
    const staffMap = new Map(staff.map((s) => [s.id, s.name]));

    const data: TaskItem[] = tasks.map((task) => ({
      id: task.id,
      title: task.title,
      description: task.description,
      type: task.type,
      status: task.status,
      priority: task.priority,
      source: task.source,
      aiConfidence: task.aiConfidence,
      requiresReview: task.requiresReview,
      dueAt: task.dueAt?.toISOString() || null,
      completedAt: task.completedAt?.toISOString() || null,
      createdAt: task.createdAt.toISOString(),
      tenantId: task.tenantId,
      tenantName: tenantMap.get(task.tenantId) || null,
      assignedStaffId: task.assignedStaffId,
      assignedStaffName: task.assignedStaffId ? staffMap.get(task.assignedStaffId) || null : null,
      customerId: task.customerId,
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
   * Get staff workload across all tenants
   */
  @Get('staff-workload')
  @Roles(UserRoles.PLATFORM_OWNER, UserRoles.PLATFORM_ADMIN, UserRoles.ADMIN_OPERATIONS)
  @ApiOperation({ summary: 'Get staff workload across all tenants' })
  async getStaffWorkload(): Promise<StaffWorkload[]> {
    const now = new Date();

    // Get all staff members
    const staffMembers = await this.prisma.user.findMany({
      where: {
        role: { in: ['business_owner', 'business_admin', 'business_staff'] },
        tenantId: { not: null },
      },
      select: {
        id: true,
        name: true,
        email: true,
        tenantId: true,
      },
    });

    if (staffMembers.length === 0) {
      return [];
    }

    // Get tenant names
    const tenantIds = [...new Set(staffMembers.map((s) => s.tenantId).filter(Boolean))] as string[];
    const tenants = await this.prisma.tenant.findMany({
      where: { id: { in: tenantIds } },
      select: { id: true, name: true },
    });
    const tenantMap = new Map(tenants.map((t) => [t.id, t.name]));

    // Get task counts for each staff member
    const staffIds = staffMembers.map((s) => s.id);
    const tasks = await this.prisma.task.findMany({
      where: {
        assignedStaffId: { in: staffIds },
      },
      select: {
        assignedStaffId: true,
        status: true,
        dueAt: true,
      },
    });

    // Group tasks by staff
    const tasksByStaff = new Map<string, typeof tasks>();
    for (const task of tasks) {
      if (task.assignedStaffId) {
        const existing = tasksByStaff.get(task.assignedStaffId) || [];
        existing.push(task);
        tasksByStaff.set(task.assignedStaffId, existing);
      }
    }

    return staffMembers.map((staff) => {
      const staffTasks = tasksByStaff.get(staff.id) || [];
      const pendingTasks = staffTasks.filter((t) => t.status === 'pending').length;
      const inProgressTasks = staffTasks.filter((t) => t.status === 'in_progress').length;
      const completedTasks = staffTasks.filter((t) => t.status === 'completed').length;
      const overdueTasks = staffTasks.filter(
        (t) =>
          ['pending', 'in_progress'].includes(t.status) &&
          t.dueAt &&
          new Date(t.dueAt) < now,
      ).length;

      return {
        staffId: staff.id,
        staffName: staff.name || 'Unknown',
        staffEmail: staff.email,
        tenantId: staff.tenantId || '',
        tenantName: staff.tenantId ? tenantMap.get(staff.tenantId) || null : null,
        pendingTasks,
        inProgressTasks,
        completedTasks,
        overdueTasks,
        totalTasks: staffTasks.length,
      };
    }).sort((a, b) => b.totalTasks - a.totalTasks);
  }

  /**
   * Approve a task (clear requiresReview flag)
   */
  @Post(':taskId/approve')
  @Roles(UserRoles.PLATFORM_OWNER, UserRoles.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Approve an AI-extracted task' })
  @ApiParam({ name: 'taskId', type: String })
  async approveTask(@Param('taskId') taskId: string): Promise<{ success: boolean }> {
    await this.prisma.task.update({
      where: { id: taskId },
      data: { requiresReview: false },
    });

    return { success: true };
  }

  /**
   * Reassign a task to a different staff member
   */
  @Post(':taskId/reassign')
  @Roles(UserRoles.PLATFORM_OWNER, UserRoles.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Reassign a task to a different staff member' })
  @ApiParam({ name: 'taskId', type: String })
  async reassignTask(
    @Param('taskId') taskId: string,
    @Body() body: { staffId: string; reason?: string },
  ): Promise<{ success: boolean }> {
    const task = await this.prisma.task.findUnique({
      where: { id: taskId },
      select: { metadata: true },
    });

    const existingMetadata = (task?.metadata as Record<string, unknown>) || {};

    await this.prisma.task.update({
      where: { id: taskId },
      data: {
        assignedStaffId: body.staffId,
        metadata: {
          ...existingMetadata,
          reassignedAt: new Date().toISOString(),
          reassignReason: body.reason || 'Admin reassignment',
        },
      },
    });

    return { success: true };
  }
}
