import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../database/prisma.service.js';
import { RemindersService } from './reminders.service.js';

/**
 * Scheduler service for processing reminders via cron jobs
 * Separated from RemindersService to keep concerns isolated
 */
@Injectable()
export class RemindersScheduler {
  private readonly logger = new Logger(RemindersScheduler.name);
  private isProcessingReminders = false;
  private isCheckingOverdue = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly remindersService: RemindersService,
  ) {}

  /**
   * Process scheduled reminders every minute
   */
  @Cron(CronExpression.EVERY_MINUTE)
  async processScheduledReminders(): Promise<void> {
    // Prevent concurrent processing
    if (this.isProcessingReminders) {
      return;
    }

    this.isProcessingReminders = true;

    try {
      const now = new Date();

      // Find pending reminders that are due
      const dueReminders = await this.prisma.reminder.findMany({
        where: {
          status: 'pending',
          scheduledFor: { lte: now },
        },
        include: {
          task: {
            select: {
              id: true,
              title: true,
              tenantId: true,
              status: true,
            },
          },
        },
        take: 100, // Process in batches
      });

      if (dueReminders.length === 0) {
        return;
      }

      this.logger.log(`Processing ${dueReminders.length} due reminders`);

      for (const reminder of dueReminders) {
        try {
          // Skip if task is already completed or cancelled
          if (reminder.task?.status === 'completed' || reminder.task?.status === 'cancelled') {
            await this.prisma.reminder.update({
              where: { id: reminder.id },
              data: { status: 'cancelled' },
            });
            continue;
          }

          // Send the reminder
          await this.remindersService.sendReminder({
            id: reminder.id,
            tenantId: reminder.tenantId,
            staffId: reminder.staffId,
            message: reminder.message,
            channel: reminder.channel,
            taskId: reminder.taskId,
          });

          // Mark as sent
          await this.remindersService.markReminderSent(reminder.id);
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error';
          this.logger.error(`Failed to send reminder ${reminder.id}: ${errorMessage}`);

          await this.remindersService.markReminderFailed(reminder.id, errorMessage);
        }
      }
    } catch (error) {
      this.logger.error(`Error processing reminders: ${error}`);
    } finally {
      this.isProcessingReminders = false;
    }
  }

  /**
   * Check for overdue tasks every hour and create overdue reminders
   */
  @Cron(CronExpression.EVERY_HOUR)
  async checkOverdueTasks(): Promise<void> {
    // Prevent concurrent processing
    if (this.isCheckingOverdue) {
      return;
    }

    this.isCheckingOverdue = true;

    try {
      const now = new Date();
      const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

      // Find tasks that are overdue and don't have a recent overdue reminder
      const overdueTasks = await this.prisma.task.findMany({
        where: {
          status: { in: ['pending', 'in_progress'] },
          dueAt: { lt: now },
          assignedStaffId: { not: null },
        },
        select: {
          id: true,
          tenantId: true,
          title: true,
          assignedStaffId: true,
          dueAt: true,
        },
      });

      let createdCount = 0;

      for (const task of overdueTasks) {
        if (!task.assignedStaffId) continue;

        // Check if we already sent an overdue reminder in the last 24 hours
        const recentOverdueReminder = await this.prisma.reminder.findFirst({
          where: {
            taskId: task.id,
            type: 'task_overdue',
            createdAt: { gte: twentyFourHoursAgo },
          },
        });

        if (recentOverdueReminder) {
          continue;
        }

        // Create overdue reminder (will be processed immediately by the minute cron)
        await this.prisma.reminder.create({
          data: {
            tenantId: task.tenantId,
            taskId: task.id,
            staffId: task.assignedStaffId,
            type: 'task_overdue',
            message: `OVERDUE: Task "${task.title}" was due on ${task.dueAt?.toLocaleDateString()}`,
            channel: 'dashboard',
            scheduledFor: new Date(), // Send immediately
            status: 'pending',
            metadata: {},
          },
        });

        createdCount++;
        this.logger.log(`Created overdue reminder for task ${task.id}`);
      }

      if (createdCount > 0) {
        this.logger.log(`Created ${createdCount} overdue reminders`);
      }
    } catch (error) {
      this.logger.error(`Error checking overdue tasks: ${error}`);
    } finally {
      this.isCheckingOverdue = false;
    }
  }

  /**
   * Clean up old completed/cancelled reminders (runs daily)
   */
  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async cleanupOldReminders(): Promise<void> {
    try {
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      const result = await this.prisma.reminder.deleteMany({
        where: {
          status: { in: ['sent', 'cancelled', 'failed'] },
          createdAt: { lt: thirtyDaysAgo },
        },
      });

      if (result.count > 0) {
        this.logger.log(`Cleaned up ${result.count} old reminders`);
      }
    } catch (error) {
      this.logger.error(`Error cleaning up old reminders: ${error}`);
    }
  }
}
