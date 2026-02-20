import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import * as crypto from 'crypto';
import { CacheService } from '../../cache/cache.service.js';
import { CACHE_KEYS, CACHE_TTL } from '../../cache/cache.constants.js';
import { safeJsonParse } from '../../common/utils/safe-json.util.js';

/**
 * Interface for storing password reset token data.
 */
interface ResetTokenData {
  email: string;
  expiresAt: string; // ISO date string for JSON serialization
}

/**
 * Service for managing password reset tokens and flow.
 * Generates secure tokens, validates them, and coordinates password resets.
 * Uses in-memory cache for storage.
 */
@Injectable()
export class PasswordResetService {
  private readonly logger = new Logger(PasswordResetService.name);

  constructor(private readonly cacheService: CacheService) {}

  /**
   * Generates a secure reset token for the given email.
   * The token is stored in cache with a TTL of 1 hour.
   * @param email - The email address requesting password reset
   * @returns The generated reset token
   */
  async generateResetToken(email: string): Promise<string> {
    // Generate a cryptographically secure random token
    const token = crypto.randomBytes(32).toString('hex');

    // Calculate expiry time (1 hour from now)
    const expiresAt = new Date(Date.now() + CACHE_TTL.RESET_TOKEN * 1000);

    // Prepare token data for storage
    const tokenData: ResetTokenData = {
      email: email.toLowerCase(),
      expiresAt: expiresAt.toISOString(),
    };

    // Store in cache with TTL
    const key = CACHE_KEYS.RESET_TOKEN(token);
    const success = await this.cacheService.setWithExpiry(
      key,
      JSON.stringify(tokenData),
      CACHE_TTL.RESET_TOKEN,
    );

    if (!success) {
      this.logger.error(`Failed to store reset token for email: ${email}`);
      throw new BadRequestException('Failed to generate reset token. Please try again.');
    }

    // Log token generation (in production, this triggers email sending)
    // SECURITY: Only log masked token prefix, never the full token
    this.logger.log(`Password reset token generated for email: ${email}`);
    this.logger.debug(`Reset token prefix: ${token.substring(0, 8)}... (expires at: ${expiresAt.toISOString()})`);

    return token;
  }

  /**
   * Validates a reset token.
   * Checks if the token exists in cache and has not expired.
   * @param token - The reset token to validate
   * @returns The token data if valid
   * @throws BadRequestException if token is invalid or expired
   */
  async validateResetToken(token: string): Promise<ResetTokenData> {
    const key = CACHE_KEYS.RESET_TOKEN(token);
    const data = await this.cacheService.get(key);

    if (!data) {
      this.logger.warn(`Invalid password reset token attempted: ${token.substring(0, 8)}...`);
      throw new BadRequestException('Invalid or expired reset token');
    }

    const tokenData = safeJsonParse<ResetTokenData>(data, 'password reset token');
    if (!tokenData) {
      this.logger.error(`Corrupt password reset token data: ${token.substring(0, 8)}...`);
      throw new BadRequestException('Invalid or expired reset token');
    }

    // Check if token has expired (cache TTL should handle this, but double-check)
    if (new Date() > new Date(tokenData.expiresAt)) {
      // Clean up expired token
      await this.cacheService.del(key);
      this.logger.warn(`Expired password reset token attempted for email: ${tokenData.email}`);
      throw new BadRequestException('Invalid or expired reset token');
    }

    return tokenData;
  }

  /**
   * Gets the email associated with a reset token.
   * This is used during the password reset process.
   * @param token - The reset token
   * @returns The email address associated with the token
   * @throws BadRequestException if token is invalid or expired
   */
  async getEmailFromToken(token: string): Promise<string> {
    const tokenData = await this.validateResetToken(token);
    return tokenData.email;
  }

  /**
   * Invalidates a reset token after successful password reset.
   * @param token - The reset token to invalidate
   */
  async invalidateToken(token: string): Promise<void> {
    const key = CACHE_KEYS.RESET_TOKEN(token);
    const deleted = await this.cacheService.del(key);

    if (deleted > 0) {
      this.logger.debug(`Reset token invalidated: ${token.substring(0, 8)}...`);
    }
  }

  /**
   * Clears all reset tokens.
   * Use with caution - primarily for testing purposes.
   */
  async clearAllTokens(): Promise<void> {
    const pattern = 'auth:reset:*';

    try {
      const keys = await this.cacheService.keys(pattern);
      if (keys.length > 0) {
        for (const key of keys) {
          await this.cacheService.del(key);
        }
        this.logger.warn(`All password reset tokens cleared (${keys.length} tokens removed)`);
      } else {
        this.logger.warn('All password reset tokens cleared (no tokens to remove)');
      }
    } catch (error) {
      this.logger.error(`Failed to clear reset tokens: ${(error as Error).message}`);
    }
  }
}
