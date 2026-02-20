/**
 * Tenant Types for VECTERAI
 * Multi-tenant data structures
 */

/** Core Tenant interface */
export interface Tenant {
  id: string;
  name: string;
  subdomain: string | null;
  industryId: string | null;
  phoneNumber: string | null;
  whatsappNumber: string | null;
  settings: Record<string, unknown>;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Tenant settings */
export interface TenantSettings {
  timezone: string;
  language: string;
  businessHours: BusinessHours;
  voiceSettings: VoiceSettings;
  escalationSettings: EscalationSettings;
}

/** Business operating hours */
export interface BusinessHours {
  [day: string]: {
    open: string;
    close: string;
    closed: boolean;
  };
}

/** Voice AI configuration */
export interface VoiceSettings {
  voiceId: string;
  speed: number;
  pitch: number;
  greeting: string;
}

/** Escalation rules */
export interface EscalationSettings {
  enabled: boolean;
  maxRetries: number;
  escalationPhrases: string[];
  notifyEmail: string | null;
  notifyPhone: string | null;
}

/** Tenant context for request handling */
export interface TenantContext {
  tenantId: string;
  settings: TenantSettings;
}
