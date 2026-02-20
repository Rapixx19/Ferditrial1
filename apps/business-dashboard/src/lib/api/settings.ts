/**
 * Settings API Client
 * Provides methods for managing tenant settings
 */

import { apiClient } from './client';

// =============================================================================
// TYPES
// =============================================================================

export interface GeneralSettings {
  timezone: string;
  language: string;
  dateFormat: string;
  timeFormat: string;
  currency: string;
}

export interface NotificationSettings {
  emailEnabled: boolean;
  smsEnabled: boolean;
  pushEnabled: boolean;
  appointmentReminders: boolean;
  reminderHoursBefore: number;
  orderNotifications: boolean;
  marketingEmails: boolean;
}

export interface AiSettings {
  voiceStyle: string;
  aiPersonality: string;
  confidenceThreshold: number;
  autoEscalation: boolean;
  ragEnabled: boolean;
  allowedTopics: string[];
}

export interface BrandingSettings {
  logoUrl: string | null;
  primaryColor: string;
  secondaryColor: string;
  companyName: string | null;
  supportEmail: string | null;
  supportPhone: string | null;
}

export interface SecuritySettings {
  mfaRequired: boolean;
  sessionTimeoutDays: number;
  ipWhitelistEnabled: boolean;
  ipWhitelist: string[];
  auditLoggingEnabled: boolean;
}

export interface TenantSettingsResponse {
  tenantId: string;
  general: GeneralSettings;
  notifications: NotificationSettings;
  ai: AiSettings;
  branding: BrandingSettings;
  security: SecuritySettings;
  custom: Record<string, unknown>;
  updatedAt: string;
}

export interface UpdateSettingsPayload {
  general?: Partial<GeneralSettings>;
  notifications?: Partial<NotificationSettings>;
  ai?: Partial<AiSettings>;
  branding?: Partial<BrandingSettings>;
  security?: Partial<SecuritySettings>;
  custom?: Record<string, unknown>;
}

export type SettingsCategory =
  | 'general'
  | 'notifications'
  | 'ai'
  | 'branding'
  | 'security'
  | 'custom';

// =============================================================================
// API FUNCTIONS
// =============================================================================

/**
 * Get all settings for a tenant
 */
export async function getSettings(tenantId: string): Promise<TenantSettingsResponse> {
  return apiClient.get<TenantSettingsResponse>(`/api/v1/tenants/${tenantId}/settings`);
}

/**
 * Get settings for a specific category
 */
export async function getSettingsByCategory<T = Record<string, unknown>>(
  tenantId: string,
  category: SettingsCategory,
): Promise<T> {
  return apiClient.get<T>(`/api/v1/tenants/${tenantId}/settings/${category}`);
}

/**
 * Update tenant settings
 */
export async function updateSettings(
  tenantId: string,
  settings: UpdateSettingsPayload,
): Promise<TenantSettingsResponse> {
  return apiClient.patch<TenantSettingsResponse>(`/api/v1/tenants/${tenantId}/settings`, settings);
}

/**
 * Update settings for a specific category
 */
export async function updateSettingsByCategory(
  tenantId: string,
  category: SettingsCategory,
  settings: Record<string, unknown>,
): Promise<TenantSettingsResponse> {
  return apiClient.patch<TenantSettingsResponse>(
    `/api/v1/tenants/${tenantId}/settings/${category}`,
    settings,
  );
}

/**
 * Reset settings to defaults
 */
export async function resetSettings(
  tenantId: string,
  categories?: SettingsCategory[],
): Promise<TenantSettingsResponse> {
  return apiClient.post<TenantSettingsResponse>(`/api/v1/tenants/${tenantId}/settings/reset`, {
    categories,
  });
}

// =============================================================================
// EXPORT
// =============================================================================

export const settingsApi = {
  getSettings,
  getSettingsByCategory,
  updateSettings,
  updateSettingsByCategory,
  resetSettings,
};

export default settingsApi;
