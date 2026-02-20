// =============================================================================
// CALLS & MESSAGES
// =============================================================================

import type { Customer } from './customer.types.js';
import type { Sentiment } from './customer-context.types.js';

export type MessageChannel = 'whatsapp' | 'sms' | 'email';
export type MessageDirection = 'inbound' | 'outbound';
export type MessageStatus = 'sent' | 'delivered' | 'read' | 'failed';
export type { Sentiment };

export interface Call {
  id: string;
  tenantId: string;
  customerId: string | null;
  interactionId: string | null;
  twilioCallSid: string | null;
  vapiCallId: string | null;
  phoneNumber: string | null;
  direction: MessageDirection | null;
  durationSeconds: number | null;
  recordingUrl: string | null;
  transcript: string | null;
  intent: string | null;
  sentiment: Sentiment | null;
  confidenceScore: number | null;
  outcome: string | null;
  voiceProvider: 'vapi' | 'twilio' | null;
  vapiCost: number | null;
  vapiSummary: string | null;
  vapiEndReason: string | null;
  createdAt: string;
  customer?: Customer;
}

export interface Message {
  id: string;
  tenantId: string;
  customerId: string | null;
  interactionId: string | null;
  channel: MessageChannel | null;
  direction: MessageDirection | null;
  content: string | null;
  status: MessageStatus | null;
  externalMessageId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  customer?: Customer;
}

export interface Interaction {
  id: string;
  tenantId: string;
  customerId: string | null;
  type: 'call' | 'whatsapp' | 'sms' | 'email';
  direction: MessageDirection | null;
  status: 'active' | 'completed' | 'escalated' | 'abandoned' | null;
  intent: string | null;
  sentiment: Sentiment | null;
  escalated: boolean;
  escalatedTo: string | null;
  summary: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  completedAt: string | null;
  customer?: Customer;
  calls?: Call[];
  messages?: Message[];
}

export interface CallFilters {
  page?: number;
  limit?: number;
  customerId?: string;
  direction?: MessageDirection;
  startDate?: string;
  endDate?: string;
  [key: string]: string | number | boolean | string[] | undefined;
}

export interface MessageFilters {
  page?: number;
  limit?: number;
  customerId?: string;
  channel?: MessageChannel;
  direction?: MessageDirection;
  startDate?: string;
  endDate?: string;
  [key: string]: string | number | boolean | string[] | undefined;
}
