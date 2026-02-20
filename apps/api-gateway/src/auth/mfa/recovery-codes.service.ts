import { Injectable, Logger } from '@nestjs/common';
import * as crypto from 'crypto';
import * as bcrypt from 'bcryptjs';

/**
 * Interface for recovery code with its hash.
 */
export interface RecoveryCodePair {
  /** Plaintext code to show to user (only once) */
  plaintext: string;
  /** Hashed code for secure storage */
  hash: string;
}

/**
 * Interface for stored recovery code data.
 */
export interface StoredRecoveryCode {
  /** Hashed recovery code */
  hash: string;
  /** Whether the code has been used */
  used: boolean;
  /** When the code was used (if applicable) */
  usedAt?: string;
}

/**
 * Service for generating and validating MFA recovery codes.
 * Recovery codes are one-time use backup codes that allow users to
 * access their account if they lose access to their authenticator app.
 *
 * Security features:
 * - Cryptographically secure random generation
 * - Codes are hashed before storage (bcrypt)
 * - One-time use only
 * - Limited quantity (10 codes by default)
 */
@Injectable()
export class RecoveryCodesService {
  private readonly logger = new Logger(RecoveryCodesService.name);
  private readonly RECOVERY_CODE_COUNT = 10;
  private readonly RECOVERY_CODE_LENGTH = 8;
  private readonly BCRYPT_ROUNDS = 10;

  /**
   * Generates a set of recovery codes.
   * Each code is returned with its plaintext (to show user) and hash (to store).
   * @returns Array of recovery code pairs
   */
  async generateRecoveryCodes(): Promise<RecoveryCodePair[]> {
    const codes: RecoveryCodePair[] = [];

    for (let i = 0; i < this.RECOVERY_CODE_COUNT; i++) {
      const plaintext = this.generateSingleCode();
      const hash = await bcrypt.hash(plaintext, this.BCRYPT_ROUNDS);

      codes.push({ plaintext, hash });
    }

    this.logger.debug(`Generated ${this.RECOVERY_CODE_COUNT} recovery codes`);
    return codes;
  }

  /**
   * Generates a single recovery code.
   * Format: XXXX-XXXX (8 alphanumeric characters with hyphen)
   * Uses only uppercase letters and numbers, excluding confusing characters (0, O, 1, I, L).
   * @returns Recovery code string
   */
  private generateSingleCode(): string {
    // Alphabet excludes confusing characters: 0, O, 1, I, L
    const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    const bytes = crypto.randomBytes(this.RECOVERY_CODE_LENGTH);

    let code = '';
    for (let i = 0; i < this.RECOVERY_CODE_LENGTH; i++) {
      const index = bytes[i] % alphabet.length;
      code += alphabet[index];

      // Add hyphen in the middle for readability
      if (i === 3) {
        code += '-';
      }
    }

    return code;
  }

  /**
   * Validates a recovery code against stored hashed codes.
   * Returns the index of the matching code if valid, or -1 if invalid.
   * @param inputCode - The recovery code entered by the user
   * @param storedCodes - Array of stored recovery codes with hashes
   * @returns Index of the matching code, or -1 if not found or already used
   */
  async validateRecoveryCode(
    inputCode: string,
    storedCodes: StoredRecoveryCode[],
  ): Promise<number> {
    // Normalize input: uppercase, remove any whitespace
    const normalizedInput = inputCode.toUpperCase().replace(/\s/g, '');

    for (let i = 0; i < storedCodes.length; i++) {
      const storedCode = storedCodes[i];

      // Skip already used codes
      if (storedCode.used) {
        continue;
      }

      // Compare with the hashed code
      const isMatch = await bcrypt.compare(normalizedInput, storedCode.hash);

      if (isMatch) {
        this.logger.debug(`Recovery code validated successfully (index: ${i})`);
        return i;
      }
    }

    this.logger.debug('Recovery code validation failed - no matching unused code');
    return -1;
  }

  /**
   * Marks a recovery code as used.
   * @param storedCodes - Array of stored recovery codes
   * @param index - Index of the code to mark as used
   * @returns Updated array of stored recovery codes
   */
  markCodeAsUsed(storedCodes: StoredRecoveryCode[], index: number): StoredRecoveryCode[] {
    if (index < 0 || index >= storedCodes.length) {
      throw new Error('Invalid recovery code index');
    }

    const updatedCodes = [...storedCodes];
    updatedCodes[index] = {
      ...updatedCodes[index],
      used: true,
      usedAt: new Date().toISOString(),
    };

    this.logger.debug(`Recovery code marked as used (index: ${index})`);
    return updatedCodes;
  }

  /**
   * Counts the number of remaining (unused) recovery codes.
   * @param storedCodes - Array of stored recovery codes
   * @returns Number of unused codes
   */
  countRemainingCodes(storedCodes: StoredRecoveryCode[]): number {
    return storedCodes.filter((code) => !code.used).length;
  }

  /**
   * Prepares recovery codes for storage (converts pairs to stored format).
   * @param codePairs - Array of recovery code pairs
   * @returns Array of stored recovery codes
   */
  prepareForStorage(codePairs: RecoveryCodePair[]): StoredRecoveryCode[] {
    return codePairs.map((pair) => ({
      hash: pair.hash,
      used: false,
    }));
  }

  /**
   * Extracts plaintext codes from pairs (for display to user).
   * @param codePairs - Array of recovery code pairs
   * @returns Array of plaintext recovery codes
   */
  extractPlaintextCodes(codePairs: RecoveryCodePair[]): string[] {
    return codePairs.map((pair) => pair.plaintext);
  }
}
