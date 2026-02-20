/**
 * Real-time event types and DTOs for WebSocket communication
 */

/**
 * Supported real-time event types
 */
export enum RealtimeEventType {
  // Appointment events
  APPOINTMENT_CREATED = 'appointment.created',
  APPOINTMENT_UPDATED = 'appointment.updated',
  APPOINTMENT_CANCELLED = 'appointment.cancelled',
  APPOINTMENT_RESCHEDULED = 'appointment.rescheduled',
  APPOINTMENT_SERIES_CREATED = 'appointment.series.created',
  APPOINTMENT_SERIES_CANCELLED = 'appointment.series.cancelled',

  // Message events
  MESSAGE_RECEIVED = 'message.received',

  // Call events
  CALL_STARTED = 'call.started',
  CALL_ENDED = 'call.ended',

  // Customer events
  CUSTOMER_UPDATED = 'customer.updated',

  // Sync events
  SYNC_COMPLETED = 'sync.completed',

  // Human takeover events
  HUMAN_TAKEOVER_INITIATED = 'human.takeover.initiated',
  HUMAN_TAKEOVER_RELEASED = 'human.takeover.released',
  HUMAN_MESSAGE_RECEIVED = 'human.message.received',

  // Order events (for delivery-based businesses)
  ORDER_CREATED = 'order.created',
  ORDER_UPDATED = 'order.updated',
  ORDER_STATUS_CHANGED = 'order.status.changed',
  ORDER_CANCELLED = 'order.cancelled',
}

/**
 * Base interface for all real-time events
 */
export interface RealtimeEventBase {
  /** The event type */
  event: RealtimeEventType | string;
  /** Timestamp when the event was emitted */
  timestamp: string;
  /** The tenant ID this event belongs to */
  tenantId: string;
}

/**
 * Appointment event payload
 */
export interface AppointmentEventPayload {
  id: string;
  tenantId: string;
  customerId: string | null;
  serviceId: string | null;
  staffId: string | null;
  locationId: string | null;
  startTime: string;
  endTime: string;
  status: string;
  notes: string | null;
}

/**
 * Appointment created event
 */
export interface AppointmentCreatedEvent extends RealtimeEventBase {
  event: RealtimeEventType.APPOINTMENT_CREATED;
  data: AppointmentEventPayload;
}

/**
 * Appointment updated event
 */
export interface AppointmentUpdatedEvent extends RealtimeEventBase {
  event: RealtimeEventType.APPOINTMENT_UPDATED;
  data: AppointmentEventPayload & {
    /** Fields that were changed */
    changedFields?: string[];
  };
}

/**
 * Appointment cancelled event
 */
export interface AppointmentCancelledEvent extends RealtimeEventBase {
  event: RealtimeEventType.APPOINTMENT_CANCELLED;
  data: {
    id: string;
    tenantId: string;
    customerId: string | null;
    /** Reason for cancellation if provided */
    reason?: string;
  };
}

/**
 * Message event payload
 */
export interface MessageEventPayload {
  id: string;
  tenantId: string;
  customerId: string | null;
  interactionId: string | null;
  channel: string | null;
  direction: string | null;
  content: string | null;
  status: string | null;
  externalMessageId: string | null;
}

/**
 * Message received event
 */
export interface MessageReceivedEvent extends RealtimeEventBase {
  event: RealtimeEventType.MESSAGE_RECEIVED;
  data: MessageEventPayload;
}

/**
 * Call event payload
 */
export interface CallEventPayload {
  id: string;
  tenantId: string;
  customerId: string | null;
  interactionId: string | null;
  direction: string | null;
  status: string | null;
  phoneNumber: string | null;
  externalCallId: string | null;
  /** Duration in seconds (only for call.ended) */
  durationSeconds?: number;
}

/**
 * Call started event
 */
export interface CallStartedEvent extends RealtimeEventBase {
  event: RealtimeEventType.CALL_STARTED;
  data: CallEventPayload;
}

/**
 * Call ended event
 */
export interface CallEndedEvent extends RealtimeEventBase {
  event: RealtimeEventType.CALL_ENDED;
  data: CallEventPayload & {
    durationSeconds: number;
    endReason?: string;
  };
}

/**
 * Customer event payload
 */
export interface CustomerEventPayload {
  id: string;
  tenantId: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  /** Fields that were changed */
  changedFields?: string[];
}

/**
 * Customer updated event
 */
export interface CustomerUpdatedEvent extends RealtimeEventBase {
  event: RealtimeEventType.CUSTOMER_UPDATED;
  data: CustomerEventPayload;
}

/**
 * Sync completed event payload
 */
export interface SyncCompletedEventPayload {
  tenantId: string;
  /** Type of sync (e.g., 'crm', 'calendar', 'contacts') */
  syncType: string;
  /** Number of records synced */
  recordCount: number;
  /** Whether the sync was successful */
  success: boolean;
  /** Error message if sync failed */
  error?: string;
}

/**
 * Sync completed event
 */
export interface SyncCompletedEvent extends RealtimeEventBase {
  event: RealtimeEventType.SYNC_COMPLETED;
  data: SyncCompletedEventPayload;
}

/**
 * Appointment rescheduled event payload
 */
export interface AppointmentRescheduledEventPayload {
  id: string;
  tenantId: string;
  customerId: string | null;
  serviceId: string | null;
  staffId: string | null;
  locationId: string | null;
  previousStartTime: string;
  previousEndTime: string;
  newStartTime: string;
  newEndTime: string;
  rescheduleCount: number;
  reason?: string;
}

/**
 * Appointment rescheduled event
 */
export interface AppointmentRescheduledEvent extends RealtimeEventBase {
  event: RealtimeEventType.APPOINTMENT_RESCHEDULED;
  data: AppointmentRescheduledEventPayload;
}

/**
 * Recurring appointment series created event payload
 */
export interface AppointmentSeriesCreatedEventPayload {
  groupId: string;
  seriesName: string | null;
  recurrenceFrequency: 'daily' | 'weekly' | 'biweekly' | 'monthly';
  totalCreated: number;
  failedCount: number;
}

/**
 * Appointment series created event
 */
export interface AppointmentSeriesCreatedEvent extends RealtimeEventBase {
  event: RealtimeEventType.APPOINTMENT_SERIES_CREATED;
  data: AppointmentSeriesCreatedEventPayload;
}

/**
 * Recurring appointment series cancelled event payload
 */
export interface AppointmentSeriesCancelledEventPayload {
  groupId: string;
  cancelledCount: number;
  remainingCount: number;
  cancelScope: 'all' | 'future';
  reason?: string;
}

/**
 * Appointment series cancelled event
 */
export interface AppointmentSeriesCancelledEvent extends RealtimeEventBase {
  event: RealtimeEventType.APPOINTMENT_SERIES_CANCELLED;
  data: AppointmentSeriesCancelledEventPayload;
}

/**
 * Human takeover initiated event payload
 */
export interface HumanTakeoverEventPayload {
  customerId: string;
  customerName: string | null;
  customerPhone: string | null;
  agentId: string;
  agentName: string | null;
  reason: string | null;
}

/**
 * Human takeover initiated event
 */
export interface HumanTakeoverInitiatedEvent extends RealtimeEventBase {
  event: RealtimeEventType.HUMAN_TAKEOVER_INITIATED;
  data: HumanTakeoverEventPayload;
}

/**
 * Human takeover released event payload
 */
export interface HumanTakeoverReleasedEventPayload {
  customerId: string;
}

/**
 * Human takeover released event
 */
export interface HumanTakeoverReleasedEvent extends RealtimeEventBase {
  event: RealtimeEventType.HUMAN_TAKEOVER_RELEASED;
  data: HumanTakeoverReleasedEventPayload;
}

/**
 * Human message received event payload (for dashboard updates during human mode)
 */
export interface HumanMessageEventPayload {
  customerId: string;
  customerName: string | null;
  message: string;
  direction: 'inbound' | 'outbound';
  channel: string;
  timestamp: string;
  messageId?: string;
}

/**
 * Human message received event
 */
export interface HumanMessageReceivedEvent extends RealtimeEventBase {
  event: RealtimeEventType.HUMAN_MESSAGE_RECEIVED;
  data: HumanMessageEventPayload;
}

// ============================================
// Order Events (Delivery-based businesses)
// ============================================

/**
 * Order item summary for events
 */
export interface OrderItemSummary {
  itemName: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

/**
 * Order event payload
 */
export interface OrderEventPayload {
  id: string;
  tenantId: string;
  orderNumber: string;
  orderType: 'delivery' | 'pickup';
  status: string;
  customerName: string | null;
  customerPhone: string;
  totalAmount: number;
  items: OrderItemSummary[];
  createdAt: string;
  estimatedReadyTime?: string | null;
  estimatedDeliveryTime?: string | null;
}

/**
 * Order created event
 */
export interface OrderCreatedEvent extends RealtimeEventBase {
  event: RealtimeEventType.ORDER_CREATED;
  data: {
    order: OrderEventPayload;
    timestamp: string;
  };
}

/**
 * Order updated event
 */
export interface OrderUpdatedEvent extends RealtimeEventBase {
  event: RealtimeEventType.ORDER_UPDATED;
  data: {
    order: OrderEventPayload;
    changedFields?: string[];
    timestamp: string;
  };
}

/**
 * Order status changed event
 */
export interface OrderStatusChangedEvent extends RealtimeEventBase {
  event: RealtimeEventType.ORDER_STATUS_CHANGED;
  data: {
    order: OrderEventPayload;
    previousStatus: string;
    changedBy?: string;
    timestamp: string;
  };
}

/**
 * Order cancelled event
 */
export interface OrderCancelledEvent extends RealtimeEventBase {
  event: RealtimeEventType.ORDER_CANCELLED;
  data: {
    orderId: string;
    orderNumber: string;
    reason?: string;
    timestamp: string;
  };
}

/**
 * Union type of all real-time events
 */
export type RealtimeEvent =
  | AppointmentCreatedEvent
  | AppointmentUpdatedEvent
  | AppointmentCancelledEvent
  | AppointmentRescheduledEvent
  | AppointmentSeriesCreatedEvent
  | AppointmentSeriesCancelledEvent
  | MessageReceivedEvent
  | CallStartedEvent
  | CallEndedEvent
  | CustomerUpdatedEvent
  | SyncCompletedEvent
  | HumanTakeoverInitiatedEvent
  | HumanTakeoverReleasedEvent
  | HumanMessageReceivedEvent
  | OrderCreatedEvent
  | OrderUpdatedEvent
  | OrderStatusChangedEvent
  | OrderCancelledEvent;

/**
 * Client subscription request
 */
export interface SubscribeRequest {
  /** Room to subscribe to (e.g., 'tenant:123', 'user:456') */
  room: string;
}

/**
 * Client unsubscribe request
 */
export interface UnsubscribeRequest {
  /** Room to unsubscribe from */
  room: string;
}

/**
 * WebSocket connection authenticated user
 */
export interface WsAuthenticatedUser {
  id: string;
  email: string;
  role: string;
  tenantId: string | null;
}

/**
 * Socket with authenticated user attached
 */
export interface AuthenticatedSocket {
  id: string;
  data: {
    user?: WsAuthenticatedUser;
  };
  handshake: {
    auth?: {
      token?: string;
    };
    query?: {
      token?: string;
    };
  };
  join(room: string): void;
  leave(room: string): void;
  emit(event: string, data: unknown): void;
  disconnect(close?: boolean): void;
}
