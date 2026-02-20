import 'reflect-metadata';
import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import * as crypto from 'crypto';
import { PrismaService } from '../database/prisma.service.js';
import { TwilioService } from '../integrations/twilio.service.js';
import { N8nService } from '../integrations/n8n.service.js';
import { CacheService } from '../cache/cache.service.js';
import { ConfigService } from '@nestjs/config';
import { EmailService } from '../notifications/email.service.js';

@Injectable()
export class AppointmentReminderService {
  private readonly logger = new Logger(AppointmentReminderService.name);
  private readonly n8nWebhookUrl: string | undefined;
  private readonly instanceId: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly twilioService: TwilioService,
    private readonly n8nService: N8nService,
    private readonly cacheService: CacheService,
    private readonly configService: ConfigService,
    private readonly emailService: EmailService,
  ) {
    this.n8nWebhookUrl = this.configService.get<string>('N8N_WEBHOOK_URL');
    this.instanceId = crypto.randomUUID();
  }

  /**
   * Acquire a distributed lock for a cron job. Only one instance wins.
   * @param jobName - Unique name for the cron job
   * @param lockTtlSeconds - How long the lock is held (should exceed max job duration)
   * @returns true if lock acquired, false if another instance holds it
   */
  private async acquireCronLock(jobName: string, lockTtlSeconds: number): Promise<boolean> {
    const lockKey = `lock:cron:${jobName}`;
    return this.cacheService.setNX(lockKey, this.instanceId, lockTtlSeconds);
  }

  /**
   * Release a distributed cron lock.
   */
  private async releaseCronLock(jobName: string): Promise<void> {
    const lockKey = `lock:cron:${jobName}`;
    await this.cacheService.del(lockKey);
  }

  /**
   * Run every hour to check for appointments needing reminders
   */
  @Cron(CronExpression.EVERY_HOUR)
  async sendAppointmentReminders(): Promise<void> {
    // Distributed lock: only one instance runs this job
    const acquired = await this.acquireCronLock('appointment-reminders', 300); // 5 min lock
    if (!acquired) {
      this.logger.debug('Appointment reminder job skipped — another instance holds the lock');
      return;
    }

    this.logger.log('Running appointment reminder check...');

    try {
      // Find appointments in the next 24-25 hours that haven't had reminders sent
      const now = new Date();
      const reminderWindowStart = new Date(now.getTime() + 23 * 60 * 60 * 1000); // 23 hours from now
      const reminderWindowEnd = new Date(now.getTime() + 25 * 60 * 60 * 1000); // 25 hours from now

      const appointmentsToRemind = await this.prisma.appointment.findMany({
        where: {
          startTime: {
            gte: reminderWindowStart,
            lte: reminderWindowEnd,
          },
          status: { in: ['scheduled', 'confirmed'] },
          reminderSent: false,
        },
        include: {
          tenant: true,
          customer: true,
          service: true,
          staff: true,
        },
      });

      this.logger.log(`Found ${appointmentsToRemind.length} appointments needing reminders`);

      for (const appointment of appointmentsToRemind) {
        if (!appointment.customer || !appointment.tenant || !appointment.customer.phone) {
          continue;
        }

        try {
          await this.sendReminder({
            id: appointment.id,
            startTime: appointment.startTime,
            tenant: { id: appointment.tenant.id, name: appointment.tenant.name },
            customer: {
              id: appointment.customer.id,
              name: appointment.customer.name,
              phone: appointment.customer.phone,
              email: appointment.customer.email,
            },
            service: appointment.service ? { name: appointment.service.name } : null,
            staff: appointment.staff
              ? { name: appointment.staff.name, email: appointment.staff.email }
              : null,
          });

          // Mark reminder as sent
          await this.prisma.appointment.update({
            where: { id: appointment.id },
            data: {
              reminderSent: true,
              reminderSentAt: new Date(),
            },
          });

          this.logger.log(`Reminder sent for appointment ${appointment.id}`);
        } catch (error) {
          this.logger.error(`Failed to send reminder for appointment ${appointment.id}: ${error}`);
        }
      }
    } catch (error) {
      this.logger.error(`Appointment reminder job failed: ${error}`);
    } finally {
      await this.releaseCronLock('appointment-reminders');
    }
  }

  /**
   * Send reminder for a single appointment
   */
  private async sendReminder(appointment: {
    id: string;
    startTime: Date;
    tenant: { id: string; name: string } | null;
    customer: { id: string; name: string | null; phone: string; email: string | null } | null;
    service: { name: string } | null;
    staff: { name: string; email: string | null } | null;
  }): Promise<void> {
    if (!appointment.customer || !appointment.tenant) {
      return;
    }

    const formattedDate = appointment.startTime.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    });
    const formattedTime = appointment.startTime.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    });

    const serviceName = appointment.service?.name || 'your appointment';
    const tenantName = appointment.tenant.name;

    // Send SMS reminder
    const smsMessage =
      `Reminder: Your ${serviceName} at ${tenantName} is tomorrow, ${formattedDate} at ${formattedTime}. ` +
      `Reply CONFIRM to confirm or CANCEL to cancel.`;

    await this.twilioService.sendSms(appointment.customer.phone, smsMessage);

    // Send staff email reminder
    if (appointment.staff?.email) {
      try {
        await this.emailService.sendEmail({
          to: [appointment.staff.email],
          from: '',
          subject: `Reminder: Upcoming appointment with ${appointment.customer.name || 'Customer'} — ${tenantName}`,
          html: `
            <h2>Appointment Reminder</h2>
            <p>You have an upcoming appointment:</p>
            <ul>
              <li><strong>Customer:</strong> ${appointment.customer.name || 'Customer'}</li>
              <li><strong>Service:</strong> ${serviceName}</li>
              <li><strong>Date:</strong> ${formattedDate}</li>
              <li><strong>Time:</strong> ${formattedTime}</li>
            </ul>
            <p>Best regards,<br>${tenantName}</p>
          `,
          text: `Reminder: You have an upcoming appointment with ${appointment.customer.name || 'Customer'} for ${serviceName} on ${formattedDate} at ${formattedTime}.`,
        });
      } catch (error) {
        this.logger.error(
          `Failed to send staff reminder email for appointment ${appointment.id}: ${error}`,
        );
      }
    }

    // Trigger n8n workflow for additional notifications (email, etc.)
    if (this.n8nWebhookUrl) {
      await this.n8nService.triggerAppointmentReminder(
        appointment.tenant.id,
        {
          id: appointment.id,
          customerName: appointment.customer.name || 'Customer',
          customerPhone: appointment.customer.phone,
          serviceName,
          startTime: appointment.startTime,
        },
        `${this.n8nWebhookUrl}/webhook/appointment-reminder`,
      );
    }
  }

  /**
   * Manual trigger to send reminder for a specific appointment
   */
  async sendReminderForAppointment(appointmentId: string): Promise<boolean> {
    const appointment = await this.prisma.appointment.findUnique({
      where: { id: appointmentId },
      include: {
        tenant: true,
        customer: true,
        service: true,
        staff: true,
      },
    });

    if (
      !appointment ||
      !appointment.tenant ||
      !appointment.customer ||
      !appointment.customer.phone
    ) {
      this.logger.warn(`Appointment not found or missing required data: ${appointmentId}`);
      return false;
    }

    try {
      await this.sendReminder({
        id: appointment.id,
        startTime: appointment.startTime,
        tenant: { id: appointment.tenant.id, name: appointment.tenant.name },
        customer: {
          id: appointment.customer.id,
          name: appointment.customer.name,
          phone: appointment.customer.phone,
          email: appointment.customer.email,
        },
        service: appointment.service ? { name: appointment.service.name } : null,
        staff: appointment.staff
          ? { name: appointment.staff.name, email: appointment.staff.email }
          : null,
      });

      await this.prisma.appointment.update({
        where: { id: appointmentId },
        data: {
          reminderSent: true,
          reminderSentAt: new Date(),
        },
      });

      return true;
    } catch (error) {
      this.logger.error(`Failed to send reminder: ${error}`);
      return false;
    }
  }

  /**
   * Run every 15 minutes to send 1-hour reminders
   * Checks for appointments 45-75 minutes from now that haven't received 1-hour reminder
   */
  @Cron('0 */15 * * * *')
  async sendOneHourReminders(): Promise<void> {
    // Distributed lock: only one instance runs this job
    const acquired = await this.acquireCronLock('one-hour-reminders', 180); // 3 min lock
    if (!acquired) {
      this.logger.debug('One-hour reminder job skipped — another instance holds the lock');
      return;
    }

    this.logger.log('Running 1-hour appointment reminder check...');

    try {
      const now = new Date();
      const reminderWindowStart = new Date(now.getTime() + 45 * 60 * 1000); // 45 minutes from now
      const reminderWindowEnd = new Date(now.getTime() + 75 * 60 * 1000); // 75 minutes from now

      // Find appointments in the 1-hour window
      const allAppointments = await this.prisma.appointment.findMany({
        where: {
          startTime: {
            gte: reminderWindowStart,
            lte: reminderWindowEnd,
          },
          status: { in: ['scheduled', 'confirmed'] },
          deletedAt: null,
        },
        include: {
          tenant: true,
          customer: true,
          service: true,
          staff: true,
        },
      });

      // Filter out appointments that already had 1-hour reminder sent
      const appointmentsToRemind = allAppointments.filter((apt) => {
        const metadata = apt.metadata as Record<string, unknown> | null;
        return !metadata?.reminder1hSentAt;
      });

      this.logger.log(`Found ${appointmentsToRemind.length} appointments needing 1-hour reminders`);

      for (const appointment of appointmentsToRemind) {
        if (!appointment.customer || !appointment.tenant || !appointment.customer.phone) {
          continue;
        }

        try {
          await this.sendOneHourReminderMessage({
            id: appointment.id,
            startTime: appointment.startTime,
            tenant: { id: appointment.tenant.id, name: appointment.tenant.name },
            customer: {
              id: appointment.customer.id,
              name: appointment.customer.name,
              phone: appointment.customer.phone,
              email: appointment.customer.email,
            },
            service: appointment.service ? { name: appointment.service.name } : null,
            staff: appointment.staff
              ? { name: appointment.staff.name, email: appointment.staff.email }
              : null,
            // Include restaurant-specific fields
            partySize: (appointment as { partySize?: number | null }).partySize ?? null,
            tablePreference:
              (appointment as { tablePreference?: string | null }).tablePreference ?? null,
          });

          // Mark 1-hour reminder as sent in metadata
          const currentMetadata = (appointment.metadata as Record<string, unknown>) || {};
          await this.prisma.appointment.update({
            where: { id: appointment.id },
            data: {
              metadata: {
                ...currentMetadata,
                reminder1hSentAt: new Date().toISOString(),
              },
            },
          });

          this.logger.log(`1-hour reminder sent for appointment ${appointment.id}`);
        } catch (error) {
          this.logger.error(
            `Failed to send 1-hour reminder for appointment ${appointment.id}: ${error}`,
          );
        }
      }
    } catch (error) {
      this.logger.error(`One-hour reminder job failed: ${error}`);
    } finally {
      await this.releaseCronLock('one-hour-reminders');
    }
  }

  /**
   * Send 1-hour reminder message for a single appointment
   */
  private async sendOneHourReminderMessage(appointment: {
    id: string;
    startTime: Date;
    tenant: { id: string; name: string } | null;
    customer: { id: string; name: string | null; phone: string; email: string | null } | null;
    service: { name: string } | null;
    staff: { name: string; email: string | null } | null;
    partySize?: number | null;
    tablePreference?: string | null;
  }): Promise<void> {
    if (!appointment.customer || !appointment.tenant) {
      return;
    }

    const formattedTime = appointment.startTime.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    });

    const serviceName = appointment.service?.name || 'your appointment';
    const tenantName = appointment.tenant.name;

    // Build SMS message with restaurant details if applicable
    let smsMessage = `Reminder: Your ${serviceName} at ${tenantName} is in about 1 hour (${formattedTime}).`;

    if (appointment.partySize) {
      smsMessage += ` Party of ${appointment.partySize}.`;
    }
    if (appointment.tablePreference) {
      smsMessage += ` Table: ${appointment.tablePreference}.`;
    }

    smsMessage += ` We look forward to seeing you!`;

    await this.twilioService.sendSms(appointment.customer.phone, smsMessage);

    // Send staff email reminder for 1-hour
    if (appointment.staff?.email) {
      try {
        let restaurantDetails = '';
        if (appointment.partySize) {
          restaurantDetails += `<li><strong>Party Size:</strong> ${appointment.partySize} guests</li>`;
        }
        if (appointment.tablePreference) {
          restaurantDetails += `<li><strong>Table Preference:</strong> ${appointment.tablePreference}</li>`;
        }

        await this.emailService.sendEmail({
          to: [appointment.staff.email],
          from: '',
          subject: `1-Hour Reminder: ${appointment.customer.name || 'Customer'} arriving soon — ${tenantName}`,
          html: `
            <h2>1-Hour Appointment Reminder</h2>
            <p>Your next appointment is in about 1 hour:</p>
            <ul>
              <li><strong>Customer:</strong> ${appointment.customer.name || 'Customer'}</li>
              <li><strong>Service:</strong> ${serviceName}</li>
              <li><strong>Time:</strong> ${formattedTime}</li>
              ${restaurantDetails}
            </ul>
            <p>Best regards,<br>${tenantName}</p>
          `,
          text: `1-Hour Reminder: You have an appointment with ${appointment.customer.name || 'Customer'} for ${serviceName} at ${formattedTime}.`,
        });
      } catch (error) {
        this.logger.error(
          `Failed to send 1-hour staff reminder email for appointment ${appointment.id}: ${error}`,
        );
      }
    }

    // Trigger n8n workflow if configured
    if (this.n8nWebhookUrl) {
      await this.n8nService.triggerAppointmentReminder(
        appointment.tenant.id,
        {
          id: appointment.id,
          customerName: appointment.customer.name || 'Customer',
          customerPhone: appointment.customer.phone,
          serviceName,
          startTime: appointment.startTime,
          reminderType: '1hour',
          partySize: appointment.partySize ?? undefined,
          tablePreference: appointment.tablePreference ?? undefined,
        },
        `${this.n8nWebhookUrl}/webhook/appointment-reminder-1h`,
      );
    }
  }

  /**
   * Check for appointments starting soon (within 2 hours) and send urgent reminders
   * This runs every 30 minutes
   */
  @Cron('0 */30 * * * *')
  async sendUrgentReminders(): Promise<void> {
    // Distributed lock: only one instance runs this job
    const acquired = await this.acquireCronLock('urgent-reminders', 180); // 3 min lock
    if (!acquired) {
      this.logger.debug('Urgent reminder job skipped — another instance holds the lock');
      return;
    }

    this.logger.debug('Checking for urgent appointment reminders...');

    try {
      const now = new Date();
      const twoHoursFromNow = new Date(now.getTime() + 2 * 60 * 60 * 1000);

      // Find appointments starting in the next 2 hours that are still 'scheduled' (not confirmed)
      const urgentAppointments = await this.prisma.appointment.findMany({
        where: {
          startTime: {
            gte: now,
            lte: twoHoursFromNow,
          },
          status: 'scheduled',
          confirmationStatus: 'pending',
        },
        include: {
          tenant: true,
          customer: true,
          service: true,
          staff: true,
        },
      });

      for (const appointment of urgentAppointments) {
        if (!appointment.customer || !appointment.tenant || !appointment.customer.phone) {
          continue;
        }

        const formattedTime = appointment.startTime.toLocaleTimeString('en-US', {
          hour: 'numeric',
          minute: '2-digit',
        });

        const serviceName = appointment.service?.name || 'your appointment';

        // Send urgent SMS
        const urgentMessage =
          `REMINDER: Your ${serviceName} at ${appointment.tenant.name} is in less than 2 hours (${formattedTime}). ` +
          `Please reply CONFIRM if you're coming or CANCEL if you need to reschedule.`;

        await this.twilioService.sendSms(appointment.customer.phone, urgentMessage);

        // Send urgent staff email reminder
        if (appointment.staff?.email) {
          try {
            await this.emailService.sendEmail({
              to: [appointment.staff.email],
              from: '',
              subject: `Urgent: Appointment with ${appointment.customer.name || 'Customer'} in less than 2 hours — ${appointment.tenant.name}`,
              html: `
                <h2>Urgent Appointment Reminder</h2>
                <p>You have an appointment in less than 2 hours:</p>
                <ul>
                  <li><strong>Customer:</strong> ${appointment.customer.name || 'Customer'}</li>
                  <li><strong>Service:</strong> ${serviceName}</li>
                  <li><strong>Time:</strong> ${formattedTime}</li>
                </ul>
                <p>Best regards,<br>${appointment.tenant.name}</p>
              `,
              text: `Urgent: You have an appointment with ${appointment.customer.name || 'Customer'} for ${serviceName} in less than 2 hours at ${formattedTime}.`,
            });
          } catch (error) {
            this.logger.error(
              `Failed to send urgent staff reminder email for appointment ${appointment.id}: ${error}`,
            );
          }
        }

        this.logger.log(`Urgent reminder sent for appointment ${appointment.id}`);
      }
    } finally {
      await this.releaseCronLock('urgent-reminders');
    }
  }
}
