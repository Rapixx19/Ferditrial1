// Re-export Prisma types for use across the monorepo
export type {
  Industry,
  Tenant,
  Location,
  User,
  Staff,
  Customer,
  Interaction,
  Call,
  Message,
  Service,
  Appointment,
  KnowledgeDocument,
  CrmIntegration,
  WebhookConfig,
} from '@prisma/client';

// Custom types for the application

export type UserRole = 'platform_admin' | 'business_owner' | 'business_staff';

export type SubscriptionTier = 'starter' | 'professional' | 'enterprise';

export type InteractionType = 'call' | 'whatsapp' | 'sms' | 'email';

export type InteractionDirection = 'inbound' | 'outbound';

export type AppointmentStatus = 'scheduled' | 'confirmed' | 'completed' | 'cancelled' | 'no_show';

export type ConfirmationStatus = 'pending' | 'confirmed' | 'declined';

export type MessageStatus = 'sent' | 'delivered' | 'read' | 'failed';

export type Sentiment = 'positive' | 'neutral' | 'negative' | 'frustrated';

export type DocumentType = 'pdf' | 'faq' | 'policy' | 'procedure';

export type CrmProvider = 'hubspot' | 'salesforce' | 'zoho' | 'pipedrive';

// Webhook event types
export type WebhookEvent =
  | 'call.started'
  | 'call.ended'
  | 'booking.created'
  | 'booking.confirmed'
  | 'booking.cancelled'
  | 'booking.rescheduled'
  | 'reminder.sent'
  | 'escalation.triggered'
  | 'customer.created'
  | 'customer.updated';

// Intent categories
export type IntentCategory =
  | 'booking.new'
  | 'booking.reschedule'
  | 'booking.cancel'
  | 'booking.check_status'
  | 'info.hours'
  | 'info.location'
  | 'info.services'
  | 'info.pricing'
  | 'support.complaint'
  | 'support.feedback'
  | 'support.technical'
  | 'escalation.speak_to_human'
  | 'escalation.emergency';
