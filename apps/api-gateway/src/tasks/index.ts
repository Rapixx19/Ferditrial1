/**
 * Tasks Module Public API
 *
 * This module provides post-call task assignment and reminder functionality.
 *
 * Services:
 * - TasksService: CRUD operations for tasks
 * - ActionExtractorService: AI-powered extraction from call transcripts
 * - TaskAssignmentService: Auto-assignment with multiple strategies
 * - RemindersService: Reminder management
 * - PostCallProcessorService: Orchestrates post-call workflow
 */

// Module
export { TasksModule } from './tasks.module.js';

// Services
export { TasksService } from './tasks.service.js';
export { ActionExtractorService } from './action-extractor.service.js';
export type { ExtractedAction, ActionExtractionResult } from './action-extractor.service.js';
export { TaskAssignmentService } from './task-assignment.service.js';
export type { AssignmentResult, AssignmentStrategy } from './task-assignment.service.js';
export { RemindersService } from './reminders.service.js';
export { RemindersScheduler } from './reminders.scheduler.js';
export { PostCallProcessorService } from './post-call-processor.service.js';
export type {
  PostCallProcessingResult,
  PostCallProcessingOptions,
} from './post-call-processor.service.js';

// Controller
export { TasksController } from './tasks.controller.js';

// DTOs and Types
export {
  // Enums
  TaskType,
  TaskStatus,
  TaskPriority,
  TaskSource,
  ReminderChannel,
  ReminderType,
  ReminderStatus,
  // Create DTOs
  CreateTaskDto,
  CreateAiExtractedTaskDto,
  CreateReminderDto,
  // Update DTOs
  UpdateTaskDto,
  CompleteTaskDto,
  BulkUpdateTasksDto,
  // Query DTOs
  TaskQueryDto,
  // Response Types
  type TaskResponse,
  type ReminderResponse,
  type PaginatedTasksResponse,
  type TaskExtractionResult,
  type TaskStatistics,
} from './dto/task.dto.js';
