/**
 * Internationalization (i18n) Configuration
 *
 * This file defines the supported locales and default locale for the application.
 * Used by next-intl for server-side and client-side internationalization.
 */

export const locales = ['en', 'it'] as const;
export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = 'en';

/**
 * Locale display names for the language switcher
 */
export const localeNames: Record<Locale, string> = {
  en: 'English',
  it: 'Italiano',
};

/**
 * Locale flags/emoji for visual representation (optional)
 */
export const localeFlags: Record<Locale, string> = {
  en: 'GB',
  it: 'IT',
};

/**
 * Cookie name for storing the user's locale preference
 */
export const LOCALE_COOKIE_NAME = 'NEXT_LOCALE';

/**
 * Check if a given string is a valid locale
 */
export function isValidLocale(locale: string): locale is Locale {
  return locales.includes(locale as Locale);
}

/**
 * Get the locale from a string, falling back to default if invalid
 */
export function getLocaleFromString(locale: string | undefined | null): Locale {
  if (locale && isValidLocale(locale)) {
    return locale;
  }
  return defaultLocale;
}
