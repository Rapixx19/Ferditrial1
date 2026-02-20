/**
 * Typed interfaces for metadata, preferences, and settings
 * Replaces generic Record<string, unknown> with specific types
 */

// ============================================================================
// CUSTOMER PREFERENCES
// ============================================================================

/**
 * Customer communication preferences
 */
export interface CustomerPreferences {
  /** Preferred channel for appointment reminders */
  reminderChannel?: 'sms' | 'whatsapp' | 'email';

  /** Whether to send appointment reminders */
  appointmentReminders?: boolean;

  /** Marketing opt-in status */
  marketingOptIn?: boolean;

  /** Preferred language code (ISO 639-1) */
  preferredLanguage?: string;

  /** Preferred contact time */
  preferredContactTime?: 'morning' | 'afternoon' | 'evening' | 'any';

  /** Do not contact flag */
  doNotContact?: boolean;
}

// ============================================================================
// APPOINTMENT METADATA
// ============================================================================

/**
 * Appointment booking metadata
 */
export interface AppointmentMetadata {
  /** Source of the booking */
  source?: 'web' | 'phone' | 'walk-in' | 'api' | 'ai-assistant';

  /** External system ID reference */
  externalId?: string;

  /** CRM integration reference */
  crmId?: string;

  /** Custom fields for business-specific data */
  customFields?: Record<string, string>;

  /** Booking confirmation sent */
  confirmationSent?: boolean;

  /** Reminder sent status */
  reminderSent?: boolean;

  /** Special requests or notes */
  specialRequests?: string;
}

// ============================================================================
// TENANT SETTINGS
// ============================================================================

/**
 * Business hours for a single day
 */
export interface DayBusinessHours {
  /** Whether business is open on this day */
  isOpen: boolean;

  /** Opening time in HH:mm format */
  open?: string;

  /** Closing time in HH:mm format */
  close?: string;

  /** Break periods during the day */
  breaks?: Array<{
    start: string;
    end: string;
  }>;
}

/**
 * Weekly business hours configuration
 */
export interface BusinessHoursConfig {
  monday: DayBusinessHours;
  tuesday: DayBusinessHours;
  wednesday: DayBusinessHours;
  thursday: DayBusinessHours;
  friday: DayBusinessHours;
  saturday: DayBusinessHours;
  sunday: DayBusinessHours;

  /** IANA timezone identifier */
  timezone?: string;

  /** Holiday dates when business is closed (ISO date strings) */
  holidays?: string[];
}

/**
 * Tenant-level settings and configuration
 */
export interface TenantSettings {
  /** IANA timezone identifier */
  timezone: string;

  /** Business hours configuration */
  businessHours?: BusinessHoursConfig;

  /** Default language for communications */
  defaultLanguage?: string;

  /** Enabled feature flags */
  features?: TenantFeatureFlags;

  /** Notification settings */
  notifications?: TenantNotificationSettings;

  /** Booking settings */
  booking?: TenantBookingSettings;

  /** AI assistant settings */
  aiAssistant?: TenantAISettings;
}

/**
 * Tenant feature flags
 */
export interface TenantFeatureFlags {
  /** WhatsApp integration enabled */
  whatsappEnabled?: boolean;

  /** SMS integration enabled */
  smsEnabled?: boolean;

  /** AI voice assistant enabled */
  aiVoiceEnabled?: boolean;

  /** Online booking enabled */
  onlineBookingEnabled?: boolean;

  /** CRM sync enabled */
  crmSyncEnabled?: boolean;

  /** Lead management enabled */
  leadManagementEnabled?: boolean;

  /** Multi-location enabled */
  multiLocationEnabled?: boolean;
}

/**
 * Tenant notification settings
 */
export interface TenantNotificationSettings {
  /** Send appointment confirmation */
  sendConfirmation?: boolean;

  /** Send appointment reminders */
  sendReminders?: boolean;

  /** Reminder timing (hours before appointment) */
  reminderHoursBefore?: number;

  /** Send follow-up after appointment */
  sendFollowUp?: boolean;

  /** Follow-up delay (hours after appointment) */
  followUpHoursAfter?: number;
}

/**
 * Tenant booking settings
 */
export interface TenantBookingSettings {
  /** Minimum notice for bookings (hours) */
  minNoticeHours?: number;

  /** Maximum advance booking (days) */
  maxAdvanceDays?: number;

  /** Default appointment buffer (minutes) */
  bufferMinutes?: number;

  /** Allow same-day bookings */
  allowSameDayBooking?: boolean;

  /** Require deposit for bookings */
  requireDeposit?: boolean;

  /** Deposit amount (if required) */
  depositAmount?: number;

  /** Cancellation policy hours */
  cancellationPolicyHours?: number;
}

/**
 * Tenant AI assistant settings
 */
export interface TenantAISettings {
  /** AI assistant name */
  assistantName?: string;

  /** Voice ID for text-to-speech */
  voiceId?: string;

  /** Language for AI interactions */
  language?: string;

  /** Custom greeting message */
  greeting?: string;

  /** Personality traits */
  personality?: 'professional' | 'friendly' | 'casual';

  /** Enable call transfer to human */
  allowTransfer?: boolean;
}

// ============================================================================
// SERVICE METADATA
// ============================================================================

/**
 * Service-specific metadata
 */
export interface ServiceMetadata {
  /** Service category */
  category?: string;

  /** Required equipment or room */
  requiredResources?: string[];

  /** Preparation time (minutes) */
  prepTime?: number;

  /** Cleanup time (minutes) */
  cleanupTime?: number;

  /** Maximum concurrent bookings */
  maxConcurrent?: number;

  /** Requires specific staff */
  requiresSpecialist?: boolean;

  /** External system reference */
  externalId?: string;
}

// ============================================================================
// STAFF AVAILABILITY
// ============================================================================

/**
 * Staff availability rules
 */
export interface StaffAvailabilityRules {
  /** Weekly schedule */
  weeklySchedule?: {
    monday?: { start: string; end: string }[];
    tuesday?: { start: string; end: string }[];
    wednesday?: { start: string; end: string }[];
    thursday?: { start: string; end: string }[];
    friday?: { start: string; end: string }[];
    saturday?: { start: string; end: string }[];
    sunday?: { start: string; end: string }[];
  };

  /** Time off dates (ISO date strings) */
  timeOff?: string[];

  /** Services this staff member can perform */
  serviceIds?: string[];

  /** Maximum daily appointments */
  maxDailyAppointments?: number;
}

// ============================================================================
// CALL ANALYSIS
// ============================================================================

/**
 * Call analysis results from AI processing
 */
export interface CallAnalysis {
  /** Overall sentiment of the call */
  sentiment?: 'positive' | 'neutral' | 'negative';

  /** Sentiment confidence score (0-1) */
  sentimentConfidence?: number;

  /** Detected intent */
  intent?: string;

  /** Key topics discussed */
  topics?: string[];

  /** Action items identified */
  actionItems?: string[];

  /** Customer satisfaction score (1-5) */
  satisfactionScore?: number;

  /** Call success indicator */
  successful?: boolean;

  /** Reason for call outcome */
  outcomeReason?: string;
}

// ============================================================================
// MESSAGE METADATA
// ============================================================================

/**
 * Message-specific metadata
 */
export interface MessageMetadata {
  /** Message template ID if templated */
  templateId?: string;

  /** Campaign ID if part of campaign */
  campaignId?: string;

  /** Delivery status from provider */
  deliveryStatus?: 'sent' | 'delivered' | 'read' | 'failed';

  /** Provider message ID */
  providerMessageId?: string;

  /** Media attachments */
  attachments?: Array<{
    type: 'image' | 'document' | 'audio' | 'video';
    url: string;
    filename?: string;
  }>;
}

// ============================================================================
// CRM INTEGRATION FIELD MAPPINGS
// ============================================================================

/**
 * CRM field mapping configuration
 */
export interface CrmFieldMappings {
  /** Customer field mappings */
  customer?: {
    /** Map local field to CRM field */
    [localField: string]: string;
  };

  /** Appointment field mappings */
  appointment?: {
    [localField: string]: string;
  };

  /** Lead field mappings */
  lead?: {
    [localField: string]: string;
  };

  /** Custom object mappings */
  customObjects?: Array<{
    localEntity: string;
    crmObject: string;
    fields: Record<string, string>;
  }>;
}
