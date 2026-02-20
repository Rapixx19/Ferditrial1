import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import { ActionExtractorService, ExtractedAction } from './action-extractor.service.js';
import { TaskAssignmentService, AssignmentStrategy } from './task-assignment.service.js';
import { RemindersService } from './reminders.service.js';
import { TasksService } from './tasks.service.js';
import { TaskResponse, TaskPriority, TaskType } from './dto/task.dto.js';

/**
 * Result of processing a call
 */
export interface PostCallProcessingResult {
  callId: string;
  extractedActions: number;
  tasksCreated: number;
  tasksAssigned: number;
  remindersCreated: number;
  processingTimeMs: number;
  errors: string[];
}

/**
 * Options for post-call processing
 */
export interface PostCallProcessingOptions {
  autoAssign?: boolean;
  assignmentStrategy?: AssignmentStrategy;
  createReminders?: boolean;
  requireReviewThreshold?: number;
}

const DEFAULT_OPTIONS: PostCallProcessingOptions = {
  autoAssign: true,
  assignmentStrategy: 'least_busy',
  createReminders: true,
  requireReviewThreshold: 0.7,
};

/**
 * Service for processing calls after they end
 * Orchestrates action extraction, task creation, assignment, and reminders
 */
@Injectable()
export class PostCallProcessorService {
  private readonly logger = new Logger(PostCallProcessorService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly actionExtractor: ActionExtractorService,
    private readonly taskAssignment: TaskAssignmentService,
    private readonly reminders: RemindersService,
    private readonly tasks: TasksService,
  ) {}

  /**
   * Process a completed call - extract actions, create tasks, assign, and set up reminders
   */
  async processCompletedCall(
    tenantId: string,
    callId: string,
    transcript: string,
    customerId?: string,
    options: PostCallProcessingOptions = {},
  ): Promise<PostCallProcessingResult> {
    const startTime = Date.now();
    const opts = { ...DEFAULT_OPTIONS, ...options };
    const errors: string[] = [];

    const result: PostCallProcessingResult = {
      callId,
      extractedActions: 0,
      tasksCreated: 0,
      tasksAssigned: 0,
      remindersCreated: 0,
      processingTimeMs: 0,
      errors: [],
    };

    try {
      this.logger.log(`Processing completed call ${callId} for tenant ${tenantId}`);

      // Step 1: Extract actions from transcript
      const extractionResult = await this.actionExtractor.extractActions(
        transcript,
        callId,
        tenantId,
      );

      result.extractedActions = extractionResult.actions.length;

      if (extractionResult.actions.length === 0) {
        this.logger.log(`No actions extracted from call ${callId}`);
        result.processingTimeMs = Date.now() - startTime;
        return result;
      }

      this.logger.log(
        `Extracted ${extractionResult.actions.length} actions from call ${callId} using ${extractionResult.model}`,
      );

      // Step 2: Create tasks from extracted actions
      const createdTasks: TaskResponse[] = [];

      for (const action of extractionResult.actions) {
        try {
          const task = await this.createTaskFromAction(
            tenantId,
            callId,
            action,
            customerId,
            opts.requireReviewThreshold || 0.7,
          );
          createdTasks.push(task);
          result.tasksCreated++;
        } catch (error) {
          const errorMsg = `Failed to create task for action "${action.title}": ${error}`;
          this.logger.error(errorMsg);
          errors.push(errorMsg);
        }
      }

      // Step 3: Auto-assign tasks if enabled
      if (opts.autoAssign && createdTasks.length > 0) {
        for (const task of createdTasks) {
          try {
            const assigned = await this.assignTaskToStaff(
              tenantId,
              task,
              customerId,
              opts.assignmentStrategy || 'least_busy',
            );
            if (assigned) {
              result.tasksAssigned++;
            }
          } catch (error) {
            const errorMsg = `Failed to assign task ${task.id}: ${error}`;
            this.logger.error(errorMsg);
            errors.push(errorMsg);
          }
        }
      }

      // Step 4: Create reminders for assigned tasks with due dates
      if (opts.createReminders) {
        for (const task of createdTasks) {
          try {
            const remindersCreated = await this.createTaskReminders(tenantId, task);
            result.remindersCreated += remindersCreated;
          } catch (error) {
            const errorMsg = `Failed to create reminders for task ${task.id}: ${error}`;
            this.logger.error(errorMsg);
            errors.push(errorMsg);
          }
        }
      }

      result.errors = errors;
      result.processingTimeMs = Date.now() - startTime;

      this.logger.log(
        `Completed processing call ${callId}: ` +
          `${result.tasksCreated} tasks created, ` +
          `${result.tasksAssigned} assigned, ` +
          `${result.remindersCreated} reminders in ${result.processingTimeMs}ms`,
      );

      return result;
    } catch (error) {
      this.logger.error(`Error processing call ${callId}: ${error}`);
      result.errors = [...errors, `Processing failed: ${error}`];
      result.processingTimeMs = Date.now() - startTime;
      return result;
    }
  }

  /**
   * Create a task from an extracted action
   */
  private async createTaskFromAction(
    tenantId: string,
    callId: string,
    action: ExtractedAction,
    customerId?: string,
    requireReviewThreshold = 0.7,
  ): Promise<TaskResponse> {
    // Calculate due date if provided
    let dueAt: Date | undefined;
    if (action.dueDate) {
      try {
        dueAt = new Date(action.dueDate);
        // If the date is in the past, set it to 24 hours from now
        if (dueAt < new Date()) {
          dueAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
        }
      } catch {
        // Default to 24-48 hours based on priority
        const hoursFromNow = action.priority === TaskPriority.URGENT ? 24 : 48;
        dueAt = new Date(Date.now() + hoursFromNow * 60 * 60 * 1000);
      }
    } else {
      // Default due date based on priority
      const defaultHours: Record<TaskPriority, number> = {
        [TaskPriority.URGENT]: 4,
        [TaskPriority.HIGH]: 24,
        [TaskPriority.MEDIUM]: 48,
        [TaskPriority.LOW]: 72,
      };
      dueAt = new Date(Date.now() + (defaultHours[action.priority] || 48) * 60 * 60 * 1000);
    }

    return this.tasks.create(tenantId, {
      title: action.title,
      description: action.description,
      type: action.type,
      priority: action.priority,
      dueAt: dueAt.toISOString(),
      callId,
      customerId,
      source: 'ai_extracted',
      aiConfidence: action.confidence,
      requiresReview: action.confidence < requireReviewThreshold,
      metadata: {
        extractedAction: action.rawExtraction,
        assigneeHint: action.assigneeHint,
      },
    });
  }

  /**
   * Assign a task to appropriate staff
   */
  private async assignTaskToStaff(
    tenantId: string,
    task: TaskResponse,
    customerId?: string,
    strategy: AssignmentStrategy = 'least_busy',
  ): Promise<boolean> {
    // Skip if task already has an assigned staff
    if (task.assignedStaffId) {
      return true;
    }

    const assignment = await this.taskAssignment.autoAssignTask(
      tenantId,
      task.type as TaskType,
      task.priority as TaskPriority,
      customerId,
      strategy,
    );

    if (!assignment) {
      this.logger.warn(`No staff available to assign task ${task.id}`);
      return false;
    }

    // Update the task with the assignment
    await this.tasks.update(tenantId, task.id, {
      assignedStaffId: assignment.staffId,
      metadata: {
        ...((task.metadata as Record<string, unknown>) || {}),
        assignment: {
          staffId: assignment.staffId,
          staffName: assignment.staffName,
          reason: assignment.reason,
          confidence: assignment.confidence,
          assignedAt: new Date().toISOString(),
        },
      },
    });

    this.logger.debug(
      `Assigned task ${task.id} to ${assignment.staffName} (${assignment.reason})`,
    );

    return true;
  }

  /**
   * Create automatic reminders for a task
   */
  private async createTaskReminders(tenantId: string, task: TaskResponse): Promise<number> {
    // Only create reminders for tasks with assigned staff and due dates
    if (!task.assignedStaffId || !task.dueAt) {
      return 0;
    }

    const reminders = await this.reminders.createAutomaticReminders(
      tenantId,
      task.id,
      task.assignedStaffId,
      new Date(task.dueAt),
    );

    return reminders.length;
  }

  /**
   * Reprocess a call (useful for retrying failed extractions)
   */
  async reprocessCall(
    tenantId: string,
    callId: string,
    options?: PostCallProcessingOptions,
  ): Promise<PostCallProcessingResult> {
    // Get the call with its transcript
    const call = await this.prisma.call.findFirst({
      where: { id: callId, tenantId },
      select: {
        id: true,
        tenantId: true,
        customerId: true,
        transcript: true,
      },
    });

    if (!call) {
      throw new Error('Call not found');
    }

    if (!call.transcript) {
      throw new Error('Call has no transcript');
    }

    // Cancel existing tasks from this call if any
    await this.prisma.task.updateMany({
      where: {
        tenantId,
        callId,
        status: 'pending',
      },
      data: {
        status: 'cancelled',
      },
    });

    // Process the call again
    return this.processCompletedCall(
      tenantId,
      callId,
      call.transcript,
      call.customerId || undefined,
      options,
    );
  }

  /**
   * Get processing statistics for a tenant
   */
  async getProcessingStats(tenantId: string, days = 7): Promise<{
    totalCallsProcessed: number;
    totalTasksCreated: number;
    totalTasksAssigned: number;
    averageActionsPerCall: number;
    tasksByType: Record<string, number>;
    tasksByPriority: Record<string, number>;
  }> {
    const since = new Date();
    since.setDate(since.getDate() - days);

    // Get tasks created from AI extraction in the period
    const tasks = await this.prisma.task.findMany({
      where: {
        tenantId,
        source: 'ai_extracted',
        createdAt: { gte: since },
      },
      select: {
        id: true,
        callId: true,
        type: true,
        priority: true,
        assignedStaffId: true,
      },
    });

    // Calculate statistics
    const uniqueCallIds = new Set(tasks.filter((t) => t.callId).map((t) => t.callId));
    const assignedTasks = tasks.filter((t) => t.assignedStaffId);

    const tasksByType: Record<string, number> = {};
    const tasksByPriority: Record<string, number> = {};

    for (const task of tasks) {
      tasksByType[task.type] = (tasksByType[task.type] || 0) + 1;
      tasksByPriority[task.priority] = (tasksByPriority[task.priority] || 0) + 1;
    }

    return {
      totalCallsProcessed: uniqueCallIds.size,
      totalTasksCreated: tasks.length,
      totalTasksAssigned: assignedTasks.length,
      averageActionsPerCall: uniqueCallIds.size > 0 ? tasks.length / uniqueCallIds.size : 0,
      tasksByType,
      tasksByPriority,
    };
  }
}
