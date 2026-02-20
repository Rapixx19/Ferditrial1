/**
 * Customer Context Types for VECTERAI
 * Unified context service data structures
 */

/** Communication channels supported by the platform */
export type Channel = 'call' | 'whatsapp' | 'sms' | 'email';

/** Sentiment analysis results */
export type Sentiment = 'positive' | 'neutral' | 'negative' | 'frustrated';

/** Customer interaction intent categories */
export type Intent =
  | 'booking_new'
  | 'booking_reschedule'
  | 'booking_cancel'
  | 'inquiry_hours'
  | 'inquiry_services'
  | 'inquiry_pricing'
  | 'complaint'
  | 'general_question'
  | 'escalation_request'
  | 'unknown';

/** Current conversation state */
export interface ConversationState {
  activeConversation: boolean;
  channel: Channel | null;
  intent: Intent | null;
  sentiment: Sentiment | null;
  entities: Record<string, unknown>;
  awaitingInput: string | null;
}

/** Aggregated interaction statistics */
export interface InteractionSummary {
  totalCalls: number;
  totalMessages: number;
  totalBookings: number;
  lastContactAt: Date | null;
  preferredChannel: Channel | null;
}

/** Historical conversation entry */
export interface ConversationHistoryEntry {
  timestamp: Date;
  channel: Channel;
  summary: string;
  intent: Intent;
  outcome: string;
  interactionId: string;
}

/** Customer reminder preferences */
export interface ReminderPreferences {
  enabled: boolean;
  channels: Channel[];
  advanceHours: number;
}

/** Customer context flags */
export interface ContextFlags {
  vip: boolean;
  blacklisted: boolean;
  needsFollowUp: boolean;
  followUpReason: string | null;
  followUpDeadline: Date | null;
}

/** Full customer context object */
export interface CustomerContext {
  id: string;
  tenantId: string;
  customerId: string;
  currentState: ConversationState;
  interactionSummary: InteractionSummary;
  conversationHistory: ConversationHistoryEntry[];
  reminderPreferences: ReminderPreferences;
  flags: ContextFlags;
  cacheVersion: number;
  lastSyncedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

/** DTO for creating/updating customer context */
export interface UpdateContextDto {
  currentState?: Partial<ConversationState>;
  interactionSummary?: Partial<InteractionSummary>;
  reminderPreferences?: Partial<ReminderPreferences>;
  flags?: Partial<ContextFlags>;
}

/** DTO for adding conversation history entry */
export interface AddConversationHistoryDto {
  channel: Channel;
  summary: string;
  intent: Intent;
  outcome: string;
  interactionId: string;
}

/** Context event types for analytics */
export type ContextEventType =
  | 'context_created'
  | 'context_updated'
  | 'conversation_started'
  | 'conversation_ended'
  | 'intent_detected'
  | 'sentiment_changed'
  | 'escalation_triggered'
  | 'followup_scheduled';

/** Context event payload for analytics/webhooks */
export interface ContextEvent {
  type: ContextEventType;
  tenantId: string;
  customerId: string;
  timestamp: Date;
  data: Record<string, unknown>;
}

/** Cache key format */
export const CONTEXT_CACHE_KEY_PREFIX = 'ctx';
export const CONTEXT_CACHE_TTL_SECONDS = 86400; // 24 hours

/** Generate cache key for customer context */
export function getContextCacheKey(tenantId: string, customerId: string): string {
  return `${CONTEXT_CACHE_KEY_PREFIX}:${tenantId}:${customerId}`;
}
