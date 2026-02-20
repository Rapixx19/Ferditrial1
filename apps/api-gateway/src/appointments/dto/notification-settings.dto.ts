import 'reflect-metadata';
import {
  IsOptional,
  IsBoolean,
  IsArray,
  IsString,
  IsEnum,
  ValidateNested,
  IsObject,
} from 'class-validator';
import { Type } from 'class-transformer';

/**
 * Supported notification channels for appointment communications
 */
export enum NotificationChannel {
  EMAIL = 'email',
  WHATSAPP = 'whatsapp',
  SMS = 'sms',
}

/**
 * Notification event types that can trigger notifications
 */
export enum NotificationEventType {
  APPOINTMENT_CREATED = 'appointment_created',
  APPOINTMENT_CONFIRMED = 'appointment_confirmed',
  APPOINTMENT_CANCELLED = 'appointment_cancelled',
  APPOINTMENT_RESCHEDULED = 'appointment_rescheduled',
  APPOINTMENT_REMINDER_24H = 'appointment_reminder_24h',
  APPOINTMENT_REMINDER_2H = 'appointment_reminder_2h',
  APPOINTMENT_COMPLETED = 'appointment_completed',
  NO_SHOW = 'no_show',
}

/**
 * Configuration for a single notification channel
 */
export class ChannelConfigDto {
  @IsBoolean()
  enabled!: boolean;

  @IsOptional()
  @IsString()
  templateId?: string; // Custom template ID for this channel
}

/**
 * Configuration for a specific notification event
 */
export class NotificationEventConfigDto {
  @IsBoolean()
  enabled!: boolean;

  @IsArray()
  @IsEnum(NotificationChannel, { each: true })
  channels!: NotificationChannel[];

  @IsOptional()
  @IsObject()
  emailTemplateId?: string; // Override email template

  @IsOptional()
  @IsObject()
  whatsappTemplateId?: string; // Override WhatsApp template

  @IsOptional()
  @IsObject()
  smsTemplateId?: string; // Override SMS template
}

/**
 * Reminder timing configuration
 */
export class ReminderTimingDto {
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @IsOptional()
  @IsArray()
  hours?: number[]; // Hours before appointment to send reminder (e.g., [24, 2])
}

/**
 * Complete tenant notification settings structure
 * Stored in tenant.settings.notificationSettings
 */
export class TenantNotificationSettingsDto {
  /**
   * Global enable/disable for all appointment notifications
   */
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  /**
   * Default channels to use when event-specific config is not set
   */
  @IsOptional()
  @IsArray()
  @IsEnum(NotificationChannel, { each: true })
  defaultChannels?: NotificationChannel[];

  /**
   * Channel-specific settings
   */
  @IsOptional()
  @ValidateNested()
  @Type(() => ChannelConfigDto)
  email?: ChannelConfigDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => ChannelConfigDto)
  whatsapp?: ChannelConfigDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => ChannelConfigDto)
  sms?: ChannelConfigDto;

  /**
   * Event-specific configurations
   */
  @IsOptional()
  @ValidateNested()
  @Type(() => NotificationEventConfigDto)
  appointmentCreated?: NotificationEventConfigDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => NotificationEventConfigDto)
  appointmentConfirmed?: NotificationEventConfigDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => NotificationEventConfigDto)
  appointmentCancelled?: NotificationEventConfigDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => NotificationEventConfigDto)
  appointmentRescheduled?: NotificationEventConfigDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => NotificationEventConfigDto)
  appointmentCompleted?: NotificationEventConfigDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => NotificationEventConfigDto)
  noShow?: NotificationEventConfigDto;

  /**
   * Reminder configuration
   */
  @IsOptional()
  @ValidateNested()
  @Type(() => ReminderTimingDto)
  reminders?: ReminderTimingDto;

  /**
   * Staff notification settings (email notifications to assigned staff)
   */
  @IsOptional()
  @IsObject()
  staffNotifications?: StaffNotificationSettings;
}

/**
 * Staff notification settings (tenant-level toggle)
 */
export interface StaffNotificationSettings {
  enabled: boolean;
}

/**
 * Customer notification preferences structure
 * Stored in customerContext.reminderPreferences
 */
export interface CustomerNotificationPreferences {
  /**
   * Opt-in/out for specific channels
   */
  channels?: {
    email?: boolean;
    whatsapp?: boolean;
    sms?: boolean;
  };

  /**
   * Preferred channel (if customer has a preference)
   */
  preferredChannel?: NotificationChannel;

  /**
   * Unsubscribe from all notifications
   */
  unsubscribed?: boolean;

  /**
   * Quiet hours (don't disturb during these times)
   */
  quietHours?: {
    enabled?: boolean;
    start?: string; // HH:mm format
    end?: string; // HH:mm format
    timezone?: string; // Customer's timezone
  };
}

/**
 * Default notification settings for new tenants
 */
export const DEFAULT_NOTIFICATION_SETTINGS: TenantNotificationSettingsDto = {
  enabled: true,
  defaultChannels: [NotificationChannel.EMAIL],
  email: { enabled: true },
  whatsapp: { enabled: false },
  sms: { enabled: false },
  appointmentCreated: {
    enabled: true,
    channels: [NotificationChannel.EMAIL],
  },
  appointmentConfirmed: {
    enabled: true,
    channels: [NotificationChannel.EMAIL],
  },
  appointmentCancelled: {
    enabled: true,
    channels: [NotificationChannel.EMAIL],
  },
  appointmentRescheduled: {
    enabled: true,
    channels: [NotificationChannel.EMAIL],
  },
  appointmentCompleted: {
    enabled: false,
    channels: [],
  },
  noShow: {
    enabled: false,
    channels: [],
  },
  reminders: {
    enabled: true,
    hours: [24],
  },
  staffNotifications: {
    enabled: true,
  },
};

/**
 * Notification result for tracking
 */
export interface NotificationResult {
  success: boolean;
  channel: NotificationChannel;
  messageId?: string;
  error?: string;
  timestamp: Date;
}

/**
 * Multi-channel notification results
 */
export interface MultiChannelNotificationResult {
  appointmentId: string;
  eventType: NotificationEventType;
  results: NotificationResult[];
  allSuccessful: boolean;
  timestamp: Date;
}
