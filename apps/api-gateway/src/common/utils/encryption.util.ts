import * as crypto from 'crypto';
import { Logger } from '@nestjs/common';

const logger = new Logger('EncryptionUtil');

/**
 * Secure encryption utility with random salt per encryption.
 *
 * Format: salt:iv:ciphertext (all in hex)
 * - salt: 16 bytes random salt for key derivation
 * - iv: 16 bytes random initialization vector
 * - ciphertext: AES-256-CBC encrypted data
 *
 * This format prevents issues with hardcoded salts which weaken key derivation.
 */

/**
 * Encrypts a string using AES-256-CBC with a random salt.
 *
 * @param plaintext - The string to encrypt
 * @param key - The encryption key (should be at least 32 characters)
 * @returns Encrypted string in format "salt:iv:ciphertext"
 */
export function encryptString(plaintext: string, key: string): string {
  // Generate random salt for key derivation
  const salt = crypto.randomBytes(16);
  // Generate random IV for encryption
  const iv = crypto.randomBytes(16);

  // Derive a 32-byte key using scrypt with the random salt
  const derivedKey = crypto.scryptSync(key, salt, 32);

  // Encrypt using AES-256-CBC
  const cipher = crypto.createCipheriv('aes-256-cbc', derivedKey, iv);
  let encrypted = cipher.update(plaintext, 'utf8', 'hex');
  encrypted += cipher.final('hex');

  // Return salt:iv:ciphertext
  return `${salt.toString('hex')}:${iv.toString('hex')}:${encrypted}`;
}

/**
 * Decrypts a string that was encrypted with encryptString.
 * Also supports legacy format (iv:ciphertext) with hardcoded salt for backward compatibility.
 *
 * @param ciphertext - The encrypted string (salt:iv:ciphertext or legacy iv:ciphertext)
 * @param key - The encryption key used for encryption
 * @returns The decrypted plaintext string
 * @throws Error if decryption fails
 */
export function decryptString(ciphertext: string, key: string): string {
  const parts = ciphertext.split(':');

  if (parts.length === 3) {
    // New format: salt:iv:ciphertext
    const [saltHex, ivHex, encrypted] = parts;
    const salt = Buffer.from(saltHex, 'hex');
    const iv = Buffer.from(ivHex, 'hex');

    // Derive key using the stored salt
    const derivedKey = crypto.scryptSync(key, salt, 32);

    // Decrypt
    const decipher = crypto.createDecipheriv('aes-256-cbc', derivedKey, iv);
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    return decrypted;
  } else if (parts.length === 2) {
    // Legacy format: iv:ciphertext (with hardcoded salt)
    // This provides backward compatibility during migration
    logger.warn('Decrypting legacy format with hardcoded salt - consider re-encrypting this data');

    const [ivHex, encrypted] = parts;
    const iv = Buffer.from(ivHex, 'hex');

    // Use the legacy hardcoded salt for backward compatibility
    const derivedKey = crypto.scryptSync(key, 'salt', 32);

    // Decrypt
    const decipher = crypto.createDecipheriv('aes-256-cbc', derivedKey, iv);
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    return decrypted;
  } else {
    throw new Error('Invalid ciphertext format');
  }
}

/**
 * Checks if a ciphertext is using the legacy format (without random salt).
 *
 * @param ciphertext - The encrypted string to check
 * @returns true if legacy format, false if new format
 */
export function isLegacyFormat(ciphertext: string): boolean {
  return ciphertext.split(':').length === 2;
}

/**
 * Re-encrypts data from legacy format to new format.
 * Useful for migrating existing encrypted data.
 *
 * @param legacyCiphertext - Data encrypted with legacy format
 * @param key - The encryption key
 * @returns Data encrypted with new format (random salt)
 */
export function migrateEncryption(legacyCiphertext: string, key: string): string {
  // Decrypt using legacy format
  const plaintext = decryptString(legacyCiphertext, key);
  // Re-encrypt with new format
  return encryptString(plaintext, key);
}
