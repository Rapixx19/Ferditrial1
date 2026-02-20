import * as crypto from 'crypto';

/**
 * Cryptographically secure random string generation utilities.
 *
 * SECURITY: These functions use Node.js crypto.randomBytes() which provides
 * cryptographically strong pseudo-random data suitable for session IDs,
 * tokens, passwords, and other security-sensitive values.
 *
 * DO NOT use Math.random() for any security-sensitive values as it is
 * not cryptographically secure and produces predictable outputs.
 */

/**
 * Default character sets for random string generation
 */
export const CHARSETS = {
  /** Lowercase alphanumeric (safe for URLs, subdomains) */
  ALPHANUMERIC_LOWER: 'abcdefghijklmnopqrstuvwxyz0123456789',
  /** Full alphanumeric */
  ALPHANUMERIC: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789',
  /** Alphanumeric with special characters (good for passwords) */
  PASSWORD: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*',
  /** Hex characters */
  HEX: '0123456789abcdef',
  /** Base36 (0-9, a-z) */
  BASE36: '0123456789abcdefghijklmnopqrstuvwxyz',
} as const;

/**
 * Generates a cryptographically secure random string.
 *
 * @param length - The desired length of the output string
 * @param charset - The character set to use (defaults to lowercase alphanumeric)
 * @returns A random string of the specified length
 *
 * @example
 * // Generate a 16-character alphanumeric string
 * const id = secureRandomString(16);
 *
 * @example
 * // Generate a secure password
 * const password = secureRandomString(20, CHARSETS.PASSWORD);
 */
export function secureRandomString(
  length: number,
  charset: string = CHARSETS.ALPHANUMERIC_LOWER,
): string {
  if (length <= 0) {
    throw new Error('Length must be a positive integer');
  }
  if (!charset || charset.length === 0) {
    throw new Error('Charset cannot be empty');
  }

  const randomBytes = crypto.randomBytes(length);
  let result = '';

  for (let i = 0; i < length; i++) {
    // Use modulo to map byte value to charset index
    // Note: This has slight bias for charsets not dividing 256 evenly,
    // but is acceptable for our use cases. For critical applications
    // needing uniform distribution, use rejection sampling.
    result += charset.charAt(randomBytes[i] % charset.length);
  }

  return result;
}

/**
 * Generates a cryptographically secure session ID.
 * Format: sess_{timestamp_base36}_{random_base64url}
 *
 * @returns A unique session ID
 *
 * @example
 * const sessionId = generateSecureSessionId();
 * // Returns: "sess_m2k4j8f_dGhpc2lzYXRlc3Q..."
 */
export function generateSecureSessionId(): string {
  const timestamp = Date.now().toString(36);
  const randomPart = crypto.randomBytes(16).toString('base64url');
  return `sess_${timestamp}_${randomPart}`;
}

/**
 * Generates a cryptographically secure request ID.
 * Format: req_{timestamp}_{random_hex}
 *
 * @returns A unique request ID
 */
export function generateSecureRequestId(): string {
  const timestamp = Date.now().toString();
  const randomPart = crypto.randomBytes(6).toString('hex');
  return `req_${timestamp}_${randomPart}`;
}

/**
 * Generates a cryptographically secure temporary password.
 * Ensures at least one character from each required category:
 * - Uppercase letter
 * - Lowercase letter
 * - Number
 * - Special character
 *
 * @param length - The desired password length (minimum 8, default 16)
 * @returns A secure random password
 */
export function generateSecureTempPassword(length: number = 16): string {
  if (length < 8) {
    throw new Error('Password length must be at least 8 characters');
  }

  const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const lowercase = 'abcdefghijklmnopqrstuvwxyz';
  const numbers = '0123456789';
  const special = '!@#$%';
  const allChars = uppercase + lowercase + numbers + special;

  // Ensure at least one character from each category
  const required = [
    uppercase.charAt(crypto.randomBytes(1)[0] % uppercase.length),
    lowercase.charAt(crypto.randomBytes(1)[0] % lowercase.length),
    numbers.charAt(crypto.randomBytes(1)[0] % numbers.length),
    special.charAt(crypto.randomBytes(1)[0] % special.length),
  ];

  // Fill the rest with random characters from all categories
  const remaining = secureRandomString(length - required.length, allChars);

  // Shuffle the combined string using Fisher-Yates
  const combined = [...required, ...remaining];
  const randomValues = crypto.randomBytes(combined.length);

  for (let i = combined.length - 1; i > 0; i--) {
    const j = randomValues[i] % (i + 1);
    [combined[i], combined[j]] = [combined[j], combined[i]];
  }

  return combined.join('');
}

/**
 * Generates a cryptographically secure ID for logging purposes.
 * Format: {prefix}_{timestamp}_{random}
 *
 * @param prefix - The prefix for the ID (e.g., 'email', 'log')
 * @param randomLength - Length of the random portion (default 9)
 * @returns A unique ID
 */
export function generateSecureLogId(prefix: string, randomLength: number = 9): string {
  const timestamp = Date.now().toString();
  const randomPart = secureRandomString(randomLength, CHARSETS.BASE36);
  return `${prefix}_${timestamp}_${randomPart}`;
}

/**
 * Generates cryptographically secure random bytes as a hex string.
 *
 * @param byteLength - Number of random bytes to generate
 * @returns Hex-encoded random bytes
 */
export function secureRandomHex(byteLength: number): string {
  return crypto.randomBytes(byteLength).toString('hex');
}

/**
 * Generates cryptographically secure random bytes as a base64url string.
 * Safe for use in URLs without encoding.
 *
 * @param byteLength - Number of random bytes to generate
 * @returns Base64url-encoded random bytes
 */
export function secureRandomBase64Url(byteLength: number): string {
  return crypto.randomBytes(byteLength).toString('base64url');
}
