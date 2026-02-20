import { Module, forwardRef } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { DatabaseModule } from '../database/database.module.js';
import { TasksService } from './tasks.service.js';
import { TasksController } from './tasks.controller.js';
import { ActionExtractorService } from './action-extractor.service.js';
import { TaskAssignmentService } from './task-assignment.service.js';
import { RemindersService } from './reminders.service.js';
import { RemindersScheduler } from './reminders.scheduler.js';
import { PostCallProcessorService } from './post-call-processor.service.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { AiClientModule } from '../ai-client/ai-client.module.js';
import { RealtimeModule } from '../realtime/realtime.module.js';
import { IntegrationsModule } from '../integrations/integrations.module.js';

/**
 * Tasks Module
 *
 * Provides comprehensive post-call task management functionality:
 *
 * Services:
 * - TasksService: CRUD operations for tasks
 * - ActionExtractorService: AI-powered extraction from call transcripts
 * - TaskAssignmentService: Auto-assignment with multiple strategies
 * - RemindersService: Reminder management (create, cancel, send)
 * - RemindersScheduler: Cron-based reminder processing
 * - PostCallProcessorService: Orchestrates post-call workflow
 *
 * Features:
 * - AI-powered task extraction from call transcripts
 * - Multiple assignment strategies (round_robin, least_busy, skill_based)
 * - Multi-channel reminders (email, SMS, dashboard)
 * - Automatic overdue task detection
 * - Realtime dashboard updates
 */
@Module({
  imports: [
    ConfigModule,
    ScheduleModule.forRoot(),
    DatabaseModule,
    forwardRef(() => NotificationsModule),
    forwardRef(() => IntegrationsModule),
    forwardRef(() => RealtimeModule),
    forwardRef(() => AiClientModule),
  ],
  controllers: [TasksController],
  providers: [
    TasksService,
    ActionExtractorService,
    TaskAssignmentService,
    RemindersService,
    RemindersScheduler,
    PostCallProcessorService,
  ],
  exports: [
    TasksService,
    PostCallProcessorService,
    ActionExtractorService,
    TaskAssignmentService,
    RemindersService,
  ],
})
export class TasksModule {}
