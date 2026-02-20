/**
 * Supported languages for the Lucie AI platform
 */
export type SupportedLanguage = 'en' | 'es' | 'de' | 'it';

/**
 * Language configuration for voice providers and locale formatting
 */
export interface LanguageConfig {
  code: SupportedLanguage;
  name: string;
  nativeName: string;
  twilio: string; // BCP-47 code for Twilio speech recognition
  deepgram: string; // ISO code for Deepgram transcriber
  locale: string; // Intl.DateTimeFormat locale
  twilioVoice: string; // Twilio Polly voice name
}

/**
 * Structure for translation files
 */
export interface Translations {
  messages: {
    greeting: string;
    greetingWithName: string;
    help: string;
    confirmBooking: string;
    bookingConfirmed: string;
    bookingCancelled: string;
    noUpcomingAppointments: string;
    escalation: string;
    defaultResponse: string;
    askDate: string;
    askTime: string;
    reminderSms: string;
    urgentReminder: string;
    errorNotConfigured: string;
    errorNoServices: string;
    errorBookingFailed: string;
    noPendingBooking: string;
    appointmentsList: string;
    appointmentsListItem: string;
    appointmentsListFooter: string;
    cancelledAppointment: string;
    noAppointmentsToCancel: string;
    noAppointmentsToReschedule: string;
    reschedulePrompt: string;
    businessHoursHeader: string;
    businessHoursClosed: string;
    locationInfo: string;
    locationFallback: string;
    pricingHeader: string;
    pricingFallback: string;
    bookingFollowUp: string;
  };
  commands: {
    confirm: string[];
    cancel: string[];
    help: string[];
    book: string[];
    reschedule: string[];
    status: string[];
    hours: string[];
    prices: string[];
    location: string[];
    escalate: string[];
    emergency: string[];
    greeting: string[];
  };
  days: {
    today: string;
    tomorrow: string;
    weekdays: string[];
    weekdaysShort: string[];
  };
  months: string[];
  timeKeywords: {
    morning: string;
    afternoon: string;
    evening: string;
  };
  timeOfDay: {
    morning: string;
    afternoon: string;
    evening: string;
  };
  voice: {
    greeting: string;
    noInput: string;
    errorNotConfigured: string;
    errorCallNotFound: string;
    errorGeneral: string;
    transferring: string;
    bookingHelp: string;
    bookingDatePrompt: string;
    bookingDateError: string;
    bookingConfirmation: string;
    cancellationHelp: string;
    rescheduleHelp: string;
    businessHours: string;
    locationInfo: string;
    pricingHelp: string;
    generalHelp: string;
    defaultResponse: string;
    speechHints: string;
    bookingHints: string;
    noInputGoodbye: string;
  };
  vapiTools: {
    checkingAvailability: string;
    bookingAppointment: string;
    bookingSuccess: string;
    bookingFailed: string;
    cancellingAppointment: string;
    transferring: string;
    searchingKnowledge: string;
  };
  sms: {
    appointmentConfirmation: string;
    appointmentReminder: string;
    appointmentCancellation: string;
  };
}

/**
 * List of supported languages
 */
export const SUPPORTED_LANGUAGES: SupportedLanguage[] = ['en', 'es', 'de', 'it'];

/**
 * Language configurations for each supported language
 */
export const LANGUAGE_CONFIGS: Record<SupportedLanguage, LanguageConfig> = {
  en: {
    code: 'en',
    name: 'English',
    nativeName: 'English',
    twilio: 'en-US',
    deepgram: 'en',
    locale: 'en-US',
    twilioVoice: 'Polly.Joanna-Neural',
  },
  es: {
    code: 'es',
    name: 'Spanish',
    nativeName: 'Español',
    twilio: 'es-ES',
    deepgram: 'es',
    locale: 'es-ES',
    twilioVoice: 'Polly.Lucia-Neural',
  },
  de: {
    code: 'de',
    name: 'German',
    nativeName: 'Deutsch',
    twilio: 'de-DE',
    deepgram: 'de',
    locale: 'de-DE',
    twilioVoice: 'Polly.Vicki-Neural',
  },
  it: {
    code: 'it',
    name: 'Italian',
    nativeName: 'Italiano',
    twilio: 'it-IT',
    deepgram: 'it',
    locale: 'it-IT',
    twilioVoice: 'Polly.Bianca-Neural',
  },
};

/**
 * Default language fallback
 */
export const DEFAULT_LANGUAGE: SupportedLanguage = 'en';

/**
 * Check if a language code is supported
 */
export function isValidLanguage(lang: string | null | undefined): lang is SupportedLanguage {
  return SUPPORTED_LANGUAGES.includes(lang as SupportedLanguage);
}

/**
 * Get language config with fallback to default
 */
export function getLanguageConfig(lang: string | null | undefined): LanguageConfig {
  if (isValidLanguage(lang)) {
    return LANGUAGE_CONFIGS[lang];
  }
  return LANGUAGE_CONFIGS[DEFAULT_LANGUAGE];
}
