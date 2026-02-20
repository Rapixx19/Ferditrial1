import { Injectable, Logger } from '@nestjs/common';
import type { Server } from 'socket.io';
import { RealtimeEventType } from './dto/realtime-events.dto.js';
import type {
  AppointmentEventPayload,
  MessageEventPayload,
  CallEventPayload,
  CustomerEventPayload,
  SyncCompletedEventPayload,
  HumanTakeoverEventPayload,
  HumanMessageEventPayload,
  OrderEventPayload,
} from './dto/realtime-events.dto.js';

/**
 * Service for emitting real-time events to connected WebSocket clients.
 * This service can be injected into other services (appointments, messages, etc.)
 * to broadcast events when data changes occur.
 */
@Injectable()
export class RealtimeService {
  private readonly logger = new Logger(RealtimeService.name);
  private server: Server | null = null;

  /**
   * Sets the Socket.IO server instance.
   * Called by the RealtimeGateway after initialization.
   * @param server - The Socket.IO server instance
   */
  setServer(server: Server): void {
    this.server = server;
    this.logger.log('WebSocket server instance registered with RealtimeService');
  }

  /**
   * Emits an event to all clients in a tenant-specific room.
   * Use this for events that should be broadcast to all users of a tenant.
   * @param tenantId - The tenant ID to emit to
   * @param event - The event type/name
   * @param data - The event payload data
   */
  emitToTenant(tenantId: string, event: string, data: unknown): void {
    if (!this.server) {
      this.logger.warn('Cannot emit event - WebSocket server not initialized');
      return;
    }

    const room = `tenant:${tenantId}`;
    const payload = this.createEventPayload(event, tenantId, data);

    this.server.to(room).emit(event, payload);
    this.logger.debug(`Emitted ${event} to room ${room}`);
  }

  /**
   * Emits an event to a specific user's room.
   * Use this for user-specific notifications.
   * @param userId - The user ID to emit to
   * @param event - The event type/name
   * @param data - The event payload data
   */
  emitToUser(userId: string, event: string, data: unknown): void {
    if (!this.server) {
      this.logger.warn('Cannot emit event - WebSocket server not initialized');
      return;
    }

    const room = `user:${userId}`;
    const payload = this.createEventPayload(event, null, data);

    this.server.to(room).emit(event, payload);
    this.logger.debug(`Emitted ${event} to room ${room}`);
  }

  /**
   * Emits an event to a custom room.
   * Use this for flexible room-based broadcasting.
   * @param room - The room name to emit to
   * @param event - The event type/name
   * @param data - The event payload data
   */
  emitToRoom(room: string, event: string, data: unknown): void {
    if (!this.server) {
      this.logger.warn('Cannot emit event - WebSocket server not initialized');
      return;
    }

    const payload = this.createEventPayload(event, null, data);

    this.server.to(room).emit(event, payload);
    this.logger.debug(`Emitted ${event} to room ${room}`);
  }

  /**
   * Broadcasts an event to all connected clients.
   * Use sparingly - prefer tenant or user-specific emissions.
   * @param event - The event type/name
   * @param data - The event payload data
   */
  broadcast(event: string, data: unknown): void {
    if (!this.server) {
      this.logger.warn('Cannot broadcast event - WebSocket server not initialized');
      return;
    }

    const payload = this.createEventPayload(event, null, data);

    this.server.emit(event, payload);
    this.logger.debug(`Broadcast ${event} to all clients`);
  }

  // ============================================
  // Convenience methods for specific event types
  // ============================================

  /**
   * Emits an appointment created event to the tenant
   * @param tenantId - The tenant ID
   * @param appointment - The appointment data
   */
  emitAppointmentCreated(tenantId: string, appointment: AppointmentEventPayload): void {
    this.emitToTenant(tenantId, RealtimeEventType.APPOINTMENT_CREATED, appointment);
  }

  /**
   * Emits an appointment updated event to the tenant
   * @param tenantId - The tenant ID
   * @param appointment - The appointment data
   * @param changedFields - Optional list of changed field names
   */
  emitAppointmentUpdated(
    tenantId: string,
    appointment: AppointmentEventPayload,
    changedFields?: string[],
  ): void {
    this.emitToTenant(tenantId, RealtimeEventType.APPOINTMENT_UPDATED, {
      ...appointment,
      changedFields,
    });
  }

  /**
   * Emits an appointment cancelled event to the tenant
   * @param tenantId - The tenant ID
   * @param appointmentId - The appointment ID
   * @param customerId - The customer ID (optional)
   * @param reason - Cancellation reason (optional)
   */
  emitAppointmentCancelled(
    tenantId: string,
    appointmentId: string,
    customerId: string | null,
    reason?: string,
  ): void {
    this.emitToTenant(tenantId, RealtimeEventType.APPOINTMENT_CANCELLED, {
      id: appointmentId,
      tenantId,
      customerId,
      reason,
    });
  }

  /**
   * Emits a message received event to the tenant
   * @param tenantId - The tenant ID
   * @param message - The message data
   */
  emitMessageReceived(tenantId: string, message: MessageEventPayload): void {
    this.emitToTenant(tenantId, RealtimeEventType.MESSAGE_RECEIVED, message);
  }

  /**
   * Emits a call started event to the tenant
   * @param tenantId - The tenant ID
   * @param call - The call data
   */
  emitCallStarted(tenantId: string, call: CallEventPayload): void {
    this.emitToTenant(tenantId, RealtimeEventType.CALL_STARTED, call);
  }

  /**
   * Emits a call ended event to the tenant
   * @param tenantId - The tenant ID
   * @param call - The call data including duration
   * @param endReason - Optional reason for call ending
   */
  emitCallEnded(
    tenantId: string,
    call: CallEventPayload & { durationSeconds: number },
    endReason?: string,
  ): void {
    this.emitToTenant(tenantId, RealtimeEventType.CALL_ENDED, {
      ...call,
      endReason,
    });
  }

  /**
   * Emits a customer updated event to the tenant
   * @param tenantId - The tenant ID
   * @param customer - The customer data
   * @param changedFields - Optional list of changed field names
   */
  emitCustomerUpdated(
    tenantId: string,
    customer: CustomerEventPayload,
    changedFields?: string[],
  ): void {
    this.emitToTenant(tenantId, RealtimeEventType.CUSTOMER_UPDATED, {
      ...customer,
      changedFields,
    });
  }

  /**
   * Emits a sync completed event to the tenant
   * @param tenantId - The tenant ID
   * @param syncData - The sync completion data
   */
  emitSyncCompleted(tenantId: string, syncData: SyncCompletedEventPayload): void {
    this.emitToTenant(tenantId, RealtimeEventType.SYNC_COMPLETED, syncData);
  }

  // ============================================
  // Human takeover events
  // ============================================

  /**
   * Emits a human takeover initiated event to the tenant.
   * Notifies the dashboard that a human agent has taken over a conversation.
   * @param tenantId - The tenant ID
   * @param payload - The takeover event data
   */
  emitHumanTakeoverInitiated(tenantId: string, payload: HumanTakeoverEventPayload): void {
    this.emitToTenant(tenantId, RealtimeEventType.HUMAN_TAKEOVER_INITIATED, payload);
    this.logger.log(
      `Human takeover initiated for customer ${payload.customerId} by agent ${payload.agentId}`,
    );
  }

  /**
   * Emits a human takeover released event to the tenant.
   * Notifies the dashboard that a conversation has been released back to AI.
   * @param tenantId - The tenant ID
   * @param customerId - The customer ID whose conversation was released
   */
  emitHumanTakeoverReleased(tenantId: string, customerId: string): void {
    this.emitToTenant(tenantId, RealtimeEventType.HUMAN_TAKEOVER_RELEASED, { customerId });
    this.logger.log(`Human takeover released for customer ${customerId}`);
  }

  /**
   * Emits a human message received event to the tenant.
   * Used to notify the dashboard of messages during human takeover mode.
   * @param tenantId - The tenant ID
   * @param payload - The message event data
   */
  emitHumanMessageReceived(tenantId: string, payload: HumanMessageEventPayload): void {
    this.emitToTenant(tenantId, RealtimeEventType.HUMAN_MESSAGE_RECEIVED, payload);
  }

  // ============================================
  // Order events (for delivery-based businesses)
  // ============================================

  /**
   * Emits an order created event to the tenant.
   * Notifies the dashboard that a new order has been placed.
   * @param tenantId - The tenant ID
   * @param order - The order data
   */
  emitOrderCreated(tenantId: string, order: OrderEventPayload): void {
    this.emitToTenant(tenantId, RealtimeEventType.ORDER_CREATED, {
      order,
      timestamp: new Date().toISOString(),
    });
    this.logger.log(`Order created: ${order.orderNumber}`);
  }

  /**
   * Emits an order updated event to the tenant.
   * Notifies the dashboard that an order has been modified.
   * @param tenantId - The tenant ID
   * @param order - The order data
   * @param changedFields - Optional list of changed field names
   */
  emitOrderUpdated(
    tenantId: string,
    order: OrderEventPayload,
    changedFields?: string[],
  ): void {
    this.emitToTenant(tenantId, RealtimeEventType.ORDER_UPDATED, {
      order,
      changedFields,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Emits an order status changed event to the tenant.
   * Notifies the dashboard that an order's status has changed (for Kanban updates).
   * @param tenantId - The tenant ID
   * @param order - The order data
   * @param previousStatus - The previous status value
   * @param changedBy - Optional ID of who changed the status
   */
  emitOrderStatusChanged(
    tenantId: string,
    order: OrderEventPayload,
    previousStatus: string,
    changedBy?: string,
  ): void {
    this.emitToTenant(tenantId, RealtimeEventType.ORDER_STATUS_CHANGED, {
      order,
      previousStatus,
      changedBy,
      timestamp: new Date().toISOString(),
    });
    this.logger.log(`Order ${order.orderNumber} status changed: ${previousStatus} -> ${order.status}`);
  }

  /**
   * Emits an order cancelled event to the tenant.
   * Notifies the dashboard that an order has been cancelled.
   * @param tenantId - The tenant ID
   * @param orderId - The order ID
   * @param orderNumber - The order number
   * @param reason - Optional cancellation reason
   */
  emitOrderCancelled(
    tenantId: string,
    orderId: string,
    orderNumber: string,
    reason?: string,
  ): void {
    this.emitToTenant(tenantId, RealtimeEventType.ORDER_CANCELLED, {
      orderId,
      orderNumber,
      reason,
      timestamp: new Date().toISOString(),
    });
    this.logger.log(`Order cancelled: ${orderNumber}${reason ? ` - ${reason}` : ''}`);
  }

  /**
   * Gets the count of connected clients in a specific room
   * @param room - The room name
   * @returns The number of clients in the room
   */
  async getRoomSize(room: string): Promise<number> {
    if (!this.server) {
      return 0;
    }

    const sockets = await this.server.in(room).fetchSockets();
    return sockets.length;
  }

  /**
   * Gets the total count of connected clients
   * @returns The total number of connected clients
   */
  async getTotalConnections(): Promise<number> {
    if (!this.server) {
      return 0;
    }

    const sockets = await this.server.fetchSockets();
    return sockets.length;
  }

  /**
   * Creates a standardized event payload with timestamp
   * @param event - The event type/name
   * @param tenantId - The tenant ID (optional)
   * @param data - The event data
   * @returns Formatted event payload
   */
  private createEventPayload(
    event: string,
    tenantId: string | null,
    data: unknown,
  ): { event: string; timestamp: string; tenantId?: string; data: unknown } {
    return {
      event,
      timestamp: new Date().toISOString(),
      ...(tenantId && { tenantId }),
      data,
    };
  }
}
