import { Injectable } from '@nestjs/common';
import {
  VapiAppointmentToolsService,
  VapiBusinessToolsService,
  VapiKnowledgeToolsService,
  VapiOrderToolsService,
} from './tools/index.js';
import type { TakeOrderInput } from './tools/index.js';

// Re-export types for backward compatibility
export type { ToolResult, TakeOrderInput } from './tools/index.js';

export type {
  AvailabilityResult,
  BookingResult,
} from './tools/vapi-appointment-tools.service.js';

export type {
  CustomerInfoResult,
} from './tools/vapi-business-tools.service.js';

export type {
  KnowledgeQueryResult,
} from './tools/vapi-knowledge-tools.service.js';

export type {
  TakeOrderResult,
  GetMenuItemsResult,
  CheckItemAvailabilityResult,
} from './tools/vapi-order-tools.service.js';

/**
 * Facade service for backward compatibility.
 * Delegates all operations to the specialized tool services.
 */
@Injectable()
export class VapiToolsService {
  constructor(
    private readonly appointmentTools: VapiAppointmentToolsService,
    private readonly businessTools: VapiBusinessToolsService,
    private readonly knowledgeTools: VapiKnowledgeToolsService,
    private readonly orderTools: VapiOrderToolsService,
  ) {}

  // ============================================================================
  // APPOINTMENT TOOLS (delegated to VapiAppointmentToolsService)
  // ============================================================================

  async checkAvailability(
    vapiCallId: string,
    dateInput: string,
    serviceFilter?: string,
  ) {
    return this.appointmentTools.checkAvailability(vapiCallId, dateInput, serviceFilter);
  }

  async bookAppointment(
    vapiCallId: string,
    data: {
      date: string;
      time: string;
      service: string;
      customerName?: string;
      notes?: string;
    },
  ) {
    return this.appointmentTools.bookAppointment(vapiCallId, data);
  }

  async cancelAppointment(
    vapiCallId: string,
    appointmentIdOrRef?: string,
    reason?: string,
  ) {
    return this.appointmentTools.cancelAppointment(vapiCallId, appointmentIdOrRef, reason);
  }

  async rescheduleAppointment(
    vapiCallId: string,
    appointmentIdOrRef?: string,
    newDate?: string,
    newTime?: string,
  ) {
    return this.appointmentTools.rescheduleAppointment(vapiCallId, appointmentIdOrRef, newDate, newTime);
  }

  // ============================================================================
  // BUSINESS TOOLS (delegated to VapiBusinessToolsService)
  // ============================================================================

  async getBusinessHours(vapiCallId: string) {
    return this.businessTools.getBusinessHours(vapiCallId);
  }

  async initiateTransfer(
    vapiCallId: string,
    reason?: string,
    urgency: 'low' | 'medium' | 'high' = 'medium',
  ) {
    return this.businessTools.initiateTransfer(vapiCallId, reason, urgency);
  }

  async getCustomerInfo(vapiCallId: string, phoneNumber: string) {
    return this.businessTools.getCustomerInfo(vapiCallId, phoneNumber);
  }

  async getServices(vapiCallId: string) {
    return this.businessTools.getServices(vapiCallId);
  }

  // ============================================================================
  // KNOWLEDGE TOOLS (delegated to VapiKnowledgeToolsService)
  // ============================================================================

  async queryKnowledge(vapiCallId: string, query: string) {
    return this.knowledgeTools.queryKnowledge(vapiCallId, query);
  }

  // ============================================================================
  // ORDER TOOLS (delegated to VapiOrderToolsService)
  // ============================================================================

  async takeOrder(vapiCallId: string, data: TakeOrderInput) {
    return this.orderTools.takeOrder(vapiCallId, data);
  }

  async getMenuItems(vapiCallId: string, category?: string) {
    return this.orderTools.getMenuItems(vapiCallId, category);
  }

  async checkItemAvailability(vapiCallId: string, itemName: string) {
    return this.orderTools.checkItemAvailability(vapiCallId, itemName);
  }
}
