'use client';

import { useState, useCallback, useEffect } from 'react';
import { useTenantId } from './use-auth';
import { toast } from './use-toast';
import { settingsApi, type TenantSettingsResponse } from '../api/settings';

// Demo mode check
const isDemoMode = process.env.NEXT_PUBLIC_DEMO_MODE === 'true';

// =============================================================================
// TYPES
// =============================================================================

export interface GeneralSettings {
  businessName: string;
  phone: string;
  email: string;
  website: string;
  address: string;
  logoUrl?: string;
}

export interface PreferencesSettings {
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
  appointments: boolean;
  leads: boolean;
  messages: boolean;
  system: boolean;
  dailySummary: boolean;
  weeklyReport: boolean;
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
}

export interface AiSettings {
  voicePersona: string;
  language: string;
  greetingMessage: string;
  afterHoursMessage: string;
  escalationEnabled: boolean;
  escalationKeywords: string;
  maxCallDuration: number;
  autoBooking: boolean;
}

export interface TenantSettings {
  general: GeneralSettings;
  preferences: PreferencesSettings;
  notifications: NotificationSettings;
  ai: AiSettings;
}

// =============================================================================
// MOCK DATA
// =============================================================================

const mockGeneralSettings: GeneralSettings = {
  businessName: 'Demo Business',
  phone: '+1 (555) 123-4567',
  email: 'contact@demobusiness.com',
  website: 'https://www.demobusiness.com',
  address: '123 Business Street, Suite 100\nSan Francisco, CA 94102',
};

const mockPreferencesSettings: PreferencesSettings = {
  timezone: 'America/Los_Angeles',
  language: 'en',
  dateFormat: 'MM/DD/YYYY',
  timeFormat: '12h',
  currency: 'USD',
};

const mockNotificationSettings: NotificationSettings = {
  emailEnabled: true,
  smsEnabled: true,
  pushEnabled: false,
  appointments: true,
  leads: true,
  messages: true,
  system: true,
  dailySummary: true,
  weeklyReport: false,
  quietHoursEnabled: true,
  quietHoursStart: '22:00',
  quietHoursEnd: '08:00',
};

const mockAiSettings: AiSettings = {
  voicePersona: 'nova',
  language: 'en-US',
  greetingMessage:
    'Hello! Thank you for calling Demo Business. How can I assist you today?',
  afterHoursMessage:
    'Thank you for calling Demo Business. Our office is currently closed. Please leave a message and we will get back to you during business hours.',
  escalationEnabled: true,
  escalationKeywords: 'manager, supervisor, complaint, urgent, emergency',
  maxCallDuration: 10,
  autoBooking: true,
};

// =============================================================================
// API FUNCTIONS
// =============================================================================

/**
 * Map API response to local settings format
 */
function mapApiToLocalSettings(apiSettings: TenantSettingsResponse): TenantSettings {
  return {
    general: {
      businessName: apiSettings.branding.companyName || '',
      phone: apiSettings.branding.supportPhone || '',
      email: apiSettings.branding.supportEmail || '',
      website: '',
      address: '',
      logoUrl: apiSettings.branding.logoUrl || undefined,
    },
    preferences: {
      timezone: apiSettings.general.timezone,
      language: apiSettings.general.language,
      dateFormat: apiSettings.general.dateFormat,
      timeFormat: apiSettings.general.timeFormat,
      currency: apiSettings.general.currency,
    },
    notifications: {
      emailEnabled: apiSettings.notifications.emailEnabled,
      smsEnabled: apiSettings.notifications.smsEnabled,
      pushEnabled: apiSettings.notifications.pushEnabled,
      appointments: apiSettings.notifications.appointmentReminders,
      leads: true,
      messages: true,
      system: true,
      dailySummary: false,
      weeklyReport: false,
      quietHoursEnabled: false,
      quietHoursStart: '22:00',
      quietHoursEnd: '08:00',
    },
    ai: {
      voicePersona: apiSettings.ai.voiceStyle,
      language: apiSettings.general.language,
      greetingMessage: '',
      afterHoursMessage: '',
      escalationEnabled: apiSettings.ai.autoEscalation,
      escalationKeywords: '',
      maxCallDuration: 10,
      autoBooking: true,
    },
  };
}

async function fetchTenantSettings(tenantId: string): Promise<TenantSettings> {
  const apiSettings = await settingsApi.getSettings(tenantId);
  return mapApiToLocalSettings(apiSettings);
}

async function updateGeneralSettings(
  tenantId: string,
  settings: GeneralSettings
): Promise<GeneralSettings> {
  await settingsApi.updateSettings(tenantId, {
    branding: {
      companyName: settings.businessName,
      supportPhone: settings.phone,
      supportEmail: settings.email,
      logoUrl: settings.logoUrl || null,
    },
  });
  return settings;
}

async function updatePreferencesSettings(
  tenantId: string,
  settings: PreferencesSettings
): Promise<PreferencesSettings> {
  await settingsApi.updateSettings(tenantId, {
    general: {
      timezone: settings.timezone,
      language: settings.language,
      dateFormat: settings.dateFormat,
      timeFormat: settings.timeFormat,
      currency: settings.currency,
    },
  });
  return settings;
}

async function updateNotificationSettings(
  tenantId: string,
  settings: NotificationSettings
): Promise<NotificationSettings> {
  await settingsApi.updateSettings(tenantId, {
    notifications: {
      emailEnabled: settings.emailEnabled,
      smsEnabled: settings.smsEnabled,
      pushEnabled: settings.pushEnabled,
      appointmentReminders: settings.appointments,
    },
  });
  return settings;
}

async function updateAiSettings(
  tenantId: string,
  settings: AiSettings
): Promise<AiSettings> {
  await settingsApi.updateSettings(tenantId, {
    ai: {
      voiceStyle: settings.voicePersona,
      autoEscalation: settings.escalationEnabled,
    },
  });
  return settings;
}

// =============================================================================
// HOOK
// =============================================================================

export function useSettings() {
  const tenantId = useTenantId();

  // State
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  // Settings state
  const [generalSettings, setGeneralSettings] = useState<GeneralSettings>(mockGeneralSettings);
  const [preferencesSettings, setPreferencesSettings] = useState<PreferencesSettings>(mockPreferencesSettings);
  const [notificationSettings, setNotificationSettings] = useState<NotificationSettings>(mockNotificationSettings);
  const [aiSettings, setAiSettings] = useState<AiSettings>(mockAiSettings);

  // Load settings on mount
  useEffect(() => {
    const loadSettings = async () => {
      if (!tenantId && !isDemoMode) {
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setError(null);

      try {
        if (isDemoMode) {
          // Use mock data in demo mode
          await new Promise((resolve) => setTimeout(resolve, 500));
          setGeneralSettings(mockGeneralSettings);
          setPreferencesSettings(mockPreferencesSettings);
          setNotificationSettings(mockNotificationSettings);
          setAiSettings(mockAiSettings);
        } else {
          const settings = await fetchTenantSettings(tenantId!);
          setGeneralSettings(settings.general);
          setPreferencesSettings(settings.preferences);
          setNotificationSettings(settings.notifications);
          setAiSettings(settings.ai);
        }
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Failed to load settings');
        setError(error);
        toast.error('Failed to load settings', error.message);
      } finally {
        setIsLoading(false);
      }
    };

    loadSettings();
  }, [tenantId]);

  // Save general settings
  const saveGeneralSettings = useCallback(
    async (settings: GeneralSettings): Promise<boolean> => {
      if (!tenantId && !isDemoMode) return false;

      setIsSaving(true);
      try {
        if (isDemoMode) {
          await new Promise((resolve) => setTimeout(resolve, 1000));
          setGeneralSettings(settings);
        } else {
          const updated = await updateGeneralSettings(tenantId!, settings);
          setGeneralSettings(updated);
        }
        toast.success('Business information saved', 'Your changes have been saved successfully.');
        return true;
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Failed to save settings');
        toast.error('Failed to save settings', error.message);
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [tenantId]
  );

  // Save preferences settings
  const savePreferencesSettings = useCallback(
    async (settings: PreferencesSettings): Promise<boolean> => {
      if (!tenantId && !isDemoMode) return false;

      setIsSaving(true);
      try {
        if (isDemoMode) {
          await new Promise((resolve) => setTimeout(resolve, 1000));
          setPreferencesSettings(settings);
        } else {
          const updated = await updatePreferencesSettings(tenantId!, settings);
          setPreferencesSettings(updated);
        }
        toast.success('Preferences saved', 'Your regional preferences have been updated.');
        return true;
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Failed to save preferences');
        toast.error('Failed to save preferences', error.message);
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [tenantId]
  );

  // Save notification settings
  const saveNotificationSettings = useCallback(
    async (settings: NotificationSettings): Promise<boolean> => {
      if (!tenantId && !isDemoMode) return false;

      setIsSaving(true);
      try {
        if (isDemoMode) {
          await new Promise((resolve) => setTimeout(resolve, 1000));
          setNotificationSettings(settings);
        } else {
          const updated = await updateNotificationSettings(tenantId!, settings);
          setNotificationSettings(updated);
        }
        toast.success('Notifications saved', 'Your notification preferences have been updated.');
        return true;
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Failed to save notification settings');
        toast.error('Failed to save notification settings', error.message);
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [tenantId]
  );

  // Save AI settings
  const saveAiSettings = useCallback(
    async (settings: AiSettings): Promise<boolean> => {
      if (!tenantId && !isDemoMode) return false;

      setIsSaving(true);
      try {
        if (isDemoMode) {
          await new Promise((resolve) => setTimeout(resolve, 1000));
          setAiSettings(settings);
        } else {
          const updated = await updateAiSettings(tenantId!, settings);
          setAiSettings(updated);
        }
        toast.success('AI settings saved', 'Your voice assistant configuration has been updated.');
        return true;
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Failed to save AI settings');
        toast.error('Failed to save AI settings', error.message);
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [tenantId]
  );

  // Refresh all settings
  const refresh = useCallback(async () => {
    if (!tenantId && !isDemoMode) return;

    setIsLoading(true);
    setError(null);

    try {
      if (isDemoMode) {
        await new Promise((resolve) => setTimeout(resolve, 500));
      } else {
        const settings = await fetchTenantSettings(tenantId!);
        setGeneralSettings(settings.general);
        setPreferencesSettings(settings.preferences);
        setNotificationSettings(settings.notifications);
        setAiSettings(settings.ai);
      }
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Failed to refresh settings');
      setError(error);
      toast.error('Failed to refresh settings', error.message);
    } finally {
      setIsLoading(false);
    }
  }, [tenantId]);

  return {
    // Loading states
    isLoading,
    isSaving,
    error,

    // Settings data
    generalSettings,
    preferencesSettings,
    notificationSettings,
    aiSettings,

    // Update local state (for form binding)
    setGeneralSettings,
    setPreferencesSettings,
    setNotificationSettings,
    setAiSettings,

    // Save methods
    saveGeneralSettings,
    savePreferencesSettings,
    saveNotificationSettings,
    saveAiSettings,

    // Refresh
    refresh,
  };
}
