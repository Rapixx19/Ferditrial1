import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { TasksService } from './tasks.service.js';
import { RemindersService } from './reminders.service.js';
import { PostCallProcessorService } from './post-call-processor.service.js';
import {
  CreateTaskDto,
  UpdateTaskDto,
  CompleteTaskDto,
  BulkUpdateTasksDto,
  TaskQueryDto,
  CreateReminderDto,
  TaskResponse,
  PaginatedTasksResponse,
  TaskStatistics,
  ReminderResponse,
} from './dto/task.dto.js';
import type { PostCallProcessingResult } from './post-call-processor.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles, UserRoles } from '../common/decorators/roles.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';

interface AuthenticatedUser {
  id: string;
  tenantId: string;
  role: string;
  staffId?: string;
}

/**
 * Controller for managing post-call tasks and reminders
 */
@ApiTags('Tasks')
@Controller('tasks')
@UseGuards(JwtAuthGuard, RolesGuard)
export class TasksController {
  constructor(
    private readonly tasksService: TasksService,
    private readonly remindersService: RemindersService,
    private readonly postCallProcessor: PostCallProcessorService,
  ) {}

  // ============================================================================
  // TASK ENDPOINTS
  // ============================================================================

  /**
   * Create a new task
   */
  @Post()
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async createTask(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateTaskDto,
  ): Promise<TaskResponse> {
    return this.tasksService.createTask(user.tenantId, dto, user.staffId);
  }

  /**
   * List tasks with filtering and pagination
   */
  @Get()
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async listTasks(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: TaskQueryDto,
  ): Promise<PaginatedTasksResponse> {
    return this.tasksService.listTasks(user.tenantId, query);
  }

  /**
   * Get task statistics for dashboard
   */
  @Get('statistics')
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER)
  async getTaskStatistics(@CurrentUser() user: AuthenticatedUser): Promise<TaskStatistics> {
    return this.tasksService.getTaskStatistics(user.tenantId);
  }

  /**
   * Get tasks assigned to the current user
   */
  @Get('my-tasks')
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async getMyTasks(
    @CurrentUser() user: AuthenticatedUser,
    @Query('includeCompleted') includeCompleted?: string,
  ): Promise<TaskResponse[]> {
    if (!user.staffId) {
      return [];
    }
    return this.tasksService.getTasksForStaff(
      user.tenantId,
      user.staffId,
      includeCompleted === 'true',
    );
  }

  /**
   * Get tasks requiring review (AI-extracted with low confidence)
   */
  @Get('review-queue')
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER)
  async getReviewQueue(@CurrentUser() user: AuthenticatedUser): Promise<PaginatedTasksResponse> {
    return this.tasksService.listTasks(user.tenantId, {
      requiresReview: true,
      sortBy: 'createdAt',
      sortOrder: 'desc',
    });
  }

  /**
   * Get overdue tasks
   */
  @Get('overdue')
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async getOverdueTasks(@CurrentUser() user: AuthenticatedUser): Promise<PaginatedTasksResponse> {
    return this.tasksService.listTasks(user.tenantId, {
      overdue: true,
      sortBy: 'dueAt',
      sortOrder: 'asc',
    });
  }

  /**
   * Get a task by ID
   */
  @Get(':taskId')
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async getTask(
    @CurrentUser() user: AuthenticatedUser,
    @Param('taskId') taskId: string,
  ): Promise<TaskResponse> {
    return this.tasksService.getTask(user.tenantId, taskId);
  }

  /**
   * Update a task
   */
  @Patch(':taskId')
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async updateTask(
    @CurrentUser() user: AuthenticatedUser,
    @Param('taskId') taskId: string,
    @Body() dto: UpdateTaskDto,
  ): Promise<TaskResponse> {
    return this.tasksService.updateTask(user.tenantId, taskId, dto);
  }

  /**
   * Complete a task
   */
  @Post(':taskId/complete')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async completeTask(
    @CurrentUser() user: AuthenticatedUser,
    @Param('taskId') taskId: string,
    @Body() dto?: CompleteTaskDto,
  ): Promise<TaskResponse> {
    const completedByStaffId = user.staffId || user.id;
    return this.tasksService.completeTask(user.tenantId, taskId, completedByStaffId, dto);
  }

  /**
   * Cancel a task
   */
  @Post(':taskId/cancel')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER)
  async cancelTask(
    @CurrentUser() user: AuthenticatedUser,
    @Param('taskId') taskId: string,
    @Body() body?: { reason?: string },
  ): Promise<TaskResponse> {
    return this.tasksService.cancelTask(user.tenantId, taskId, body?.reason);
  }

  /**
   * Approve an AI-extracted task (clear requires review flag)
   */
  @Post(':taskId/approve')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER)
  async approveTask(
    @CurrentUser() user: AuthenticatedUser,
    @Param('taskId') taskId: string,
  ): Promise<TaskResponse> {
    return this.tasksService.approveTask(user.tenantId, taskId);
  }

  /**
   * Delete a task
   */
  @Delete(':taskId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER)
  async deleteTask(
    @CurrentUser() user: AuthenticatedUser,
    @Param('taskId') taskId: string,
  ): Promise<void> {
    await this.tasksService.deleteTask(user.tenantId, taskId);
  }

  /**
   * Bulk update tasks
   */
  @Post('bulk-update')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER)
  async bulkUpdateTasks(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: BulkUpdateTasksDto,
  ): Promise<{ updated: number }> {
    return this.tasksService.bulkUpdateTasks(user.tenantId, dto);
  }

  // ============================================================================
  // CALL-RELATED TASK ENDPOINTS
  // ============================================================================

  /**
   * Get tasks for a specific call
   */
  @Get('by-call/:callId')
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async getTasksForCall(
    @CurrentUser() user: AuthenticatedUser,
    @Param('callId') callId: string,
  ): Promise<TaskResponse[]> {
    return this.tasksService.getTasksForCall(user.tenantId, callId);
  }

  /**
   * Extract tasks from a call transcript
   */
  @Post('extract-from-call/:callId')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER)
  async extractTasksFromCall(
    @CurrentUser() user: AuthenticatedUser,
    @Param('callId') callId: string,
    @Body() body: { transcript: string; customerId?: string },
  ): Promise<PostCallProcessingResult> {
    return this.postCallProcessor.processCompletedCall(
      user.tenantId,
      callId,
      body.transcript,
      body.customerId,
    );
  }

  // ============================================================================
  // STAFF-RELATED TASK ENDPOINTS
  // ============================================================================

  /**
   * Get tasks assigned to a specific staff member
   */
  @Get('by-staff/:staffId')
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER)
  async getTasksForStaff(
    @CurrentUser() user: AuthenticatedUser,
    @Param('staffId') staffId: string,
    @Query('includeCompleted') includeCompleted?: string,
  ): Promise<TaskResponse[]> {
    return this.tasksService.getTasksForStaff(
      user.tenantId,
      staffId,
      includeCompleted === 'true',
    );
  }

  // ============================================================================
  // REMINDER ENDPOINTS
  // ============================================================================

  /**
   * Get upcoming reminders for the current user
   * NOTE: This route must come BEFORE :taskId routes to avoid conflict
   */
  @Get('reminders/upcoming')
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async getUpcomingReminders(
    @CurrentUser() user: AuthenticatedUser,
    @Query('limit') limit?: string,
  ): Promise<ReminderResponse[]> {
    if (!user.staffId) {
      return [];
    }
    return this.remindersService.getUpcomingReminders(
      user.tenantId,
      user.staffId,
      limit ? parseInt(limit, 10) : 10,
    );
  }

  /**
   * Cancel a reminder
   */
  @Delete('reminders/:reminderId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER)
  async cancelReminder(
    @CurrentUser() user: AuthenticatedUser,
    @Param('reminderId') reminderId: string,
  ): Promise<void> {
    await this.remindersService.cancelReminder(user.tenantId, reminderId);
  }

  /**
   * Create a reminder for a task
   */
  @Post(':taskId/reminders')
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async createReminder(
    @CurrentUser() user: AuthenticatedUser,
    @Param('taskId') taskId: string,
    @Body() dto: Omit<CreateReminderDto, 'taskId'>,
  ): Promise<ReminderResponse> {
    return this.remindersService.createReminder(user.tenantId, {
      ...dto,
      taskId,
    });
  }

  /**
   * Get reminders for a task
   */
  @Get(':taskId/reminders')
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async getRemindersForTask(
    @CurrentUser() user: AuthenticatedUser,
    @Param('taskId') taskId: string,
  ): Promise<ReminderResponse[]> {
    return this.remindersService.getRemindersForTask(user.tenantId, taskId);
  }
}
