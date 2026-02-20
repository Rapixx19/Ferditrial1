import { Injectable, Logger, NotFoundException, Optional } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import { EmailService } from '../notifications/email.service.js';
import { TwilioService } from '../integrations/twilio.service.js';
import { RealtimeService } from '../realtime/realtime.service.js';
import {
  CreateReminderDto,
  ReminderResponse,
  ReminderChannel,
  ReminderStatus,
  ReminderType,
} from './dto/task.dto.js';

/**
 * Service for managing task reminders
 */
@Injectable()
export class RemindersService {
  private readonly logger = new Logger(RemindersService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly emailService?: EmailService,
    @Optional() private readonly twilioService?: TwilioService,
    @Optional() private readonly realtimeService?: RealtimeService,
  ) {}

  /**
   * Create a reminder for a task
   */
  async createReminder(
    tenantId: string,
    dto: CreateReminderDto,
  ): Promise<ReminderResponse> {
    // Verify task exists
    const task = await this.prisma.task.findFirst({
      where: { id: dto.taskId, tenantId },
    });

    if (!task) {
      throw new NotFoundException('Task not found');
    }

    const reminder = await this.prisma.reminder.create({
      data: {
        tenantId,
        taskId: dto.taskId,
        staffId: dto.staffId,
        type: dto.type,
        message: dto.message,
        channel: dto.channel || 'email',
        scheduledFor: new Date(dto.scheduledFor),
        status: 'pending',
        metadata: {},
      },
    });

    this.logger.log(`Reminder created: ${reminder.id} for task ${dto.taskId}`);

    return this.mapToResponse(reminder);
  }

  /**
   * Create automatic reminders for a task based on due date
   */
  async createAutomaticReminders(
    tenantId: string,
    taskId: string,
    staffId: string,
    dueAt: Date,
  ): Promise<ReminderResponse[]> {
    const reminders: ReminderResponse[] = [];

    const task = await this.prisma.task.findUnique({
      where: { id: taskId },
      select: { title: true },
    });

    const taskTitle = task?.title || 'Task';
    const now = new Date();
    const dueDateMs = dueAt.getTime();

    // 24-hour reminder
    const oneDayBefore = new Date(dueDateMs - 24 * 60 * 60 * 1000);
    if (oneDayBefore > now) {
      const r = await this.createReminderInternal(
        tenantId,
        taskId,
        staffId,
        ReminderType.TASK_DUE,
        `Reminder: "${taskTitle}" is due tomorrow`,
        ReminderChannel.EMAIL,
        oneDayBefore,
      );
      reminders.push(r);
    }

    // 1-hour reminder
    const oneHourBefore = new Date(dueDateMs - 60 * 60 * 1000);
    if (oneHourBefore > now) {
      const r = await this.createReminderInternal(
        tenantId,
        taskId,
        staffId,
        ReminderType.TASK_DUE,
        `Task "${taskTitle}" is due in 1 hour`,
        ReminderChannel.DASHBOARD,
        oneHourBefore,
      );
      reminders.push(r);
    }

    this.logger.log(`Created ${reminders.length} automatic reminders for task ${taskId}`);

    return reminders;
  }

  /**
   * Internal helper to create a reminder
   */
  private async createReminderInternal(
    tenantId: string,
    taskId: string,
    staffId: string,
    type: ReminderType,
    message: string,
    channel: ReminderChannel,
    scheduledFor: Date,
  ): Promise<ReminderResponse> {
    const reminder = await this.prisma.reminder.create({
      data: {
        tenantId,
        taskId,
        staffId,
        type,
        message,
        channel,
        scheduledFor,
        status: 'pending',
        metadata: {},
      },
    });

    return this.mapToResponse(reminder);
  }

  /**
   * Get reminders for a task
   */
  async getRemindersForTask(tenantId: string, taskId: string): Promise<ReminderResponse[]> {
    const reminders = await this.prisma.reminder.findMany({
      where: { tenantId, taskId },
      orderBy: { scheduledFor: 'asc' },
    });

    return reminders.map((r) => this.mapToResponse(r));
  }

  /**
   * Get upcoming reminders for a staff member
   */
  async getUpcomingReminders(
    tenantId: string,
    staffId: string,
    limit = 10,
  ): Promise<ReminderResponse[]> {
    const reminders = await this.prisma.reminder.findMany({
      where: {
        tenantId,
        staffId,
        status: 'pending',
        scheduledFor: { gte: new Date() },
      },
      orderBy: { scheduledFor: 'asc' },
      take: limit,
    });

    return reminders.map((r) => this.mapToResponse(r));
  }

  /**
   * Cancel a reminder
   */
  async cancelReminder(tenantId: string, reminderId: string): Promise<void> {
    const reminder = await this.prisma.reminder.findFirst({
      where: { id: reminderId, tenantId, status: 'pending' },
    });

    if (!reminder) {
      throw new NotFoundException('Pending reminder not found');
    }

    await this.prisma.reminder.update({
      where: { id: reminderId },
      data: { status: 'cancelled' },
    });

    this.logger.log(`Reminder cancelled: ${reminderId}`);
  }

  /**
   * Cancel all reminders for a task
   */
  async cancelRemindersForTask(tenantId: string, taskId: string): Promise<number> {
    const result = await this.prisma.reminder.updateMany({
      where: {
        tenantId,
        taskId,
        status: 'pending',
      },
      data: { status: 'cancelled' },
    });

    return result.count;
  }

  /**
   * Send a reminder via the appropriate channel
   */
  async sendReminder(reminder: {
    id: string;
    tenantId: string;
    staffId: string;
    message: string;
    channel: string;
    taskId?: string | null;
  }): Promise<void> {
    const staff = await this.prisma.staff.findUnique({
      where: { id: reminder.staffId },
      select: { email: true, phone: true, name: true },
    });

    if (!staff) {
      throw new Error('Staff member not found');
    }

    switch (reminder.channel) {
      case 'email':
        await this.sendEmailReminder(
          staff.email || '',
          staff.name || 'Team Member',
          reminder.message,
          reminder.taskId,
        );
        break;

      case 'sms':
        await this.sendSmsReminder(
          staff.phone || '',
          reminder.message,
          reminder.tenantId,
        );
        break;

      case 'dashboard':
      case 'push':
        await this.sendDashboardReminder(
          reminder.tenantId,
          reminder.staffId,
          reminder.message,
          reminder.taskId,
        );
        break;

      default:
        throw new Error(`Unknown reminder channel: ${reminder.channel}`);
    }
  }

  /**
   * Mark reminder as sent
   */
  async markReminderSent(reminderId: string): Promise<void> {
    await this.prisma.reminder.update({
      where: { id: reminderId },
      data: {
        status: 'sent',
        sentAt: new Date(),
      },
    });
  }

  /**
   * Mark reminder as failed
   */
  async markReminderFailed(reminderId: string, reason: string): Promise<void> {
    await this.prisma.reminder.update({
      where: { id: reminderId },
      data: {
        status: 'failed',
        failureReason: reason,
      },
    });
  }

  /**
   * Send email reminder
   */
  private async sendEmailReminder(
    email: string,
    name: string,
    message: string,
    taskId?: string | null,
  ): Promise<void> {
    if (!this.emailService) {
      throw new Error('Email service not configured');
    }

    if (!email) {
      throw new Error('Staff email not configured');
    }

    await this.emailService.sendEmail({
      to: [email],
      subject: 'Task Reminder',
      html: `
        <h2>Task Reminder</h2>
        <p>Hi ${name},</p>
        <p>${message}</p>
        ${taskId ? `<p><a href="/tasks/${taskId}">View Task</a></p>` : ''}
        <p>Best regards,<br>Your AI Assistant</p>
      `,
    });

    this.logger.debug(`Email reminder sent to ${email}`);
  }

  /**
   * Send SMS reminder
   */
  private async sendSmsReminder(
    phone: string,
    message: string,
    tenantId: string,
  ): Promise<void> {
    if (!this.twilioService) {
      throw new Error('SMS service not configured');
    }

    if (!phone) {
      throw new Error('Staff phone not configured');
    }

    const result = await this.twilioService.sendSms(
      phone,
      message,
      undefined,
      undefined,
      tenantId,
    );

    if (!result.success) {
      throw new Error(result.error || 'Failed to send SMS');
    }

    this.logger.debug(`SMS reminder sent to ${phone}`);
  }

  /**
   * Send dashboard reminder via realtime
   */
  private async sendDashboardReminder(
    tenantId: string,
    staffId: string,
    message: string,
    taskId?: string | null,
  ): Promise<void> {
    if (!this.realtimeService) {
      this.logger.warn('Realtime service not available for dashboard reminder');
      return;
    }

    this.realtimeService.emitToTenant(tenantId, 'reminder:received', {
      staffId,
      message,
      taskId,
      timestamp: new Date().toISOString(),
    });

    this.logger.debug(`Dashboard reminder sent for staff ${staffId}`);
  }

  /**
   * Map database reminder to response
   */
  private mapToResponse(reminder: {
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
  }): ReminderResponse {
    return {
      id: reminder.id,
      tenantId: reminder.tenantId,
      taskId: reminder.taskId,
      staffId: reminder.staffId,
      type: reminder.type as ReminderType,
      message: reminder.message,
      channel: reminder.channel as ReminderChannel,
      scheduledFor: reminder.scheduledFor,
      sentAt: reminder.sentAt,
      status: reminder.status as ReminderStatus,
      failureReason: reminder.failureReason,
      metadata: (reminder.metadata as Record<string, unknown>) || {},
      createdAt: reminder.createdAt,
    };
  }
}
