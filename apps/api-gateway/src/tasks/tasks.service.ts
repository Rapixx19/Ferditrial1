import { Injectable, Logger, NotFoundException, BadRequestException, Optional } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service.js';
import {
  CreateTaskDto,
  CreateAiExtractedTaskDto,
  UpdateTaskDto,
  CompleteTaskDto,
  BulkUpdateTasksDto,
  TaskQueryDto,
  TaskResponse,
  PaginatedTasksResponse,
  TaskStatistics,
  ReminderType,
  ReminderChannel,
  ReminderStatus,
} from './dto/task.dto.js';
import { RealtimeService } from '../realtime/realtime.service.js';

/**
 * Service for managing tasks (CRUD operations)
 *
 * For AI extraction and post-call processing, use PostCallProcessorService
 * For task assignment, use TaskAssignmentService
 * For reminders, use RemindersService
 */
@Injectable()
export class TasksService {
  private readonly logger = new Logger(TasksService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly realtimeService?: RealtimeService,
  ) {}

  /**
   * Create a new task manually
   */
  async createTask(
    tenantId: string,
    dto: CreateTaskDto,
    createdByStaffId?: string,
  ): Promise<TaskResponse> {
    const task = await this.prisma.task.create({
      data: {
        tenantId,
        title: dto.title,
        description: dto.description,
        type: dto.type || 'follow_up',
        priority: dto.priority || 'medium',
        status: 'pending',
        source: 'manual',
        callId: dto.callId,
        customerId: dto.customerId,
        assignedStaffId: dto.assignedStaffId,
        createdByStaffId,
        dueAt: dto.dueAt ? new Date(dto.dueAt) : null,
        requiresReview: dto.requiresReview ?? false,
        metadata: {},
      },
      include: {
        reminders: true,
      },
    });

    this.logger.log(`Task created: ${task.id} for tenant ${tenantId}`);

    // Emit realtime event
    this.emitTaskEvent(tenantId, 'task:created', this.mapToResponse(task));

    return this.mapToResponse(task);
  }

  /**
   * Create tasks extracted by AI from a call
   */
  async createAiExtractedTasks(
    tenantId: string,
    tasks: CreateAiExtractedTaskDto[],
    callId: string,
    customerId?: string,
  ): Promise<TaskResponse[]> {
    const createdTasks = await this.prisma.$transaction(
      tasks.map((dto) =>
        this.prisma.task.create({
          data: {
            tenantId,
            callId,
            customerId,
            title: dto.title,
            description: dto.description,
            type: dto.type || 'follow_up',
            priority: dto.priority || 'medium',
            status: 'pending',
            source: 'ai_extracted',
            assignedStaffId: dto.assignedStaffId,
            dueAt: dto.dueAt ? new Date(dto.dueAt) : null,
            aiConfidence: dto.aiConfidence,
            rawExtraction: dto.rawExtraction as Prisma.InputJsonValue,
            requiresReview: dto.requiresReview ?? (dto.aiConfidence ? dto.aiConfidence < 0.7 : true),
            metadata: {},
          },
          include: {
            reminders: true,
          },
        }),
      ),
    );

    this.logger.log(
      `Created ${createdTasks.length} AI-extracted tasks for call ${callId} in tenant ${tenantId}`,
    );

    const responses = createdTasks.map((task) => this.mapToResponse(task));

    // Emit realtime event
    this.emitTaskEvent(tenantId, 'tasks:extracted', {
      callId,
      tasks: responses,
    });

    return responses;
  }

  /**
   * Create a task with full control over all fields
   * Used by PostCallProcessorService for AI-extracted tasks
   */
  async create(
    tenantId: string,
    dto: CreateTaskDto & {
      source?: string;
      aiConfidence?: number;
      requiresReview?: boolean;
      metadata?: Record<string, unknown>;
    },
  ): Promise<TaskResponse> {
    const task = await this.prisma.task.create({
      data: {
        tenantId,
        title: dto.title,
        description: dto.description,
        type: dto.type || 'follow_up',
        priority: dto.priority || 'medium',
        status: 'pending',
        source: dto.source || 'manual',
        callId: dto.callId,
        customerId: dto.customerId,
        assignedStaffId: dto.assignedStaffId,
        dueAt: dto.dueAt ? new Date(dto.dueAt) : null,
        aiConfidence: dto.aiConfidence,
        requiresReview: dto.requiresReview ?? false,
        metadata: (dto.metadata || {}) as Prisma.InputJsonValue,
      },
      include: {
        reminders: true,
      },
    });

    this.logger.log(`Task created: ${task.id} for tenant ${tenantId}`);

    // Emit realtime event
    this.emitTaskEvent(tenantId, 'task:created', this.mapToResponse(task));

    return this.mapToResponse(task);
  }

  /**
   * Update a task with partial data (used by PostCallProcessorService)
   */
  async update(
    tenantId: string,
    taskId: string,
    dto: UpdateTaskDto & { metadata?: Record<string, unknown> },
  ): Promise<TaskResponse> {
    const existing = await this.prisma.task.findFirst({
      where: { id: taskId, tenantId },
    });

    if (!existing) {
      throw new NotFoundException('Task not found');
    }

    const task = await this.prisma.task.update({
      where: { id: taskId },
      data: {
        title: dto.title,
        description: dto.description,
        type: dto.type,
        status: dto.status,
        priority: dto.priority,
        assignedStaffId: dto.assignedStaffId,
        dueAt: dto.dueAt ? new Date(dto.dueAt) : undefined,
        requiresReview: dto.requiresReview,
        metadata: dto.metadata as Prisma.InputJsonValue | undefined,
      },
      include: {
        reminders: true,
      },
    });

    this.logger.log(`Task updated: ${taskId}`);

    // Emit realtime event
    this.emitTaskEvent(tenantId, 'task:updated', this.mapToResponse(task));

    return this.mapToResponse(task);
  }

  /**
   * Get a task by ID
   */
  async getTask(tenantId: string, taskId: string): Promise<TaskResponse> {
    const task = await this.prisma.task.findFirst({
      where: {
        id: taskId,
        tenantId,
      },
      include: {
        reminders: true,
      },
    });

    if (!task) {
      throw new NotFoundException('Task not found');
    }

    return this.mapToResponse(task);
  }

  /**
   * List tasks with filtering and pagination
   */
  async listTasks(tenantId: string, query: TaskQueryDto): Promise<PaginatedTasksResponse> {
    const limit = query.limit || 20;
    const offset = query.offset || 0;

    const where: Prisma.TaskWhereInput = {
      tenantId,
    };

    // Apply filters
    if (query.status) {
      where.status = query.status;
    }
    if (query.type) {
      where.type = query.type;
    }
    if (query.priority) {
      where.priority = query.priority;
    }
    if (query.source) {
      where.source = query.source;
    }
    if (query.assignedStaffId) {
      where.assignedStaffId = query.assignedStaffId;
    }
    if (query.customerId) {
      where.customerId = query.customerId;
    }
    if (query.callId) {
      where.callId = query.callId;
    }
    if (query.requiresReview !== undefined) {
      where.requiresReview = query.requiresReview;
    }
    if (query.overdue) {
      where.status = { in: ['pending', 'in_progress'] };
      where.dueAt = { lt: new Date() };
    }
    if (query.dueBefore) {
      where.dueAt = { ...(where.dueAt as object || {}), lte: new Date(query.dueBefore) };
    }
    if (query.dueAfter) {
      where.dueAt = { ...(where.dueAt as object || {}), gte: new Date(query.dueAfter) };
    }

    // Determine sort order
    const orderBy: Prisma.TaskOrderByWithRelationInput = {};
    const sortBy = query.sortBy || 'createdAt';
    const sortOrder = query.sortOrder || 'desc';
    orderBy[sortBy] = sortOrder;

    const [tasks, total] = await Promise.all([
      this.prisma.task.findMany({
        where,
        orderBy,
        skip: offset,
        take: limit,
        include: {
          reminders: true,
        },
      }),
      this.prisma.task.count({ where }),
    ]);

    return {
      tasks: tasks.map((task) => this.mapToResponse(task)),
      total,
      limit,
      offset,
      hasMore: offset + tasks.length < total,
    };
  }

  /**
   * Update a task
   */
  async updateTask(
    tenantId: string,
    taskId: string,
    dto: UpdateTaskDto,
  ): Promise<TaskResponse> {
    const existing = await this.prisma.task.findFirst({
      where: { id: taskId, tenantId },
    });

    if (!existing) {
      throw new NotFoundException('Task not found');
    }

    const task = await this.prisma.task.update({
      where: { id: taskId },
      data: {
        title: dto.title,
        description: dto.description,
        type: dto.type,
        status: dto.status,
        priority: dto.priority,
        assignedStaffId: dto.assignedStaffId,
        dueAt: dto.dueAt ? new Date(dto.dueAt) : undefined,
        requiresReview: dto.requiresReview,
      },
      include: {
        reminders: true,
      },
    });

    this.logger.log(`Task updated: ${taskId}`);

    // Emit realtime event
    this.emitTaskEvent(tenantId, 'task:updated', this.mapToResponse(task));

    return this.mapToResponse(task);
  }

  /**
   * Complete a task
   */
  async completeTask(
    tenantId: string,
    taskId: string,
    completedByStaffId: string,
    dto?: CompleteTaskDto,
  ): Promise<TaskResponse> {
    const existing = await this.prisma.task.findFirst({
      where: { id: taskId, tenantId },
    });

    if (!existing) {
      throw new NotFoundException('Task not found');
    }

    if (existing.status === 'completed') {
      throw new BadRequestException('Task is already completed');
    }

    const updateData: Prisma.TaskUpdateInput = {
      status: 'completed',
      completedAt: new Date(),
      completedByStaffId,
    };

    if (dto?.completionNotes) {
      const currentMetadata = (existing.metadata as Record<string, unknown>) || {};
      updateData.metadata = {
        ...currentMetadata,
        completionNotes: dto.completionNotes,
      };
    }

    const task = await this.prisma.task.update({
      where: { id: taskId },
      data: updateData,
      include: {
        reminders: true,
      },
    });

    this.logger.log(`Task completed: ${taskId} by staff ${completedByStaffId}`);

    // Emit realtime event
    this.emitTaskEvent(tenantId, 'task:completed', this.mapToResponse(task));

    return this.mapToResponse(task);
  }

  /**
   * Cancel a task
   */
  async cancelTask(
    tenantId: string,
    taskId: string,
    reason?: string,
  ): Promise<TaskResponse> {
    const existing = await this.prisma.task.findFirst({
      where: { id: taskId, tenantId },
    });

    if (!existing) {
      throw new NotFoundException('Task not found');
    }

    if (existing.status === 'completed') {
      throw new BadRequestException('Cannot cancel a completed task');
    }

    const currentMetadata = (existing.metadata as Record<string, unknown>) || {};

    const task = await this.prisma.task.update({
      where: { id: taskId },
      data: {
        status: 'cancelled',
        metadata: {
          ...currentMetadata,
          cancellationReason: reason,
          cancelledAt: new Date().toISOString(),
        },
      },
      include: {
        reminders: true,
      },
    });

    this.logger.log(`Task cancelled: ${taskId}`);

    // Also cancel pending reminders
    await this.prisma.reminder.updateMany({
      where: {
        taskId,
        status: 'pending',
      },
      data: {
        status: 'cancelled',
      },
    });

    // Emit realtime event
    this.emitTaskEvent(tenantId, 'task:cancelled', this.mapToResponse(task));

    return this.mapToResponse(task);
  }

  /**
   * Bulk update tasks
   */
  async bulkUpdateTasks(
    tenantId: string,
    dto: BulkUpdateTasksDto,
  ): Promise<{ updated: number }> {
    const updateData: Prisma.TaskUpdateManyMutationInput = {};

    if (dto.status) {
      updateData.status = dto.status;
    }
    if (dto.assignedStaffId) {
      updateData.assignedStaffId = dto.assignedStaffId;
    }
    if (dto.priority) {
      updateData.priority = dto.priority;
    }

    const result = await this.prisma.task.updateMany({
      where: {
        id: { in: dto.taskIds },
        tenantId,
      },
      data: updateData,
    });

    this.logger.log(`Bulk updated ${result.count} tasks`);

    // Emit realtime event
    this.emitTaskEvent(tenantId, 'tasks:bulk-updated', {
      taskIds: dto.taskIds,
      changes: dto,
    });

    return { updated: result.count };
  }

  /**
   * Delete a task
   */
  async deleteTask(tenantId: string, taskId: string): Promise<void> {
    const existing = await this.prisma.task.findFirst({
      where: { id: taskId, tenantId },
    });

    if (!existing) {
      throw new NotFoundException('Task not found');
    }

    await this.prisma.task.delete({
      where: { id: taskId },
    });

    this.logger.log(`Task deleted: ${taskId}`);

    // Emit realtime event
    this.emitTaskEvent(tenantId, 'task:deleted', { taskId });
  }

  /**
   * Approve an AI-extracted task (clear requires review flag)
   */
  async approveTask(tenantId: string, taskId: string): Promise<TaskResponse> {
    const existing = await this.prisma.task.findFirst({
      where: { id: taskId, tenantId },
    });

    if (!existing) {
      throw new NotFoundException('Task not found');
    }

    const task = await this.prisma.task.update({
      where: { id: taskId },
      data: {
        requiresReview: false,
      },
      include: {
        reminders: true,
      },
    });

    this.logger.log(`Task approved: ${taskId}`);

    return this.mapToResponse(task);
  }

  /**
   * Get task statistics for a tenant
   */
  async getTaskStatistics(tenantId: string): Promise<TaskStatistics> {
    const [
      total,
      pending,
      inProgress,
      completed,
      cancelled,
      overdue,
      requiresReview,
      byPriorityRaw,
      byTypeRaw,
      bySourceRaw,
    ] = await Promise.all([
      this.prisma.task.count({ where: { tenantId } }),
      this.prisma.task.count({ where: { tenantId, status: 'pending' } }),
      this.prisma.task.count({ where: { tenantId, status: 'in_progress' } }),
      this.prisma.task.count({ where: { tenantId, status: 'completed' } }),
      this.prisma.task.count({ where: { tenantId, status: 'cancelled' } }),
      this.prisma.task.count({
        where: {
          tenantId,
          status: { in: ['pending', 'in_progress'] },
          dueAt: { lt: new Date() },
        },
      }),
      this.prisma.task.count({ where: { tenantId, requiresReview: true } }),
      this.prisma.task.groupBy({
        by: ['priority'],
        where: { tenantId },
        _count: true,
      }),
      this.prisma.task.groupBy({
        by: ['type'],
        where: { tenantId },
        _count: true,
      }),
      this.prisma.task.groupBy({
        by: ['source'],
        where: { tenantId },
        _count: true,
      }),
    ]);

    // Transform grouped results
    const byPriority = {
      low: 0,
      medium: 0,
      high: 0,
      urgent: 0,
    };
    for (const item of byPriorityRaw) {
      const priority = item.priority as keyof typeof byPriority;
      if (priority in byPriority) {
        byPriority[priority] = item._count;
      }
    }

    const byType: Record<string, number> = {};
    for (const item of byTypeRaw) {
      byType[item.type] = item._count;
    }

    const bySource = {
      aiExtracted: 0,
      manual: 0,
      system: 0,
    };
    for (const item of bySourceRaw) {
      if (item.source === 'ai_extracted') {
        bySource.aiExtracted = item._count;
      } else if (item.source === 'manual') {
        bySource.manual = item._count;
      } else if (item.source === 'system') {
        bySource.system = item._count;
      }
    }

    return {
      total,
      pending,
      inProgress,
      completed,
      cancelled,
      overdue,
      requiresReview,
      byPriority,
      byType,
      bySource,
    };
  }

  /**
   * Get tasks for a specific call
   */
  async getTasksForCall(tenantId: string, callId: string): Promise<TaskResponse[]> {
    const tasks = await this.prisma.task.findMany({
      where: {
        tenantId,
        callId,
      },
      orderBy: {
        createdAt: 'desc',
      },
      include: {
        reminders: true,
      },
    });

    return tasks.map((task) => this.mapToResponse(task));
  }

  /**
   * Get tasks assigned to a staff member
   */
  async getTasksForStaff(
    tenantId: string,
    staffId: string,
    includeCompleted = false,
  ): Promise<TaskResponse[]> {
    const where: Prisma.TaskWhereInput = {
      tenantId,
      assignedStaffId: staffId,
    };

    if (!includeCompleted) {
      where.status = { in: ['pending', 'in_progress'] };
    }

    const tasks = await this.prisma.task.findMany({
      where,
      orderBy: [
        { priority: 'desc' },
        { dueAt: 'asc' },
      ],
      include: {
        reminders: true,
      },
    });

    return tasks.map((task) => this.mapToResponse(task));
  }

  /**
   * Map database task to response format
   */
  private mapToResponse(task: {
    id: string;
    tenantId: string;
    callId: string | null;
    customerId: string | null;
    assignedStaffId: string | null;
    createdByStaffId: string | null;
    title: string;
    description: string | null;
    type: string;
    status: string;
    priority: string;
    dueAt: Date | null;
    completedAt: Date | null;
    completedByStaffId: string | null;
    source: string;
    aiConfidence: number | null;
    requiresReview: boolean;
    metadata: unknown;
    createdAt: Date;
    updatedAt: Date;
    reminders?: Array<{
      id: string;
      tenantId: string;
      taskId: string | null;
      staffId: string;
      type: string;
      message: string;
      channel: string;
      scheduledFor: Date;
      sentAt: Date | null;
      status: string;
      failureReason: string | null;
      metadata: unknown;
      createdAt: Date;
    }>;
  }): TaskResponse {
    return {
      id: task.id,
      tenantId: task.tenantId,
      callId: task.callId,
      customerId: task.customerId,
      assignedStaffId: task.assignedStaffId,
      createdByStaffId: task.createdByStaffId,
      title: task.title,
      description: task.description,
      type: task.type as TaskResponse['type'],
      status: task.status as TaskResponse['status'],
      priority: task.priority as TaskResponse['priority'],
      dueAt: task.dueAt,
      completedAt: task.completedAt,
      completedByStaffId: task.completedByStaffId,
      source: task.source as TaskResponse['source'],
      aiConfidence: task.aiConfidence,
      requiresReview: task.requiresReview,
      metadata: (task.metadata as Record<string, unknown>) || {},
      createdAt: task.createdAt,
      updatedAt: task.updatedAt,
      reminders: task.reminders?.map((r) => ({
        id: r.id,
        tenantId: r.tenantId,
        taskId: r.taskId,
        staffId: r.staffId,
        type: r.type as ReminderType,
        message: r.message,
        channel: r.channel as ReminderChannel,
        scheduledFor: r.scheduledFor,
        sentAt: r.sentAt,
        status: r.status as ReminderStatus,
        failureReason: r.failureReason,
        metadata: (r.metadata as Record<string, unknown>) || {},
        createdAt: r.createdAt,
      })),
    };
  }

  /**
   * Emit task event via realtime service
   */
  private emitTaskEvent(tenantId: string, event: string, data: unknown): void {
    if (!this.realtimeService) {
      return;
    }
    try {
      this.realtimeService.emitToTenant(tenantId, event, data);
    } catch (error) {
      this.logger.warn(`Failed to emit task event: ${error}`);
    }
  }
}
