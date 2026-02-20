import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import { EmailService } from '../notifications/email.service.js';
import { MessagingService } from '../messaging/messaging.service.js';
import { TemplateCategory } from '../messaging/dto/message-template.dto.js';
import {
  NotificationChannel,
  NotificationEventType,
  TenantNotificationSettingsDto,
  CustomerNotificationPreferences,
  NotificationResult,
  MultiChannelNotificationResult,
  DEFAULT_NOTIFICATION_SETTINGS,
} from './dto/notification-settings.dto.js';
import { utcToTimezone } from '../common/utils/timezone.util.js';

/**
 * Appointment data structure for notification rendering
 */
interface AppointmentNotificationData {
  appointmentId: string;
  tenantId: string;
  tenantName: string;
  customerId?: string;
  customerName: string;
  customerEmail?: string;
  customerPhone?: string;
  serviceName: string;
  staffName?: string;
  staffEmail?: string;
  staffPhone?: string;
  locationName: string;
  locationAddress: string;
  startTime: Date;
  endTime: Date;
  timezone: string;
  // For reschedule notifications
  previousStartTime?: Date;
  previousEndTime?: Date;
}

/**
 * AppointmentNotificationService
 *
 * Coordinates multi-channel appointment notifications based on:
 * 1. Tenant notification settings (which channels are enabled)
 * 2. Customer preferences (opt-in/opt-out per channel)
 * 3. Event type (creation, confirmation, cancellation, etc.)
 *
 * Supports customizable message templates per tenant.
 */
@Injectable()
export class AppointmentNotificationService {
  private readonly logger = new Logger(AppointmentNotificationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
    private readonly messagingService: MessagingService,
  ) {}

  /**
   * Send notifications for appointment creation
   */
  async notifyAppointmentCreated(
    appointmentId: string,
    tenantId: string,
  ): Promise<MultiChannelNotificationResult> {
    return this.sendNotification(
      appointmentId,
      tenantId,
      NotificationEventType.APPOINTMENT_CREATED,
    );
  }

  /**
   * Send notifications for appointment confirmation
   */
  async notifyAppointmentConfirmed(
    appointmentId: string,
    tenantId: string,
  ): Promise<MultiChannelNotificationResult> {
    return this.sendNotification(
      appointmentId,
      tenantId,
      NotificationEventType.APPOINTMENT_CONFIRMED,
    );
  }

  /**
   * Send notifications for appointment cancellation
   */
  async notifyAppointmentCancelled(
    appointmentId: string,
    tenantId: string,
  ): Promise<MultiChannelNotificationResult> {
    return this.sendNotification(
      appointmentId,
      tenantId,
      NotificationEventType.APPOINTMENT_CANCELLED,
    );
  }

  /**
   * Send notifications for appointment reschedule
   */
  async notifyAppointmentRescheduled(
    appointmentId: string,
    tenantId: string,
    previousStartTime: Date,
    previousEndTime: Date,
  ): Promise<MultiChannelNotificationResult> {
    return this.sendNotification(
      appointmentId,
      tenantId,
      NotificationEventType.APPOINTMENT_RESCHEDULED,
      { previousStartTime, previousEndTime },
    );
  }

  /**
   * Send notifications for appointment completion (follow-up)
   */
  async notifyAppointmentCompleted(
    appointmentId: string,
    tenantId: string,
  ): Promise<MultiChannelNotificationResult> {
    return this.sendNotification(
      appointmentId,
      tenantId,
      NotificationEventType.APPOINTMENT_COMPLETED,
    );
  }

  /**
   * Send reminder notifications
   */
  async sendReminder(
    appointmentId: string,
    tenantId: string,
    hoursBeforeAppointment: number,
  ): Promise<MultiChannelNotificationResult> {
    const eventType =
      hoursBeforeAppointment <= 2
        ? NotificationEventType.APPOINTMENT_REMINDER_2H
        : NotificationEventType.APPOINTMENT_REMINDER_24H;

    return this.sendNotification(appointmentId, tenantId, eventType);
  }

  /**
   * Core notification sending logic
   */
  private async sendNotification(
    appointmentId: string,
    tenantId: string,
    eventType: NotificationEventType,
    additionalData?: { previousStartTime?: Date; previousEndTime?: Date },
  ): Promise<MultiChannelNotificationResult> {
    const results: NotificationResult[] = [];
    const timestamp = new Date();

    try {
      // Fetch appointment with all related data
      const appointmentData = await this.getAppointmentData(appointmentId, tenantId);

      if (!appointmentData) {
        this.logger.warn(`Cannot send notification: appointment ${appointmentId} not found`);
        return {
          appointmentId,
          eventType,
          results: [
            {
              success: false,
              channel: NotificationChannel.EMAIL,
              error: 'Appointment not found',
              timestamp,
            },
          ],
          allSuccessful: false,
          timestamp,
        };
      }

      // Merge additional data (for reschedule)
      const notificationData: AppointmentNotificationData = {
        ...appointmentData,
        ...additionalData,
      };

      // Get tenant notification settings
      const tenantSettings = await this.getTenantNotificationSettings(tenantId);

      // Check if notifications are globally enabled
      if (!tenantSettings.enabled) {
        this.logger.debug(`Notifications disabled for tenant ${tenantId}`);
        return {
          appointmentId,
          eventType,
          results: [],
          allSuccessful: true,
          timestamp,
        };
      }

      // Get channels for this event type
      const channels = this.getChannelsForEvent(eventType, tenantSettings);

      if (channels.length === 0) {
        this.logger.debug(`No channels configured for event ${eventType} on tenant ${tenantId}`);
        return {
          appointmentId,
          eventType,
          results: [],
          allSuccessful: true,
          timestamp,
        };
      }

      // Get customer preferences (if customer exists)
      const customerPrefs = await this.getCustomerPreferences(notificationData.customerId);

      // Check if customer has unsubscribed
      if (customerPrefs?.unsubscribed) {
        this.logger.debug(
          `Customer ${notificationData.customerId} has unsubscribed from notifications`,
        );
        return {
          appointmentId,
          eventType,
          results: [],
          allSuccessful: true,
          timestamp,
        };
      }

      // Send via each enabled channel (respecting customer preferences)
      for (const channel of channels) {
        // Check if customer has opted out of this channel
        if (customerPrefs?.channels && customerPrefs.channels[channel] === false) {
          this.logger.debug(`Customer opted out of ${channel} notifications`);
          continue;
        }

        // Check if we have the required contact info for this channel
        if (!this.hasContactInfoForChannel(notificationData, channel)) {
          this.logger.debug(`No ${channel} contact info for customer`);
          continue;
        }

        // Send notification via the channel
        const result = await this.sendViaChannel(
          channel,
          eventType,
          notificationData,
          tenantSettings,
        );

        results.push(result);
      }

      // === Staff notifications (separate flow) ===
      const staffNotificationsEnabled =
        tenantSettings.staffNotifications?.enabled !== false;

      if (staffNotificationsEnabled && notificationData.staffEmail) {
        try {
          const staffResult = await this.sendStaffEmailNotification(eventType, notificationData);
          results.push(staffResult);
        } catch (error) {
          this.logger.error(`Staff notification failed: ${error}`);
        }
      }
    } catch (error) {
      this.logger.error(`Error sending notification for appointment ${appointmentId}: ${error}`);
      results.push({
        success: false,
        channel: NotificationChannel.EMAIL,
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp,
      });
    }

    return {
      appointmentId,
      eventType,
      results,
      allSuccessful: results.length > 0 && results.every((r) => r.success),
      timestamp,
    };
  }

  /**
   * Fetch appointment with all related data needed for notifications
   */
  private async getAppointmentData(
    appointmentId: string,
    tenantId: string,
  ): Promise<AppointmentNotificationData | null> {
    const appointment = await this.prisma.appointment.findFirst({
      where: { id: appointmentId, tenantId },
      include: {
        customer: true,
        service: true,
        staff: true,
        location: true,
        tenant: true,
      },
    });

    if (!appointment) {
      return null;
    }

    // Extract timezone from metadata or location
    const metadata = (appointment.metadata as Record<string, unknown>) || {};
    const timezone = (metadata.timezone as string) || appointment.location?.timezone || 'UTC';

    return {
      appointmentId: appointment.id,
      tenantId: appointment.tenantId,
      tenantName: appointment.tenant?.name || 'Unknown Business',
      customerId: appointment.customerId || undefined,
      customerName: appointment.customer?.name || 'Valued Customer',
      customerEmail: appointment.customer?.email || undefined,
      customerPhone: appointment.customer?.phone || undefined,
      serviceName: appointment.service?.name || 'Appointment',
      staffName: appointment.staff?.name,
      staffEmail: appointment.staff?.email || undefined,
      staffPhone: appointment.staff?.phone || undefined,
      locationName: appointment.location?.name || appointment.tenant?.name || '',
      locationAddress: appointment.location?.address || '',
      startTime: appointment.startTime,
      endTime: appointment.endTime,
      timezone,
    };
  }

  /**
   * Get tenant notification settings from tenant.settings
   */
  private async getTenantNotificationSettings(
    tenantId: string,
  ): Promise<TenantNotificationSettingsDto> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { settings: true },
    });

    const settings = (tenant?.settings as Record<string, unknown>) || {};
    const notificationSettings = settings.notificationSettings as
      | TenantNotificationSettingsDto
      | undefined;

    // Merge with defaults
    return {
      ...DEFAULT_NOTIFICATION_SETTINGS,
      ...notificationSettings,
    };
  }

  /**
   * Get customer notification preferences
   */
  private async getCustomerPreferences(
    customerId?: string,
  ): Promise<CustomerNotificationPreferences | null> {
    if (!customerId) {
      return null;
    }

    const context = await this.prisma.customerContext.findUnique({
      where: { customerId },
      select: { reminderPreferences: true },
    });

    if (!context) {
      return null;
    }

    return (context.reminderPreferences as CustomerNotificationPreferences) || null;
  }

  /**
   * Determine which channels to use for a given event type
   */
  private getChannelsForEvent(
    eventType: NotificationEventType,
    settings: TenantNotificationSettingsDto,
  ): NotificationChannel[] {
    // Map event types to their config keys
    const eventConfigMap: Record<
      NotificationEventType,
      keyof TenantNotificationSettingsDto | null
    > = {
      [NotificationEventType.APPOINTMENT_CREATED]: 'appointmentCreated',
      [NotificationEventType.APPOINTMENT_CONFIRMED]: 'appointmentConfirmed',
      [NotificationEventType.APPOINTMENT_CANCELLED]: 'appointmentCancelled',
      [NotificationEventType.APPOINTMENT_RESCHEDULED]: 'appointmentRescheduled',
      [NotificationEventType.APPOINTMENT_REMINDER_24H]: 'appointmentCreated', // Use created settings for reminders
      [NotificationEventType.APPOINTMENT_REMINDER_2H]: 'appointmentCreated',
      [NotificationEventType.APPOINTMENT_COMPLETED]: 'appointmentCompleted',
      [NotificationEventType.NO_SHOW]: 'noShow',
    };

    const configKey = eventConfigMap[eventType];
    if (!configKey) {
      return settings.defaultChannels || [];
    }

    const eventConfig = settings[configKey] as
      | { enabled?: boolean; channels?: NotificationChannel[] }
      | undefined;

    if (!eventConfig?.enabled) {
      return [];
    }

    // Filter channels to only those that are globally enabled
    const enabledChannels = eventConfig.channels || settings.defaultChannels || [];

    return enabledChannels.filter((channel) => {
      const channelConfig = settings[channel as keyof TenantNotificationSettingsDto] as
        | { enabled?: boolean }
        | undefined;
      return channelConfig?.enabled !== false;
    });
  }

  /**
   * Check if we have contact info for a specific channel
   */
  private hasContactInfoForChannel(
    data: AppointmentNotificationData,
    channel: NotificationChannel,
  ): boolean {
    switch (channel) {
      case NotificationChannel.EMAIL:
        return !!data.customerEmail;
      case NotificationChannel.WHATSAPP:
      case NotificationChannel.SMS:
        return !!data.customerPhone;
      default:
        return false;
    }
  }

  /**
   * Send notification via a specific channel
   */
  private async sendViaChannel(
    channel: NotificationChannel,
    eventType: NotificationEventType,
    data: AppointmentNotificationData,
    _settings: TenantNotificationSettingsDto,
  ): Promise<NotificationResult> {
    const timestamp = new Date();

    try {
      switch (channel) {
        case NotificationChannel.EMAIL:
          return await this.sendEmailNotification(eventType, data);

        case NotificationChannel.WHATSAPP:
          return await this.sendWhatsAppNotification(eventType, data);

        case NotificationChannel.SMS:
          return await this.sendSmsNotification(eventType, data);

        default:
          return {
            success: false,
            channel,
            error: `Unknown channel: ${channel}`,
            timestamp,
          };
      }
    } catch (error) {
      this.logger.error(`Failed to send ${channel} notification: ${error}`);
      return {
        success: false,
        channel,
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp,
      };
    }
  }

  /**
   * Send email notification
   */
  private async sendEmailNotification(
    eventType: NotificationEventType,
    data: AppointmentNotificationData,
  ): Promise<NotificationResult> {
    const timestamp = new Date();

    if (!data.customerEmail) {
      return {
        success: false,
        channel: NotificationChannel.EMAIL,
        error: 'No email address',
        timestamp,
      };
    }

    // Format date/time for email
    const startTimeLocal = utcToTimezone(data.startTime, data.timezone);
    const appointmentDate = new Date(startTimeLocal).toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
    const appointmentTime = new Date(startTimeLocal).toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });

    // Calculate duration
    const durationMs = data.endTime.getTime() - data.startTime.getTime();
    const durationMinutes = Math.round(durationMs / 60000);
    const duration =
      durationMinutes >= 60
        ? `${Math.floor(durationMinutes / 60)} hour${Math.floor(durationMinutes / 60) > 1 ? 's' : ''}${durationMinutes % 60 > 0 ? ` ${durationMinutes % 60} min` : ''}`
        : `${durationMinutes} minutes`;

    try {
      let result;

      switch (eventType) {
        case NotificationEventType.APPOINTMENT_CREATED:
        case NotificationEventType.APPOINTMENT_CONFIRMED:
          result = await this.emailService.sendAppointmentConfirmation(data.customerEmail, {
            customerName: data.customerName,
            serviceName: data.serviceName,
            appointmentDate,
            appointmentTime,
            duration,
            locationName: data.locationName,
            locationAddress: data.locationAddress,
            staffName: data.staffName,
            companyName: data.tenantName,
          });
          break;

        case NotificationEventType.APPOINTMENT_REMINDER_24H:
        case NotificationEventType.APPOINTMENT_REMINDER_2H: {
          const reminderTimeframe =
            eventType === NotificationEventType.APPOINTMENT_REMINDER_24H
              ? 'tomorrow'
              : 'in 2 hours';
          result = await this.emailService.sendAppointmentReminder(data.customerEmail, {
            customerName: data.customerName,
            serviceName: data.serviceName,
            appointmentDate,
            appointmentTime,
            locationName: data.locationName,
            locationAddress: data.locationAddress,
            reminderTimeframe,
            companyName: data.tenantName,
          });
          break;
        }

        case NotificationEventType.APPOINTMENT_CANCELLED:
          result = await this.emailService.sendEmail({
            to: [data.customerEmail],
            from: '',
            subject: `Your appointment has been cancelled - ${data.tenantName}`,
            html: this.buildCancellationEmailHtml(data, appointmentDate, appointmentTime),
            text: this.buildCancellationEmailText(data, appointmentDate, appointmentTime),
          });
          break;

        case NotificationEventType.APPOINTMENT_RESCHEDULED:
          result = await this.sendRescheduleEmail(data, appointmentDate, appointmentTime, duration);
          break;

        default:
          return {
            success: false,
            channel: NotificationChannel.EMAIL,
            error: `Unsupported event type for email: ${eventType}`,
            timestamp,
          };
      }

      return {
        success: result.success,
        channel: NotificationChannel.EMAIL,
        messageId: result.messageId,
        error: result.error,
        timestamp,
      };
    } catch (error) {
      return {
        success: false,
        channel: NotificationChannel.EMAIL,
        error: error instanceof Error ? error.message : 'Email send failed',
        timestamp,
      };
    }
  }

  /**
   * Send WhatsApp notification using templates
   */
  private async sendWhatsAppNotification(
    eventType: NotificationEventType,
    data: AppointmentNotificationData,
  ): Promise<NotificationResult> {
    const timestamp = new Date();

    if (!data.customerPhone) {
      return {
        success: false,
        channel: NotificationChannel.WHATSAPP,
        error: 'No phone number',
        timestamp,
      };
    }

    // Format date/time for WhatsApp
    const startTimeLocal = utcToTimezone(data.startTime, data.timezone);
    const appointmentDate = new Date(startTimeLocal).toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    });
    const appointmentTime = new Date(startTimeLocal).toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });

    try {
      const templateVariables = {
        customer_name: data.customerName,
        business_name: data.tenantName,
        appointment_date: appointmentDate,
        appointment_time: appointmentTime,
        service_name: data.serviceName,
        appointment_id: data.appointmentId.slice(-8).toUpperCase(),
      };

      let category: TemplateCategory;

      switch (eventType) {
        case NotificationEventType.APPOINTMENT_CREATED:
        case NotificationEventType.APPOINTMENT_CONFIRMED:
          category = TemplateCategory.APPOINTMENT_CONFIRMATION;
          break;

        case NotificationEventType.APPOINTMENT_REMINDER_24H:
        case NotificationEventType.APPOINTMENT_REMINDER_2H:
          category = TemplateCategory.APPOINTMENT_REMINDER;
          break;

        case NotificationEventType.APPOINTMENT_CANCELLED:
          category = TemplateCategory.APPOINTMENT_CANCELLATION;
          break;

        case NotificationEventType.APPOINTMENT_RESCHEDULED:
          category = TemplateCategory.APPOINTMENT_RESCHEDULE;
          // Add previous time info for reschedule
          if (data.previousStartTime) {
            const prevTimeLocal = utcToTimezone(data.previousStartTime, data.timezone);
            Object.assign(templateVariables, {
              old_date: new Date(prevTimeLocal).toLocaleDateString('en-US', {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
              }),
              old_time: new Date(prevTimeLocal).toLocaleTimeString('en-US', {
                hour: 'numeric',
                minute: '2-digit',
                hour12: true,
              }),
              new_date: appointmentDate,
              new_time: appointmentTime,
            });
          }
          break;

        case NotificationEventType.APPOINTMENT_COMPLETED:
          category = TemplateCategory.FOLLOW_UP;
          break;

        default:
          return {
            success: false,
            channel: NotificationChannel.WHATSAPP,
            error: `Unsupported event type for WhatsApp: ${eventType}`,
            timestamp,
          };
      }

      const result = await this.messagingService.sendWhatsAppByCategory(
        data.tenantId,
        data.customerPhone,
        category,
        templateVariables,
      );

      return {
        success: result.success,
        channel: NotificationChannel.WHATSAPP,
        messageId: result.messageSid ?? undefined,
        error: result.error,
        timestamp,
      };
    } catch (error) {
      // If template not found, log and return gracefully
      if (error instanceof Error && error.message.includes('No active template')) {
        this.logger.warn(
          `WhatsApp template not found for event ${eventType} on tenant ${data.tenantId}`,
        );
        return {
          success: false,
          channel: NotificationChannel.WHATSAPP,
          error: 'Template not configured',
          timestamp,
        };
      }

      return {
        success: false,
        channel: NotificationChannel.WHATSAPP,
        error: error instanceof Error ? error.message : 'WhatsApp send failed',
        timestamp,
      };
    }
  }

  /**
   * Send SMS notification
   */
  private async sendSmsNotification(
    eventType: NotificationEventType,
    data: AppointmentNotificationData,
  ): Promise<NotificationResult> {
    const timestamp = new Date();

    if (!data.customerPhone) {
      return {
        success: false,
        channel: NotificationChannel.SMS,
        error: 'No phone number',
        timestamp,
      };
    }

    // Format date/time for SMS (keep short)
    const startTimeLocal = utcToTimezone(data.startTime, data.timezone);
    const appointmentDate = new Date(startTimeLocal).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    });
    const appointmentTime = new Date(startTimeLocal).toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });

    let message: string;

    switch (eventType) {
      case NotificationEventType.APPOINTMENT_CREATED:
      case NotificationEventType.APPOINTMENT_CONFIRMED:
        message = `Hi ${data.customerName}! Your ${data.serviceName} at ${data.tenantName} is confirmed for ${appointmentDate} at ${appointmentTime}. Reply CANCEL to cancel.`;
        break;

      case NotificationEventType.APPOINTMENT_REMINDER_24H:
        message = `Reminder: Your ${data.serviceName} at ${data.tenantName} is tomorrow, ${appointmentDate} at ${appointmentTime}. Reply CONFIRM or CANCEL.`;
        break;

      case NotificationEventType.APPOINTMENT_REMINDER_2H:
        message = `Reminder: Your ${data.serviceName} at ${data.tenantName} is in 2 hours at ${appointmentTime}. See you soon!`;
        break;

      case NotificationEventType.APPOINTMENT_CANCELLED:
        message = `Hi ${data.customerName}, your ${data.serviceName} at ${data.tenantName} for ${appointmentDate} has been cancelled. Reply BOOK to reschedule.`;
        break;

      case NotificationEventType.APPOINTMENT_RESCHEDULED:
        message = `Hi ${data.customerName}, your ${data.serviceName} at ${data.tenantName} has been rescheduled to ${appointmentDate} at ${appointmentTime}. Reply CANCEL to cancel.`;
        break;

      default:
        return {
          success: false,
          channel: NotificationChannel.SMS,
          error: `Unsupported event type for SMS: ${eventType}`,
          timestamp,
        };
    }

    try {
      const result = await this.messagingService.sendSms(data.tenantId, {
        to: data.customerPhone,
        body: message,
      });

      return {
        success: result.status !== 'failed',
        channel: NotificationChannel.SMS,
        messageId: result.messageSid ?? undefined,
        error: result.error,
        timestamp,
      };
    } catch (error) {
      return {
        success: false,
        channel: NotificationChannel.SMS,
        error: error instanceof Error ? error.message : 'SMS send failed',
        timestamp,
      };
    }
  }

  /**
   * Build cancellation email HTML
   */
  private buildCancellationEmailHtml(
    data: AppointmentNotificationData,
    appointmentDate: string,
    appointmentTime: string,
  ): string {
    return `
      <h2>Appointment Cancelled</h2>
      <p>Dear ${data.customerName},</p>
      <p>Your appointment has been cancelled:</p>
      <ul>
        <li><strong>Service:</strong> ${data.serviceName}</li>
        <li><strong>Date:</strong> ${appointmentDate}</li>
        <li><strong>Time:</strong> ${appointmentTime}</li>
        <li><strong>Location:</strong> ${data.locationName}</li>
      </ul>
      <p>If you did not request this cancellation or would like to reschedule, please contact us.</p>
      <p>Best regards,<br>${data.tenantName}</p>
    `;
  }

  /**
   * Build cancellation email text
   */
  private buildCancellationEmailText(
    data: AppointmentNotificationData,
    appointmentDate: string,
    appointmentTime: string,
  ): string {
    return `Your appointment has been cancelled.\n\nService: ${data.serviceName}\nDate: ${appointmentDate}\nTime: ${appointmentTime}\nLocation: ${data.locationName}\n\nIf you did not request this cancellation or would like to reschedule, please contact us.`;
  }

  /**
   * Send reschedule email
   */
  private async sendRescheduleEmail(
    data: AppointmentNotificationData,
    newDate: string,
    newTime: string,
    duration: string,
  ) {
    if (!data.customerEmail) {
      throw new Error('No email address');
    }

    let previousDate = 'N/A';
    let previousTime = 'N/A';

    if (data.previousStartTime) {
      const prevTimeLocal = utcToTimezone(data.previousStartTime, data.timezone);
      previousDate = new Date(prevTimeLocal).toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });
      previousTime = new Date(prevTimeLocal).toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      });
    }

    return this.emailService.sendEmail({
      to: [data.customerEmail],
      from: '',
      subject: `Your appointment has been rescheduled - ${data.tenantName}`,
      html: `
        <h2>Appointment Rescheduled</h2>
        <p>Dear ${data.customerName},</p>
        <p>Your appointment has been rescheduled:</p>
        <h3>Previous Appointment:</h3>
        <ul>
          <li><strong>Date:</strong> ${previousDate}</li>
          <li><strong>Time:</strong> ${previousTime}</li>
        </ul>
        <h3>New Appointment:</h3>
        <ul>
          <li><strong>Service:</strong> ${data.serviceName}</li>
          <li><strong>Date:</strong> ${newDate}</li>
          <li><strong>Time:</strong> ${newTime}</li>
          <li><strong>Duration:</strong> ${duration}</li>
          <li><strong>Location:</strong> ${data.locationName}</li>
          ${data.staffName ? `<li><strong>Staff:</strong> ${data.staffName}</li>` : ''}
        </ul>
        <p>If you have any questions about this change, please contact us.</p>
        <p>Best regards,<br>${data.tenantName}</p>
      `,
      text: `Your appointment has been rescheduled.\n\nPrevious: ${previousDate} at ${previousTime}\nNew: ${newDate} at ${newTime}\n\nService: ${data.serviceName}\nDuration: ${duration}\nLocation: ${data.locationName}\n\nIf you have any questions about this change, please contact us.`,
    });
  }

  /**
   * Send email notification to assigned staff member
   */
  private async sendStaffEmailNotification(
    eventType: NotificationEventType,
    data: AppointmentNotificationData,
  ): Promise<NotificationResult> {
    const timestamp = new Date();

    if (!data.staffEmail) {
      return {
        success: true,
        channel: NotificationChannel.EMAIL,
        timestamp,
      };
    }

    // Format date/time for email
    const startTimeLocal = utcToTimezone(data.startTime, data.timezone);
    const appointmentDate = new Date(startTimeLocal).toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
    const appointmentTime = new Date(startTimeLocal).toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });

    // Calculate duration
    const durationMs = data.endTime.getTime() - data.startTime.getTime();
    const durationMinutes = Math.round(durationMs / 60000);
    const duration =
      durationMinutes >= 60
        ? `${Math.floor(durationMinutes / 60)} hour${Math.floor(durationMinutes / 60) > 1 ? 's' : ''}${durationMinutes % 60 > 0 ? ` ${durationMinutes % 60} min` : ''}`
        : `${durationMinutes} minutes`;

    try {
      const { subject, html, text } = this.buildStaffEmailContent(
        eventType,
        data,
        appointmentDate,
        appointmentTime,
        duration,
      );

      const result = await this.emailService.sendEmail({
        to: [data.staffEmail],
        from: '',
        subject,
        html,
        text,
      });

      return {
        success: result.success,
        channel: NotificationChannel.EMAIL,
        messageId: result.messageId,
        error: result.error,
        timestamp,
      };
    } catch (error) {
      this.logger.error(`Staff email notification failed: ${error}`);
      return {
        success: false,
        channel: NotificationChannel.EMAIL,
        error: error instanceof Error ? error.message : 'Staff email send failed',
        timestamp,
      };
    }
  }

  /**
   * Build staff-perspective email content for each event type
   */
  private buildStaffEmailContent(
    eventType: NotificationEventType,
    data: AppointmentNotificationData,
    appointmentDate: string,
    appointmentTime: string,
    duration: string,
  ): { subject: string; html: string; text: string } {
    const customerName = data.customerName;
    const serviceName = data.serviceName;
    const tenantName = data.tenantName;
    const locationName = data.locationName;

    switch (eventType) {
      case NotificationEventType.APPOINTMENT_CREATED:
        return {
          subject: `New appointment with ${customerName} for ${serviceName} — ${tenantName}`,
          html: `
            <h2>New Appointment Assigned</h2>
            <p>You have a new appointment:</p>
            <ul>
              <li><strong>Customer:</strong> ${customerName}</li>
              <li><strong>Service:</strong> ${serviceName}</li>
              <li><strong>Date:</strong> ${appointmentDate}</li>
              <li><strong>Time:</strong> ${appointmentTime}</li>
              <li><strong>Duration:</strong> ${duration}</li>
              <li><strong>Location:</strong> ${locationName}</li>
            </ul>
            <p>Best regards,<br>${tenantName}</p>
          `,
          text: `New appointment assigned.\n\nCustomer: ${customerName}\nService: ${serviceName}\nDate: ${appointmentDate}\nTime: ${appointmentTime}\nDuration: ${duration}\nLocation: ${locationName}`,
        };

      case NotificationEventType.APPOINTMENT_CONFIRMED:
        return {
          subject: `Appointment confirmed — ${customerName} for ${serviceName} — ${tenantName}`,
          html: `
            <h2>Appointment Confirmed</h2>
            <p>The following appointment has been confirmed:</p>
            <ul>
              <li><strong>Customer:</strong> ${customerName}</li>
              <li><strong>Service:</strong> ${serviceName}</li>
              <li><strong>Date:</strong> ${appointmentDate}</li>
              <li><strong>Time:</strong> ${appointmentTime}</li>
              <li><strong>Duration:</strong> ${duration}</li>
              <li><strong>Location:</strong> ${locationName}</li>
            </ul>
            <p>Best regards,<br>${tenantName}</p>
          `,
          text: `Appointment confirmed.\n\nCustomer: ${customerName}\nService: ${serviceName}\nDate: ${appointmentDate}\nTime: ${appointmentTime}\nDuration: ${duration}\nLocation: ${locationName}`,
        };

      case NotificationEventType.APPOINTMENT_CANCELLED:
        return {
          subject: `Appointment cancelled — ${customerName} for ${serviceName} — ${tenantName}`,
          html: `
            <h2>Appointment Cancelled</h2>
            <p>The following appointment has been cancelled:</p>
            <ul>
              <li><strong>Customer:</strong> ${customerName}</li>
              <li><strong>Service:</strong> ${serviceName}</li>
              <li><strong>Date:</strong> ${appointmentDate}</li>
              <li><strong>Time:</strong> ${appointmentTime}</li>
              <li><strong>Location:</strong> ${locationName}</li>
            </ul>
            <p>Your time slot is now available.</p>
            <p>Best regards,<br>${tenantName}</p>
          `,
          text: `Appointment cancelled.\n\nCustomer: ${customerName}\nService: ${serviceName}\nDate: ${appointmentDate}\nTime: ${appointmentTime}\nLocation: ${locationName}\n\nYour time slot is now available.`,
        };

      case NotificationEventType.APPOINTMENT_RESCHEDULED: {
        let previousDate = 'N/A';
        let previousTime = 'N/A';
        if (data.previousStartTime) {
          const prevTimeLocal = utcToTimezone(data.previousStartTime, data.timezone);
          previousDate = new Date(prevTimeLocal).toLocaleDateString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          });
          previousTime = new Date(prevTimeLocal).toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit',
            hour12: true,
          });
        }
        return {
          subject: `Appointment rescheduled — ${customerName}, now ${appointmentDate} — ${tenantName}`,
          html: `
            <h2>Appointment Rescheduled</h2>
            <p>The following appointment has been rescheduled:</p>
            <h3>Previous:</h3>
            <ul>
              <li><strong>Date:</strong> ${previousDate}</li>
              <li><strong>Time:</strong> ${previousTime}</li>
            </ul>
            <h3>New:</h3>
            <ul>
              <li><strong>Customer:</strong> ${customerName}</li>
              <li><strong>Service:</strong> ${serviceName}</li>
              <li><strong>Date:</strong> ${appointmentDate}</li>
              <li><strong>Time:</strong> ${appointmentTime}</li>
              <li><strong>Duration:</strong> ${duration}</li>
              <li><strong>Location:</strong> ${locationName}</li>
            </ul>
            <p>Best regards,<br>${tenantName}</p>
          `,
          text: `Appointment rescheduled.\n\nPrevious: ${previousDate} at ${previousTime}\nNew: ${appointmentDate} at ${appointmentTime}\n\nCustomer: ${customerName}\nService: ${serviceName}\nDuration: ${duration}\nLocation: ${locationName}`,
        };
      }

      case NotificationEventType.APPOINTMENT_REMINDER_24H:
      case NotificationEventType.APPOINTMENT_REMINDER_2H: {
        const timeframe =
          eventType === NotificationEventType.APPOINTMENT_REMINDER_24H
            ? 'tomorrow'
            : 'in 2 hours';
        return {
          subject: `Upcoming appointment ${timeframe} — ${customerName} for ${serviceName} — ${tenantName}`,
          html: `
            <h2>Upcoming Appointment ${timeframe.charAt(0).toUpperCase() + timeframe.slice(1)}</h2>
            <p>You have an appointment ${timeframe}:</p>
            <ul>
              <li><strong>Customer:</strong> ${customerName}</li>
              <li><strong>Service:</strong> ${serviceName}</li>
              <li><strong>Date:</strong> ${appointmentDate}</li>
              <li><strong>Time:</strong> ${appointmentTime}</li>
              <li><strong>Duration:</strong> ${duration}</li>
              <li><strong>Location:</strong> ${locationName}</li>
            </ul>
            <p>Best regards,<br>${tenantName}</p>
          `,
          text: `Reminder: You have an appointment ${timeframe}.\n\nCustomer: ${customerName}\nService: ${serviceName}\nDate: ${appointmentDate}\nTime: ${appointmentTime}\nDuration: ${duration}\nLocation: ${locationName}`,
        };
      }

      case NotificationEventType.APPOINTMENT_COMPLETED:
        return {
          subject: `Appointment completed — ${customerName} for ${serviceName} — ${tenantName}`,
          html: `
            <h2>Appointment Completed</h2>
            <p>The following appointment has been marked as completed:</p>
            <ul>
              <li><strong>Customer:</strong> ${customerName}</li>
              <li><strong>Service:</strong> ${serviceName}</li>
              <li><strong>Date:</strong> ${appointmentDate}</li>
              <li><strong>Time:</strong> ${appointmentTime}</li>
              <li><strong>Location:</strong> ${locationName}</li>
            </ul>
            <p>Best regards,<br>${tenantName}</p>
          `,
          text: `Appointment completed.\n\nCustomer: ${customerName}\nService: ${serviceName}\nDate: ${appointmentDate}\nTime: ${appointmentTime}\nLocation: ${locationName}`,
        };

      default:
        return {
          subject: `Appointment update — ${customerName} — ${tenantName}`,
          html: `
            <h2>Appointment Update</h2>
            <p>There is an update for your appointment with ${customerName}:</p>
            <ul>
              <li><strong>Service:</strong> ${serviceName}</li>
              <li><strong>Date:</strong> ${appointmentDate}</li>
              <li><strong>Time:</strong> ${appointmentTime}</li>
              <li><strong>Location:</strong> ${locationName}</li>
            </ul>
            <p>Best regards,<br>${tenantName}</p>
          `,
          text: `Appointment update.\n\nCustomer: ${customerName}\nService: ${serviceName}\nDate: ${appointmentDate}\nTime: ${appointmentTime}\nLocation: ${locationName}`,
        };
    }
  }
}
