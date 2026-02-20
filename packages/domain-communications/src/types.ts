/**
 * Domain types for communications operations.
 * These types define the contract for messaging services (SMS, WhatsApp).
 */

// =============================================================================
// MESSAGE TYPES
// =============================================================================

export type MessageChannel = 'sms' | 'whatsapp' | 'email';
export type MessageDirection = 'inbound' | 'outbound';
export type MessageStatus = 'queued' | 'sending' | 'sent' | 'delivered' | 'failed' | 'received';

export interface Message {
  id: string;
  tenantId: string;
  customerId?: string;
  channel: MessageChannel;
  direction: MessageDirection;
  content: string;
  status: MessageStatus;
  externalMessageId?: string;
  templateId?: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

// =============================================================================
// SMS TYPES
// =============================================================================

export interface SendSmsInput {
  to: string;
  body: string;
  from?: string;
}

export interface SmsResult {
  success: boolean;
  messageSid: string | null;
  to: string;
  from: string | null;
  status: string;
  error?: string;
  errorCode?: string;
}

export interface BulkSmsInput {
  recipients: string[];
  body: string;
  from?: string;
}

export interface BulkSmsResult {
  total: number;
  successful: number;
  failed: number;
  results: SmsResult[];
}

// =============================================================================
// WHATSAPP TYPES
// =============================================================================

export interface SendWhatsAppInput {
  to: string;
  body: string;
  from?: string;
  mediaUrl?: string;
}

export interface WhatsAppResult {
  success: boolean;
  messageSid: string | null;
  to: string;
  from: string | null;
  status: string;
  error?: string;
  errorCode?: string;
}

export interface WhatsAppInboundMessage {
  From: string;
  To: string;
  Body: string;
  MessageSid: string;
  NumMedia?: string;
  ProfileName?: string;
  FromCity?: string;
  FromState?: string;
  FromCountry?: string;
}

// =============================================================================
// TEMPLATE TYPES
// =============================================================================

export type TemplateCategory =
  | 'appointment_confirmation'
  | 'appointment_reminder'
  | 'appointment_cancellation'
  | 'follow_up'
  | 'promotional'
  | 'general';

export interface MessageTemplate {
  id: string;
  tenantId: string;
  name: string;
  category: TemplateCategory;
  channel: MessageChannel;
  content: string;
  variables: string[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface SendTemplateInput {
  templateId: string;
  to: string;
  from?: string;
  variables?: Record<string, string>;
  mediaUrl?: string;
}

export interface SendTemplateResult {
  success: boolean;
  messageSid: string | null;
  to: string;
  from: string | null;
  status: string;
  templateId: string;
  templateName: string;
  renderedContent: string;
  error?: string;
  errorCode?: string;
}

// =============================================================================
// CONVERSATION TYPES
// =============================================================================

export type ConversationStage =
  | 'greeting'
  | 'collecting_info'
  | 'confirming'
  | 'completed'
  | 'escalated';

export interface ConversationState {
  customerId: string;
  stage: ConversationStage;
  intent?: string;
  collectedData: {
    date?: string;
    time?: string;
    service?: string;
    serviceId?: string;
    notes?: string;
  };
  pendingQuestion?: string;
  lastMessageAt: Date;
  messageCount: number;
}

// =============================================================================
// APPOINTMENT MESSAGE VARIABLES
// =============================================================================

export interface AppointmentConfirmationVariables {
  customer_name: string;
  business_name: string;
  appointment_date: string;
  appointment_time: string;
  service_name: string;
  appointment_id: string;
}

export interface AppointmentReminderVariables {
  customer_name: string;
  business_name: string;
  appointment_date: string;
  appointment_time: string;
  service_name: string;
}

export interface AppointmentCancellationVariables {
  customer_name: string;
  business_name: string;
  appointment_date: string;
  appointment_time: string;
  service_name: string;
}

// =============================================================================
// TWILIO SETTINGS
// =============================================================================

export interface TwilioSettings {
  twilioAccountSid?: string;
  twilioAuthToken?: string;
  twilioPhoneNumber?: string;
  twilioWhatsAppNumber?: string;
}

// =============================================================================
// MESSAGE STATUS
// =============================================================================

export interface MessageStatusResult {
  status: string;
  errorCode?: number;
  errorMessage?: string;
}
