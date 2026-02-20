import 'reflect-metadata';
import {
  IsString,
  IsOptional,
  IsBoolean,
  IsNumber,
  IsUUID,
  IsEnum,
  IsDateString,
  IsArray,
  Min,
  Max,
} from 'class-validator';
import { Type } from 'class-transformer';

/**
 * Task type enumeration
 */
export enum TaskType {
  FOLLOW_UP = 'follow_up',
  SEND_DOCUMENT = 'send_document',
  CALLBACK = 'callback',
  APPOINTMENT = 'appointment',
  ACTION_ITEM = 'action_item',
  OTHER = 'other',
}

/**
 * Task status enumeration
 */
export enum TaskStatus {
  PENDING = 'pending',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
}

/**
 * Task priority enumeration
 */
export enum TaskPriority {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  URGENT = 'urgent',
}

/**
 * Task source enumeration
 */
export enum TaskSource {
  AI_EXTRACTED = 'ai_extracted',
  MANUAL = 'manual',
  SYSTEM = 'system',
}

/**
 * Reminder channel enumeration
 */
export enum ReminderChannel {
  EMAIL = 'email',
  SMS = 'sms',
  PUSH = 'push',
  DASHBOARD = 'dashboard',
}

/**
 * Reminder type enumeration
 */
export enum ReminderType {
  TASK_DUE = 'task_due',
  TASK_OVERDUE = 'task_overdue',
  FOLLOW_UP = 'follow_up',
}

/**
 * Reminder status enumeration
 */
export enum ReminderStatus {
  PENDING = 'pending',
  SENT = 'sent',
  FAILED = 'failed',
  CANCELLED = 'cancelled',
}

// ============================================================================
// CREATE DTOs
// ============================================================================

/**
 * DTO for creating a new task
 */
export class CreateTaskDto {
  @IsString()
  title!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsEnum(TaskType)
  type?: TaskType;

  @IsOptional()
  @IsEnum(TaskPriority)
  priority?: TaskPriority;

  @IsOptional()
  @IsUUID()
  callId?: string;

  @IsOptional()
  @IsUUID()
  customerId?: string;

  @IsOptional()
  @IsUUID()
  assignedStaffId?: string;

  @IsOptional()
  @IsDateString()
  dueAt?: string;

  @IsOptional()
  @IsBoolean()
  requiresReview?: boolean;
}

/**
 * DTO for creating a task extracted by AI
 */
export class CreateAiExtractedTaskDto extends CreateTaskDto {
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  aiConfidence?: number;

  @IsOptional()
  rawExtraction?: Record<string, unknown>;
}

/**
 * DTO for creating a reminder
 */
export class CreateReminderDto {
  @IsUUID()
  taskId!: string;

  @IsUUID()
  staffId!: string;

  @IsEnum(ReminderType)
  type!: ReminderType;

  @IsString()
  message!: string;

  @IsOptional()
  @IsEnum(ReminderChannel)
  channel?: ReminderChannel;

  @IsDateString()
  scheduledFor!: string;
}

// ============================================================================
// UPDATE DTOs
// ============================================================================

/**
 * DTO for updating a task
 */
export class UpdateTaskDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsEnum(TaskType)
  type?: TaskType;

  @IsOptional()
  @IsEnum(TaskStatus)
  status?: TaskStatus;

  @IsOptional()
  @IsEnum(TaskPriority)
  priority?: TaskPriority;

  @IsOptional()
  @IsUUID()
  assignedStaffId?: string;

  @IsOptional()
  @IsDateString()
  dueAt?: string;

  @IsOptional()
  @IsBoolean()
  requiresReview?: boolean;
}

/**
 * DTO for completing a task
 */
export class CompleteTaskDto {
  @IsOptional()
  @IsString()
  completionNotes?: string;
}

/**
 * DTO for bulk updating tasks
 */
export class BulkUpdateTasksDto {
  @IsArray()
  @IsUUID('4', { each: true })
  taskIds!: string[];

  @IsOptional()
  @IsEnum(TaskStatus)
  status?: TaskStatus;

  @IsOptional()
  @IsUUID()
  assignedStaffId?: string;

  @IsOptional()
  @IsEnum(TaskPriority)
  priority?: TaskPriority;
}

// ============================================================================
// QUERY DTOs
// ============================================================================

/**
 * DTO for querying tasks with filters
 */
export class TaskQueryDto {
  @IsOptional()
  @IsEnum(TaskStatus)
  status?: TaskStatus;

  @IsOptional()
  @IsEnum(TaskType)
  type?: TaskType;

  @IsOptional()
  @IsEnum(TaskPriority)
  priority?: TaskPriority;

  @IsOptional()
  @IsEnum(TaskSource)
  source?: TaskSource;

  @IsOptional()
  @IsUUID()
  assignedStaffId?: string;

  @IsOptional()
  @IsUUID()
  customerId?: string;

  @IsOptional()
  @IsUUID()
  callId?: string;

  @IsOptional()
  @IsBoolean()
  requiresReview?: boolean;

  @IsOptional()
  @IsBoolean()
  overdue?: boolean;

  @IsOptional()
  @IsDateString()
  dueBefore?: string;

  @IsOptional()
  @IsDateString()
  dueAfter?: string;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(100)
  @Type(() => Number)
  limit?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  offset?: number;

  @IsOptional()
  @IsString()
  sortBy?: 'createdAt' | 'dueAt' | 'priority' | 'status';

  @IsOptional()
  @IsString()
  sortOrder?: 'asc' | 'desc';
}

// ============================================================================
// RESPONSE INTERFACES
// ============================================================================

/**
 * Task response interface
 */
export interface TaskResponse {
  id: string;
  tenantId: string;
  callId: string | null;
  customerId: string | null;
  assignedStaffId: string | null;
  createdByStaffId: string | null;
  title: string;
  description: string | null;
  type: TaskType;
  status: TaskStatus;
  priority: TaskPriority;
  dueAt: Date | null;
  completedAt: Date | null;
  completedByStaffId: string | null;
  source: TaskSource;
  aiConfidence: number | null;
  requiresReview: boolean;
  metadata: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
  reminders?: ReminderResponse[];
}

/**
 * Reminder response interface
 */
export interface ReminderResponse {
  id: string;
  tenantId: string;
  taskId: string | null;
  staffId: string;
  type: ReminderType;
  message: string;
  channel: ReminderChannel;
  scheduledFor: Date;
  sentAt: Date | null;
  status: ReminderStatus;
  failureReason: string | null;
  metadata: Record<string, unknown>;
  createdAt: Date;
}

/**
 * Paginated tasks response
 */
export interface PaginatedTasksResponse {
  tasks: TaskResponse[];
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
}

/**
 * Task extraction result from AI
 */
export interface TaskExtractionResult {
  tasks: CreateAiExtractedTaskDto[];
  callId: string;
  extractedAt: Date;
  model: string;
  processingTimeMs: number;
}

/**
 * Task statistics for dashboard
 */
export interface TaskStatistics {
  total: number;
  pending: number;
  inProgress: number;
  completed: number;
  cancelled: number;
  overdue: number;
  requiresReview: number;
  byPriority: {
    low: number;
    medium: number;
    high: number;
    urgent: number;
  };
  byType: Record<string, number>;
  bySource: {
    aiExtracted: number;
    manual: number;
    system: number;
  };
}
