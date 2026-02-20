/**
 * Event names for appointment-related events
 */
export const AppointmentEvents = {
  CREATED: 'appointment.created',
  UPDATED: 'appointment.updated',
  CANCELLED: 'appointment.cancelled',
  RESCHEDULED: 'appointment.rescheduled',
  CONFIRMED: 'appointment.confirmed',
  REMINDER_SENT: 'appointment.reminder.sent',
} as const;

/**
 * Base class for appointment events
 */
export abstract class BaseAppointmentEvent {
  constructor(
    public readonly tenantId: string,
    public readonly appointmentId: string,
    public readonly timestamp: Date = new Date(),
  ) {}
}

/**
 * Event emitted when an appointment is created
 */
export class AppointmentCreatedEvent extends BaseAppointmentEvent {
  constructor(
    tenantId: string,
    appointmentId: string,
    public readonly customerId: string,
    public readonly serviceId: string,
    public readonly serviceName: string,
    public readonly startTime: Date,
    public readonly endTime: Date,
    public readonly confirmationNumber: string,
    public readonly bookedVia?: string,
  ) {
    super(tenantId, appointmentId);
  }
}

/**
 * Event emitted when an appointment is cancelled
 */
export class AppointmentCancelledEvent extends BaseAppointmentEvent {
  constructor(
    tenantId: string,
    appointmentId: string,
    public readonly customerId: string,
    public readonly serviceName: string,
    public readonly startTime: Date,
    public readonly reason?: string,
    public readonly cancelledVia?: string,
  ) {
    super(tenantId, appointmentId);
  }
}

/**
 * Event emitted when an appointment is rescheduled
 */
export class AppointmentRescheduledEvent extends BaseAppointmentEvent {
  constructor(
    tenantId: string,
    appointmentId: string,
    public readonly customerId: string,
    public readonly serviceName: string,
    public readonly previousStartTime: Date,
    public readonly newStartTime: Date,
    public readonly newEndTime: Date,
    public readonly rescheduledVia?: string,
  ) {
    super(tenantId, appointmentId);
  }
}

/**
 * Event emitted when an appointment is confirmed
 */
export class AppointmentConfirmedEvent extends BaseAppointmentEvent {
  constructor(
    tenantId: string,
    appointmentId: string,
    public readonly customerId: string,
    public readonly confirmedVia: 'sms' | 'email' | 'call' | 'web',
  ) {
    super(tenantId, appointmentId);
  }
}

/**
 * Event emitted when an appointment reminder is sent
 */
export class AppointmentReminderSentEvent extends BaseAppointmentEvent {
  constructor(
    tenantId: string,
    appointmentId: string,
    public readonly customerId: string,
    public readonly reminderType: 'sms' | 'email',
    public readonly hoursBeforeAppointment: number,
  ) {
    super(tenantId, appointmentId);
  }
}
