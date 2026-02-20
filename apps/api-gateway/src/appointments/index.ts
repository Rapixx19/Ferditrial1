// Module
export { AppointmentsModule } from './appointments.module.js';

// Services
export { AppointmentsService } from './appointments.service.js';
export { AppointmentNotificationService } from './appointment-notification.service.js';
export { RecurringAppointmentsService } from './recurring-appointments.service.js';

// Controller
export { AppointmentsController } from './appointments.controller.js';

// DTOs
export {
  // Appointment DTOs
  CreateAppointmentDto,
  UpdateAppointmentDto,
  // Reschedule DTOs
  RescheduleAppointmentDto,
  // Recurring DTOs
  CreateRecurringAppointmentDto,
  UpdateRecurringAppointmentDto,
  CancelRecurringSeriesDto,
  AddRecurrenceExceptionDto,
  ModifySeriesFromDto,
  TerminateSeriesDto,
  UpdateSingleOccurrenceDto,
  // Notification DTOs
  NotificationChannel,
  NotificationEventType,
  ChannelConfigDto,
  NotificationEventConfigDto,
  ReminderTimingDto,
  TenantNotificationSettingsDto,
  DEFAULT_NOTIFICATION_SETTINGS,
} from './dto/index.js';

export type {
  // Appointment Types
  AppointmentTimezoneInfo,
  AppointmentResponse,
  AppointmentListResponse,
  AvailabilitySlot,
  // Reschedule Types
  RescheduleAppointmentResponse,
  // Recurring Types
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
  // Notification Types
  CustomerNotificationPreferences,
  NotificationResult,
  MultiChannelNotificationResult,
} from './dto/index.js';
