import { Logger } from '@nestjs/common';

const logger = new Logger('SafeJson');

/**
 * Safely parses a JSON string, returning null on failure instead of throwing.
 *
 * Use this function when parsing JSON from external sources (cache, database JSON columns,
 * user input) where malformed JSON should be handled gracefully rather than crashing.
 *
 * @param json - The JSON string to parse
 * @param context - Optional context string for logging (e.g., "password reset token")
 * @returns The parsed object, or null if parsing failed
 *
 * @example
 * const data = safeJsonParse<UserData>(cachedString, 'user cache');
 * if (!data) {
 *   // Handle missing/invalid data
 * }
 */
export function safeJsonParse<T = unknown>(json: string, context?: string): T | null {
  if (!json || typeof json !== 'string') {
    logger.warn(`Invalid JSON input${context ? ` (${context})` : ''}: not a string`);
    return null;
  }

  try {
    return JSON.parse(json) as T;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.warn(`Failed to parse JSON${context ? ` (${context})` : ''}: ${errorMessage}`);
    return null;
  }
}

/**
 * Safely parses JSON with a default value fallback.
 *
 * @param json - The JSON string to parse
 * @param defaultValue - The default value to return if parsing fails
 * @param context - Optional context string for logging
 * @returns The parsed object, or defaultValue if parsing failed
 *
 * @example
 * const settings = safeJsonParseWithDefault<Settings>(json, { theme: 'light' });
 */
export function safeJsonParseWithDefault<T>(
  json: string,
  defaultValue: T,
  context?: string,
): T {
  const parsed = safeJsonParse<T>(json, context);
  return parsed ?? defaultValue;
}

/**
 * Safely stringifies an object to JSON, returning null on failure.
 *
 * This handles circular references and other issues that can cause
 * JSON.stringify to throw.
 *
 * @param obj - The object to stringify
 * @param context - Optional context string for logging
 * @returns The JSON string, or null if stringification failed
 */
export function safeJsonStringify(obj: unknown, context?: string): string | null {
  if (obj === undefined) {
    return null;
  }

  try {
    return JSON.stringify(obj);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.warn(`Failed to stringify JSON${context ? ` (${context})` : ''}: ${errorMessage}`);
    return null;
  }
}

/**
 * Type guard to check if a value is a valid JSON-serializable object.
 *
 * @param value - The value to check
 * @returns true if the value can be safely serialized to JSON
 */
export function isJsonSerializable(value: unknown): boolean {
  if (value === null || value === undefined) {
    return true;
  }

  const type = typeof value;

  // Primitives are JSON-serializable
  if (type === 'boolean' || type === 'number' || type === 'string') {
    return true;
  }

  // Functions and symbols are not
  if (type === 'function' || type === 'symbol' || type === 'bigint') {
    return false;
  }

  // For objects and arrays, try to stringify
  if (type === 'object') {
    try {
      JSON.stringify(value);
      return true;
    } catch {
      return false;
    }
  }

  return false;
}
