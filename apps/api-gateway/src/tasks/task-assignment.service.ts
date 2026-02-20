import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import { TaskType, TaskPriority } from './dto/task.dto.js';

/**
 * Staff member available for assignment
 */
interface AssignableStaff {
  id: string;
  name: string;
  email: string;
  role: string;
  activeTaskCount: number;
  skills?: string[];
}

/**
 * Assignment result
 */
export interface AssignmentResult {
  staffId: string;
  staffName: string;
  reason: string;
  confidence: number;
}

/**
 * Assignment strategy
 */
export type AssignmentStrategy = 'round_robin' | 'least_busy' | 'skill_based' | 'manual';

/**
 * Service for assigning tasks to staff members
 */
@Injectable()
export class TaskAssignmentService {
  private readonly logger = new Logger(TaskAssignmentService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Auto-assign a task to the best available staff member
   */
  async autoAssignTask(
    tenantId: string,
    taskType: TaskType,
    priority: TaskPriority,
    customerId?: string,
    strategy: AssignmentStrategy = 'least_busy',
  ): Promise<AssignmentResult | null> {
    try {
      // Get available staff members
      const availableStaff = await this.getAvailableStaff(tenantId);

      if (availableStaff.length === 0) {
        this.logger.warn(`No available staff for task assignment in tenant ${tenantId}`);
        return null;
      }

      // Try to find staff who previously handled this customer
      if (customerId) {
        const previousHandler = await this.findPreviousHandler(tenantId, customerId);
        if (previousHandler) {
          return {
            staffId: previousHandler.id,
            staffName: previousHandler.name,
            reason: 'Previously handled this customer',
            confidence: 0.9,
          };
        }
      }

      // Apply assignment strategy
      switch (strategy) {
        case 'skill_based':
          return this.assignBySkill(availableStaff, taskType);
        case 'round_robin':
          return this.assignRoundRobin(tenantId, availableStaff);
        case 'least_busy':
        default:
          return this.assignLeastBusy(availableStaff, priority);
      }
    } catch (error) {
      this.logger.error(`Failed to auto-assign task: ${error}`);
      return null;
    }
  }

  /**
   * Get available staff members for assignment
   */
  private async getAvailableStaff(tenantId: string): Promise<AssignableStaff[]> {
    const staff = await this.prisma.staff.findMany({
      where: {
        tenantId,
        active: true,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        specialties: true,
      },
    });

    // Get active task counts for all staff in a single query using groupBy
    // This avoids N+1 queries by fetching counts for all staff at once
    const staffIds = staff.map((s) => s.id);
    const taskCounts = await this.prisma.task.groupBy({
      by: ['assignedStaffId'],
      where: {
        tenantId,
        assignedStaffId: { in: staffIds },
        status: { in: ['pending', 'in_progress'] },
      },
      _count: { id: true },
    });

    // Build a map for O(1) lookup
    const countMap = new Map(
      taskCounts.map((tc) => [tc.assignedStaffId, tc._count.id]),
    );

    const staffWithTaskCounts = staff.map((s) => ({
      id: s.id,
      name: s.name || 'Unknown',
      email: s.email || '',
      role: s.role || 'staff',
      activeTaskCount: countMap.get(s.id) || 0,
      skills: s.specialties || [],
    }));

    return staffWithTaskCounts;
  }

  /**
   * Find staff who previously handled a customer
   */
  private async findPreviousHandler(
    tenantId: string,
    customerId: string,
  ): Promise<AssignableStaff | null> {
    // Find the most recent completed task for this customer
    const recentTask = await this.prisma.task.findFirst({
      where: {
        tenantId,
        customerId,
        status: 'completed',
        assignedStaffId: { not: null },
      },
      orderBy: { completedAt: 'desc' },
      select: { assignedStaffId: true },
    });

    if (!recentTask?.assignedStaffId) {
      return null;
    }

    // Verify staff is still active
    const staff = await this.prisma.staff.findFirst({
      where: {
        id: recentTask.assignedStaffId,
        tenantId,
        active: true,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
      },
    });

    if (!staff) {
      return null;
    }

    const activeTaskCount = await this.prisma.task.count({
      where: {
        tenantId,
        assignedStaffId: staff.id,
        status: { in: ['pending', 'in_progress'] },
      },
    });

    return {
      id: staff.id,
      name: staff.name || 'Unknown',
      email: staff.email || '',
      role: staff.role || 'staff',
      activeTaskCount,
    };
  }

  /**
   * Assign to staff member with fewest active tasks
   */
  private assignLeastBusy(
    staff: AssignableStaff[],
    priority: TaskPriority,
  ): AssignmentResult {
    // Sort by active task count (ascending)
    const sorted = [...staff].sort((a, b) => a.activeTaskCount - b.activeTaskCount);

    // For urgent tasks, consider only staff with <5 active tasks
    if (priority === TaskPriority.URGENT || priority === TaskPriority.HIGH) {
      const lessLoaded = sorted.filter((s) => s.activeTaskCount < 5);
      if (lessLoaded.length > 0) {
        const selected = lessLoaded[0];
        return {
          staffId: selected.id,
          staffName: selected.name,
          reason: `Least busy (${selected.activeTaskCount} active tasks) - prioritized for ${priority} task`,
          confidence: 0.8,
        };
      }
    }

    const selected = sorted[0];
    return {
      staffId: selected.id,
      staffName: selected.name,
      reason: `Least busy with ${selected.activeTaskCount} active tasks`,
      confidence: 0.7,
    };
  }

  /**
   * Assign based on skills matching task type
   */
  private assignBySkill(
    staff: AssignableStaff[],
    taskType: TaskType,
  ): AssignmentResult {
    // Map task types to relevant skills
    const skillMapping: Record<TaskType, string[]> = {
      [TaskType.CALLBACK]: ['customer_service', 'phone', 'sales'],
      [TaskType.SEND_DOCUMENT]: ['documentation', 'admin', 'sales'],
      [TaskType.FOLLOW_UP]: ['customer_service', 'sales', 'account_management'],
      [TaskType.APPOINTMENT]: ['scheduling', 'customer_service', 'reception'],
      [TaskType.ACTION_ITEM]: ['general'],
      [TaskType.OTHER]: ['general'],
    };

    const relevantSkills = skillMapping[taskType] || ['general'];

    // Score staff by skill match
    const scored = staff.map((s) => {
      const matchedSkills = s.skills?.filter((skill) =>
        relevantSkills.some((rs) => skill.toLowerCase().includes(rs)),
      ) || [];

      return {
        ...s,
        score: matchedSkills.length * 10 - s.activeTaskCount,
      };
    });

    // Sort by score (descending)
    const sorted = scored.sort((a, b) => b.score - a.score);
    const selected = sorted[0];

    return {
      staffId: selected.id,
      staffName: selected.name,
      reason: `Best skill match for ${taskType} task`,
      confidence: selected.score > 0 ? 0.85 : 0.6,
    };
  }

  /**
   * Round-robin assignment
   */
  private async assignRoundRobin(
    tenantId: string,
    staff: AssignableStaff[],
  ): Promise<AssignmentResult> {
    // Get the last assigned staff ID from tenant metadata or cache
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { settings: true },
    });

    const settings = tenant?.settings as Record<string, unknown> | null;
    const lastAssignedIndex = (settings?.lastRoundRobinIndex as number) || 0;

    // Calculate next index
    const nextIndex = (lastAssignedIndex + 1) % staff.length;
    const selected = staff[nextIndex];

    // Update tenant settings with new index
    await this.prisma.tenant.update({
      where: { id: tenantId },
      data: {
        settings: {
          ...(settings || {}),
          lastRoundRobinIndex: nextIndex,
        },
      },
    });

    return {
      staffId: selected.id,
      staffName: selected.name,
      reason: 'Round-robin assignment',
      confidence: 0.7,
    };
  }

  /**
   * Reassign a task to a different staff member
   */
  async reassignTask(
    tenantId: string,
    taskId: string,
    newStaffId: string,
    reason?: string,
  ): Promise<void> {
    const task = await this.prisma.task.findFirst({
      where: { id: taskId, tenantId },
    });

    if (!task) {
      throw new Error('Task not found');
    }

    const oldStaffId = task.assignedStaffId;

    await this.prisma.task.update({
      where: { id: taskId },
      data: {
        assignedStaffId: newStaffId,
        metadata: {
          ...((task.metadata as Record<string, unknown>) || {}),
          reassignment: {
            from: oldStaffId,
            to: newStaffId,
            reason: reason || 'Manual reassignment',
            at: new Date().toISOString(),
          },
        },
      },
    });

    this.logger.log(
      `Task ${taskId} reassigned from ${oldStaffId || 'unassigned'} to ${newStaffId}`,
    );
  }

  /**
   * Get workload statistics for staff
   */
  async getStaffWorkload(tenantId: string): Promise<
    Array<{
      staffId: string;
      staffName: string;
      pendingTasks: number;
      inProgressTasks: number;
      completedToday: number;
      overdueTasks: number;
    }>
  > {
    const staff = await this.prisma.staff.findMany({
      where: { tenantId, active: true },
      select: { id: true, name: true },
    });

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const staffIds = staff.map((s) => s.id);

    // Use parallel groupBy queries instead of N+1 queries
    // This reduces 4*N queries to just 4 queries
    const [pendingCounts, inProgressCounts, completedTodayCounts, overdueCounts] = await Promise.all([
      this.prisma.task.groupBy({
        by: ['assignedStaffId'],
        where: { tenantId, assignedStaffId: { in: staffIds }, status: 'pending' },
        _count: { id: true },
      }),
      this.prisma.task.groupBy({
        by: ['assignedStaffId'],
        where: { tenantId, assignedStaffId: { in: staffIds }, status: 'in_progress' },
        _count: { id: true },
      }),
      this.prisma.task.groupBy({
        by: ['assignedStaffId'],
        where: {
          tenantId,
          assignedStaffId: { in: staffIds },
          status: 'completed',
          completedAt: { gte: today },
        },
        _count: { id: true },
      }),
      this.prisma.task.groupBy({
        by: ['assignedStaffId'],
        where: {
          tenantId,
          assignedStaffId: { in: staffIds },
          status: { in: ['pending', 'in_progress'] },
          dueAt: { lt: new Date() },
        },
        _count: { id: true },
      }),
    ]);

    // Build maps for O(1) lookup
    const pendingMap = new Map(pendingCounts.map((c) => [c.assignedStaffId, c._count.id]));
    const inProgressMap = new Map(inProgressCounts.map((c) => [c.assignedStaffId, c._count.id]));
    const completedTodayMap = new Map(completedTodayCounts.map((c) => [c.assignedStaffId, c._count.id]));
    const overdueMap = new Map(overdueCounts.map((c) => [c.assignedStaffId, c._count.id]));

    return staff.map((s) => ({
      staffId: s.id,
      staffName: s.name || 'Unknown',
      pendingTasks: pendingMap.get(s.id) || 0,
      inProgressTasks: inProgressMap.get(s.id) || 0,
      completedToday: completedTodayMap.get(s.id) || 0,
      overdueTasks: overdueMap.get(s.id) || 0,
    }));
  }
}
