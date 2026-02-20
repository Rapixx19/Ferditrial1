import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import * as crypto from 'crypto';
import { CacheService } from '../../cache/cache.service.js';
import { CACHE_KEYS, CACHE_TTL } from '../../cache/cache.constants.js';
import { safeJsonParse } from '../../common/utils/safe-json.util.js';

/**
 * Interface for storing email verification token data.
 */
interface VerificationTokenData {
  userId: string;
  email: string;
  expiresAt: string; // ISO date string for JSON serialization
}

/**
 * Service for managing email verification tokens.
 * Generates secure tokens, validates them, and coordinates email verification.
 * Uses in-memory cache for storage.
 */
@Injectable()
export class EmailVerificationService {
  private readonly logger = new Logger(EmailVerificationService.name);

  constructor(private readonly cacheService: CacheService) {}

  /**
   * Generates a secure verification token for the given user.
   * The token is stored in cache with a TTL of 24 hours.
   * @param userId - The user's ID
   * @param email - The email address to verify
   * @returns The generated verification token
   */
  async generateVerificationToken(userId: string, email: string): Promise<string> {
    // Generate a cryptographically secure random token (64 characters hex)
    const token = crypto.randomBytes(32).toString('hex');

    // Calculate expiry time (24 hours from now)
    const expiresAt = new Date(Date.now() + CACHE_TTL.VERIFICATION_TOKEN * 1000);

    // Prepare token data for storage
    const tokenData: VerificationTokenData = {
      userId,
      email: email.toLowerCase(),
      expiresAt: expiresAt.toISOString(),
    };

    // Store in cache with TTL
    const key = CACHE_KEYS.VERIFICATION_TOKEN(token);
    const success = await this.cacheService.setWithExpiry(
      key,
      JSON.stringify(tokenData),
      CACHE_TTL.VERIFICATION_TOKEN,
    );

    if (!success) {
      this.logger.error(`Failed to store verification token for user: ${userId}`);
      throw new BadRequestException('Failed to generate verification token. Please try again.');
    }

    this.logger.log(`Email verification token generated for user: ${userId}`);
    this.logger.debug(`Verification token: ${token.substring(0, 8)}... (expires at: ${expiresAt.toISOString()})`);

    return token;
  }

  /**
   * Validates a verification token.
   * Checks if the token exists in cache and has not expired.
   * @param token - The verification token to validate
   * @returns The token data if valid
   * @throws BadRequestException if token is invalid or expired
   */
  async validateVerificationToken(token: string): Promise<VerificationTokenData> {
    const key = CACHE_KEYS.VERIFICATION_TOKEN(token);
    const data = await this.cacheService.get(key);

    if (!data) {
      this.logger.warn(`Invalid verification token attempted: ${token.substring(0, 8)}...`);
      throw new BadRequestException('Invalid or expired verification token');
    }

    const tokenData = safeJsonParse<VerificationTokenData>(data, 'verification token');
    if (!tokenData) {
      this.logger.error(`Corrupt verification token data: ${token.substring(0, 8)}...`);
      throw new BadRequestException('Invalid or expired verification token');
    }

    // Check if token has expired (cache TTL should handle this, but double-check)
    if (new Date() > new Date(tokenData.expiresAt)) {
      // Clean up expired token
      await this.cacheService.del(key);
      this.logger.warn(`Expired verification token attempted for user: ${tokenData.userId}`);
      throw new BadRequestException('Invalid or expired verification token');
    }

    return tokenData;
  }

  /**
   * Invalidates a verification token after successful verification.
   * @param token - The verification token to invalidate
   */
  async invalidateToken(token: string): Promise<void> {
    const key = CACHE_KEYS.VERIFICATION_TOKEN(token);
    const deleted = await this.cacheService.del(key);

    if (deleted > 0) {
      this.logger.debug(`Verification token invalidated: ${token.substring(0, 8)}...`);
    }
  }

  /**
   * Clears all verification tokens.
   * Use with caution - primarily for testing purposes.
   */
  async clearAllTokens(): Promise<void> {
    const pattern = 'auth:verify:*';

    try {
      const keys = await this.cacheService.keys(pattern);
      if (keys.length > 0) {
        for (const key of keys) {
          await this.cacheService.del(key);
        }
        this.logger.warn(`All verification tokens cleared (${keys.length} tokens removed)`);
      } else {
        this.logger.warn('All verification tokens cleared (no tokens to remove)');
      }
    } catch (error) {
      this.logger.error(`Failed to clear verification tokens: ${(error as Error).message}`);
    }
  }
}
