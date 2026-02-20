/**
 * Server-side locale detection and message loading for next-intl
 *
 * This file is used by next-intl to determine the current locale
 * and load the appropriate translation messages on the server.
 */

import { getRequestConfig } from 'next-intl/server';
import { cookies, headers } from 'next/headers';
import { defaultLocale, isValidLocale, LOCALE_COOKIE_NAME, type Locale } from './config';

/**
 * Detect the user's preferred locale from various sources:
 * 1. Cookie preference (highest priority - user's explicit choice)
 * 2. Accept-Language header (browser preference)
 * 3. Default locale (fallback)
 */
async function getLocale(): Promise<Locale> {
  // 1. Check for locale cookie (user's explicit preference)
  const cookieStore = await cookies();
  const localeCookie = cookieStore.get(LOCALE_COOKIE_NAME)?.value;

  if (localeCookie && isValidLocale(localeCookie)) {
    return localeCookie;
  }

  // 2. Check Accept-Language header for browser preference
  const headersList = await headers();
  const acceptLanguage = headersList.get('accept-language');

  if (acceptLanguage) {
    // Parse Accept-Language header (e.g., "en-US,en;q=0.9,it;q=0.8")
    const preferredLocales = acceptLanguage
      .split(',')
      .map((lang) => {
        const [locale, priority] = lang.trim().split(';q=');
        return {
          locale: locale.split('-')[0], // Get base locale (e.g., 'en' from 'en-US')
          priority: priority ? parseFloat(priority) : 1.0,
        };
      })
      .sort((a, b) => b.priority - a.priority);

    // Find the first matching supported locale
    for (const { locale } of preferredLocales) {
      if (isValidLocale(locale)) {
        return locale;
      }
    }
  }

  // 3. Fall back to default locale
  return defaultLocale;
}

/**
 * Load translation messages for a given locale
 */
async function getMessages(locale: Locale) {
  try {
    return (await import(`../../messages/${locale}.json`)).default;
  } catch {
    // Fall back to default locale messages if the requested locale is not found
    console.warn(`Messages for locale "${locale}" not found, falling back to "${defaultLocale}"`);
    return (await import(`../../messages/${defaultLocale}.json`)).default;
  }
}

/**
 * next-intl request configuration
 * This is called on each request to determine the locale and load messages
 */
export default getRequestConfig(async () => {
  const locale = await getLocale();
  const messages = await getMessages(locale);

  return {
    locale,
    messages,
    // Optional: Configure time zone for date/time formatting
    timeZone: 'Europe/Rome',
    // Optional: Configure default date/time formats
    now: new Date(),
  };
});
