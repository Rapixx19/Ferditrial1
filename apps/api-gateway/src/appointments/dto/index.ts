// Appointment DTOs
export { CreateAppointmentDto, UpdateAppointmentDto } from './appointment.dto.js';

export type {
  AppointmentTimezoneInfo,
  AppointmentResponse,
  AppointmentListResponse,
  AvailabilitySlot,
} from './appointment.dto.js';

// Reschedule DTOs
export { RescheduleAppointmentDto } from './reschedule.dto.js';

export type { RescheduleAppointmentResponse } from './reschedule.dto.js';

// Recurring DTOs
export {
  CreateRecurringAppointmentDto,
  UpdateRecurringAppointmentDto,
  CancelRecurringSeriesDto,
  AddRecurrenceExceptionDto,
  ModifySeriesFromDto,
  TerminateSeriesDto,
  UpdateSingleOccurrenceDto,
} from './recurring.dto.js';

export type {
  RecurrenceFrequency,
  RecurringSeriesInfo,
  RecurringAppointmentSeriesResponse,
  RecurringSeriesAppointmentsResponse,
  CancelSeriesResponse,
  ExceptionResponse,
  ExceptionListResponse,
  ModifySeriesFromResponse,
  TerminateSeriesResponse,
  UpdateSingleOccurrenceResponse,
} from './recurring.dto.js';

// Notification Settings DTOs
export {
  NotificationChannel,
  NotificationEventType,
  ChannelConfigDto,
  NotificationEventConfigDto,
  ReminderTimingDto,
  TenantNotificationSettingsDto,
  DEFAULT_NOTIFICATION_SETTINGS,
} from './notification-settings.dto.js';

export type {
  CustomerNotificationPreferences,
  NotificationResult,
  MultiChannelNotificationResult,
} from './notification-settings.dto.js';
