import { Injectable, Logger } from '@nestjs/common';
import { NotificationsGateway } from './notifications.gateway.js';

/**
 * Notification Event Types
 */
export enum NotificationEvent {
  CONVERSATION_NEW = 'conversation.new',
  CONVERSATION_MESSAGE = 'conversation.message',
  CONVERSATION_ESCALATED = 'conversation.escalated',
  CONVERSATION_TAKEOVER = 'conversation.takeover',
  CONVERSATION_RELEASED = 'conversation.released',
  APPOINTMENT_CREATED = 'appointment.created',
  APPOINTMENT_UPDATED = 'appointment.updated',
  APPOINTMENT_CANCELLED = 'appointment.cancelled',
  LEAD_NEW = 'lead.new',
  LEAD_UPDATED = 'lead.updated',
}

/**
 * Data types for notification payloads
 */
export interface NewConversationData {
  customerId: string;
  customerPhone: string;
  channel: string;
  conversationId?: string;
}

export interface MessageReceivedData {
  customerId: string;
  message: string;
  direction: 'inbound' | 'outbound';
  conversationId?: string;
  messageId?: string;
}

export interface EscalationData {
  customerId: string;
  reason: string;
  sentiment?: string;
  conversationId?: string;
}

export interface TakeoverData {
  customerId: string;
  agentId: string;
  agentName: string;
  conversationId?: string;
}

export interface ReleasedData {
  customerId: string;
  conversationId?: string;
}

export interface AppointmentData {
  id: string;
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
  serviceName: string;
  staffId?: string;
  staffName?: string;
  startTime: string;
  endTime?: string;
  status?: string;
  notes?: string;
}

export interface AppointmentChanges {
  field: string;
  oldValue: unknown;
  newValue: unknown;
}

export interface LeadData {
  id: string;
  name?: string;
  phone?: string;
  email?: string;
  source?: string;
  status?: string;
  notes?: string;
  customFields?: Record<string, unknown>;
}

/**
 * Notifications Service
 *
 * Provides methods for emitting real-time notifications to connected clients.
 * This service acts as a facade over the NotificationsGateway, providing
 * typed methods for common notification scenarios.
 *
 * Usage:
 * Inject this service into any other service or controller that needs to
 * emit real-time notifications.
 *
 * @example
 * // In your service
 * constructor(private readonly notificationsService: NotificationsService) {}
 *
 * async handleIncomingMessage(tenantId: string, message: Message) {
 *   // Process message...
 *
 *   // Notify connected clients
 *   this.notificationsService.notifyMessageReceived(tenantId, {
 *     customerId: message.customerId,
 *     message: message.content,
 *     direction: 'inbound',
 *   });
 * }
 */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(private readonly gateway: NotificationsGateway) {}

  /**
   * Notify about a new conversation
   */
  notifyNewConversation(tenantId: string, data: NewConversationData): void {
    this.logger.log(
      `New conversation notification for tenant ${tenantId}: customer ${data.customerId}`,
    );
    this.gateway.emitToTenant(tenantId, NotificationEvent.CONVERSATION_NEW, data);
  }

  /**
   * Notify about a received message
   */
  notifyMessageReceived(tenantId: string, data: MessageReceivedData): void {
    this.logger.debug(
      `Message notification for tenant ${tenantId}: ${data.direction} from customer ${data.customerId}`,
    );
    this.gateway.emitToTenant(tenantId, NotificationEvent.CONVERSATION_MESSAGE, data);
  }

  /**
   * Notify about an escalation
   */
  notifyEscalation(tenantId: string, data: EscalationData): void {
    this.logger.log(
      `Escalation notification for tenant ${tenantId}: customer ${data.customerId}, reason: ${data.reason}`,
    );
    this.gateway.emitToTenant(tenantId, NotificationEvent.CONVERSATION_ESCALATED, data);
  }

  /**
   * Notify about a human takeover
   */
  notifyTakeover(tenantId: string, data: TakeoverData): void {
    this.logger.log(
      `Takeover notification for tenant ${tenantId}: agent ${data.agentName} took over customer ${data.customerId}`,
    );
    this.gateway.emitToTenant(tenantId, NotificationEvent.CONVERSATION_TAKEOVER, data);
  }

  /**
   * Notify about conversation released back to AI
   */
  notifyReleased(tenantId: string, data: ReleasedData): void {
    this.logger.log(`Released notification for tenant ${tenantId}: customer ${data.customerId}`);
    this.gateway.emitToTenant(tenantId, NotificationEvent.CONVERSATION_RELEASED, data);
  }

  /**
   * Notify about a new appointment
   */
  notifyAppointmentCreated(tenantId: string, appointment: AppointmentData): void {
    this.logger.log(`Appointment created notification for tenant ${tenantId}: ${appointment.id}`);
    this.gateway.emitToTenant(tenantId, NotificationEvent.APPOINTMENT_CREATED, {
      appointment,
    });
  }

  /**
   * Notify about an updated appointment
   */
  notifyAppointmentUpdated(
    tenantId: string,
    appointment: AppointmentData,
    changes: AppointmentChanges[],
  ): void {
    this.logger.log(`Appointment updated notification for tenant ${tenantId}: ${appointment.id}`);
    this.gateway.emitToTenant(tenantId, NotificationEvent.APPOINTMENT_UPDATED, {
      appointment,
      changes,
    });
  }

  /**
   * Notify about a cancelled appointment
   */
  notifyAppointmentCancelled(
    tenantId: string,
    appointment: AppointmentData,
    reason?: string,
  ): void {
    this.logger.log(`Appointment cancelled notification for tenant ${tenantId}: ${appointment.id}`);
    this.gateway.emitToTenant(tenantId, NotificationEvent.APPOINTMENT_CANCELLED, {
      appointment,
      reason,
    });
  }

  /**
   * Notify about a new lead
   */
  notifyNewLead(tenantId: string, lead: LeadData): void {
    this.logger.log(`New lead notification for tenant ${tenantId}: ${lead.id}`);
    this.gateway.emitToTenant(tenantId, NotificationEvent.LEAD_NEW, { lead });
  }

  /**
   * Notify about an updated lead
   */
  notifyLeadUpdated(tenantId: string, lead: LeadData): void {
    this.logger.log(`Lead updated notification for tenant ${tenantId}: ${lead.id}`);
    this.gateway.emitToTenant(tenantId, NotificationEvent.LEAD_UPDATED, { lead });
  }

  /**
   * Emit a custom event to a tenant
   */
  emitToTenant(tenantId: string, event: string, data: unknown): void {
    this.gateway.emitToTenant(tenantId, event, data);
  }

  /**
   * Emit a custom event to a specific user
   */
  emitToUser(userId: string, event: string, data: unknown): void {
    this.gateway.emitToUser(userId, event, data);
  }

  /**
   * Get the count of connected clients
   */
  getConnectedClientsCount(): number {
    return this.gateway.getConnectedClientsCount();
  }

  /**
   * Get the count of clients connected to a specific tenant
   */
  async getTenantClientsCount(tenantId: string): Promise<number> {
    return this.gateway.getTenantClientsCount(tenantId);
  }
}
