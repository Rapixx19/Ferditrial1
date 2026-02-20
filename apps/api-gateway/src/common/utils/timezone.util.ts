/**
 * Timezone utility functions for handling timezone conversions.
 * Uses the built-in Intl API for timezone operations (no external dependencies).
 *
 * All appointment times are stored in UTC internally.
 * Conversions are performed when displaying to users or when
 * business logic requires local time comparisons.
 */

/**
 * Default timezone when none is specified
 */
export const DEFAULT_TIMEZONE = 'UTC';

/**
 * Validates if a timezone string is a valid IANA timezone identifier
 * @param timezone - The timezone string to validate (e.g., 'America/New_York')
 * @returns True if the timezone is valid, false otherwise
 */
export function isValidTimezone(timezone: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

/**
 * Converts a UTC Date to a local timezone string representation
 * @param utcDate - Date object in UTC
 * @param timezone - Target timezone (IANA format, e.g., 'America/New_York')
 * @returns ISO string representation in the target timezone
 */
export function utcToTimezone(utcDate: Date, timezone: string): string {
  const tz = isValidTimezone(timezone) ? timezone : DEFAULT_TIMEZONE;

  // Format the date in the target timezone
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const parts = formatter.formatToParts(utcDate);
  const get = (type: string) => parts.find((p) => p.type === type)?.value || '00';

  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}:${get('second')}`;
}

/**
 * Converts a local timezone date string to a UTC Date object
 * @param localDateString - Date string in ISO format (without timezone, e.g., '2024-03-15T10:00:00')
 * @param timezone - Source timezone (IANA format, e.g., 'America/New_York')
 * @returns Date object in UTC
 */
export function timezoneToUtc(localDateString: string, timezone: string): Date {
  const tz = isValidTimezone(timezone) ? timezone : DEFAULT_TIMEZONE;

  // Parse the local date string
  const localDate = new Date(localDateString);

  // Get the UTC offset for the target timezone at this date
  const utcDate = new Date(localDate.toLocaleString('en-US', { timeZone: 'UTC' }));
  const tzDate = new Date(localDate.toLocaleString('en-US', { timeZone: tz }));

  // Calculate the offset between UTC and the target timezone
  const offset = utcDate.getTime() - tzDate.getTime();

  // Apply the offset to get the correct UTC time
  return new Date(localDate.getTime() + offset);
}

/**
 * Gets the current time in a specific timezone
 * @param timezone - Target timezone (IANA format)
 * @returns Current time formatted for the specified timezone
 */
export function getCurrentTimeInTimezone(timezone: string): string {
  return utcToTimezone(new Date(), timezone);
}

/**
 * Gets the UTC offset in minutes for a timezone at a specific date
 * @param timezone - Target timezone (IANA format)
 * @param date - Date to check offset for (default: now)
 * @returns Offset in minutes (positive = ahead of UTC, negative = behind)
 */
export function getTimezoneOffset(timezone: string, date: Date = new Date()): number {
  const tz = isValidTimezone(timezone) ? timezone : DEFAULT_TIMEZONE;

  const utcDate = new Date(date.toLocaleString('en-US', { timeZone: 'UTC' }));
  const tzDate = new Date(date.toLocaleString('en-US', { timeZone: tz }));

  return (tzDate.getTime() - utcDate.getTime()) / (1000 * 60);
}

/**
 * Formats a date in a specific timezone with a human-readable format
 * @param date - Date to format (in UTC)
 * @param timezone - Target timezone
 * @param options - Intl.DateTimeFormat options
 * @returns Formatted date string
 */
export function formatDateInTimezone(
  date: Date,
  timezone: string,
  options: Intl.DateTimeFormatOptions = {},
): string {
  const tz = isValidTimezone(timezone) ? timezone : DEFAULT_TIMEZONE;

  const defaultOptions: Intl.DateTimeFormatOptions = {
    timeZone: tz,
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    ...options,
  };

  return new Intl.DateTimeFormat('en-US', defaultOptions).format(date);
}

/**
 * Gets the day of week for a date in a specific timezone
 * @param date - Date to check (in UTC)
 * @param timezone - Target timezone
 * @returns Day name in lowercase (e.g., 'monday', 'tuesday')
 */
export function getDayOfWeekInTimezone(date: Date, timezone: string): string {
  const tz = isValidTimezone(timezone) ? timezone : DEFAULT_TIMEZONE;

  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    weekday: 'long',
  });

  return formatter.format(date).toLowerCase();
}

/**
 * Creates a Date object for a specific time on a specific date in a timezone
 * @param dateString - Date string in YYYY-MM-DD format
 * @param timeString - Time string in HH:MM format (24-hour)
 * @param timezone - Target timezone
 * @returns Date object in UTC representing the specified local time
 */
export function createDateInTimezone(
  dateString: string,
  timeString: string,
  timezone: string,
): Date {
  const localDateTimeString = `${dateString}T${timeString}:00`;
  return timezoneToUtc(localDateTimeString, timezone);
}

/**
 * Checks if two dates are on the same calendar day in a specific timezone
 * @param date1 - First date (in UTC)
 * @param date2 - Second date (in UTC)
 * @param timezone - Timezone to compare in
 * @returns True if both dates are on the same calendar day in the timezone
 */
export function isSameDayInTimezone(date1: Date, date2: Date, timezone: string): boolean {
  const tz = isValidTimezone(timezone) ? timezone : DEFAULT_TIMEZONE;

  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

  return formatter.format(date1) === formatter.format(date2);
}

/**
 * Gets the start of day (00:00:00) for a date in a specific timezone, returned as UTC
 * @param date - Date to get start of day for (in UTC)
 * @param timezone - Timezone to use for calculating start of day
 * @returns Date object in UTC representing 00:00:00 in the specified timezone
 */
export function startOfDayInTimezone(date: Date, timezone: string): Date {
  const tz = isValidTimezone(timezone) ? timezone : DEFAULT_TIMEZONE;

  // Get the date string in the target timezone
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

  const dateString = formatter.format(date);
  return createDateInTimezone(dateString, '00:00', tz);
}

/**
 * Gets the end of day (23:59:59.999) for a date in a specific timezone, returned as UTC
 * @param date - Date to get end of day for (in UTC)
 * @param timezone - Timezone to use for calculating end of day
 * @returns Date object in UTC representing 23:59:59.999 in the specified timezone
 */
export function endOfDayInTimezone(date: Date, timezone: string): Date {
  const tz = isValidTimezone(timezone) ? timezone : DEFAULT_TIMEZONE;

  // Get the date string in the target timezone
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

  const dateString = formatter.format(date);
  const endOfDay = createDateInTimezone(dateString, '23:59', tz);
  return new Date(endOfDay.getTime() + 59 * 1000 + 999);
}

/**
 * Timezone information to include in API responses
 */
export interface TimezoneInfo {
  /** The timezone identifier (IANA format) */
  timezone: string;
  /** Current UTC offset in format "+HH:MM" or "-HH:MM" */
  utcOffset: string;
  /** Human-readable timezone name */
  displayName: string;
}

/**
 * Gets timezone information for a given timezone
 * @param timezone - Timezone identifier
 * @param date - Date to get info for (affects offset due to DST)
 * @returns Timezone information object
 */
export function getTimezoneInfo(timezone: string, date: Date = new Date()): TimezoneInfo {
  const tz = isValidTimezone(timezone) ? timezone : DEFAULT_TIMEZONE;
  const offsetMinutes = getTimezoneOffset(tz, date);

  const absOffset = Math.abs(offsetMinutes);
  const hours = Math.floor(absOffset / 60);
  const minutes = absOffset % 60;
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const utcOffset = `${sign}${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;

  // Get the display name
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    timeZoneName: 'long',
  });
  const parts = formatter.formatToParts(date);
  const displayName = parts.find((p) => p.type === 'timeZoneName')?.value || tz;

  return {
    timezone: tz,
    utcOffset,
    displayName,
  };
}

/**
 * Common timezone presets for quick reference
 */
export const COMMON_TIMEZONES = {
  UTC: 'UTC',
  US_EASTERN: 'America/New_York',
  US_CENTRAL: 'America/Chicago',
  US_MOUNTAIN: 'America/Denver',
  US_PACIFIC: 'America/Los_Angeles',
  UK: 'Europe/London',
  CENTRAL_EUROPE: 'Europe/Berlin',
  AUSTRALIA_EASTERN: 'Australia/Sydney',
  JAPAN: 'Asia/Tokyo',
  INDIA: 'Asia/Kolkata',
} as const;
