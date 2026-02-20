/**
 * Communications Service Interfaces
 *
 * These interfaces define the contract for messaging operations.
 * They can be implemented by:
 * - Direct service (MessagingService, WhatsAppService) for monolithic deployment
 * - Proxy service for microservice deployment
 */

import {
  SendSmsInput,
  SmsResult,
  BulkSmsInput,
  BulkSmsResult,
  SendWhatsAppInput,
  WhatsAppResult,
  WhatsAppInboundMessage,
  SendTemplateInput,
  SendTemplateResult,
  MessageStatusResult,
  TemplateCategory,
  AppointmentConfirmationVariables,
  AppointmentReminderVariables,
  AppointmentCancellationVariables,
} from './types.js';

// =============================================================================
// MESSAGING SERVICE INTERFACE
// =============================================================================

/**
 * Interface for SMS and WhatsApp messaging operations.
 * All methods operate in the context of a tenant.
 */
export interface IMessagingService {
  // ============================================================================
  // SMS OPERATIONS
  // ============================================================================

  /**
   * Send a single SMS message.
   */
  sendSms(tenantId: string, input: SendSmsInput): Promise<SmsResult>;

  /**
   * Send bulk SMS messages to multiple recipients.
   */
  sendBulkSms(tenantId: string, input: BulkSmsInput): Promise<BulkSmsResult>;

  // ============================================================================
  // WHATSAPP OPERATIONS
  // ============================================================================

  /**
   * Send a WhatsApp message.
   */
  sendWhatsApp(tenantId: string, input: SendWhatsAppInput): Promise<WhatsAppResult>;

  /**
   * Send a WhatsApp message using a template.
   */
  sendWhatsAppWithTemplate(
    tenantId: string,
    input: SendTemplateInput,
  ): Promise<SendTemplateResult>;

  /**
   * Send a WhatsApp message by template category.
   * Finds the appropriate template for the category automatically.
   */
  sendWhatsAppByCategory(
    tenantId: string,
    to: string,
    category: TemplateCategory,
    variables: Record<string, string>,
    from?: string,
    mediaUrl?: string,
  ): Promise<SendTemplateResult>;

  // ============================================================================
  // APPOINTMENT MESSAGING SHORTCUTS
  // ============================================================================

  /**
   * Send appointment confirmation message.
   */
  sendAppointmentConfirmation(
    tenantId: string,
    to: string,
    variables: AppointmentConfirmationVariables,
  ): Promise<SendTemplateResult>;

  /**
   * Send appointment reminder message.
   */
  sendAppointmentReminder(
    tenantId: string,
    to: string,
    variables: AppointmentReminderVariables,
  ): Promise<SendTemplateResult>;

  /**
   * Send appointment cancellation message.
   */
  sendAppointmentCancellation(
    tenantId: string,
    to: string,
    variables: AppointmentCancellationVariables,
  ): Promise<SendTemplateResult>;

  // ============================================================================
  // MESSAGE STATUS
  // ============================================================================

  /**
   * Get the status of a sent message.
   */
  getMessageStatus(
    tenantId: string,
    messageSid: string,
  ): Promise<MessageStatusResult | null>;
}

// =============================================================================
// WHATSAPP CONVERSATION SERVICE INTERFACE
// =============================================================================

/**
 * Interface for WhatsApp conversation handling.
 * Handles inbound messages and conversation state management.
 */
export interface IWhatsAppService {
  /**
   * Handle an incoming WhatsApp message.
   * Processes the message, analyzes intent, and generates a response.
   *
   * @returns The response message to send back to the customer
   */
  handleInboundMessage(message: WhatsAppInboundMessage): Promise<string>;
}

// =============================================================================
// DEPENDENCY INJECTION SYMBOLS
// =============================================================================

/**
 * Symbol for Messaging service dependency injection.
 */
export const MESSAGING_SERVICE = Symbol('IMessagingService');

/**
 * Symbol for WhatsApp service dependency injection.
 */
export const WHATSAPP_SERVICE = Symbol('IWhatsAppService');
