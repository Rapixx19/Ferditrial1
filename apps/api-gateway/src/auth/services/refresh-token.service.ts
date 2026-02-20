import { Injectable, Logger } from '@nestjs/common';
import * as crypto from 'crypto';
import { CacheService } from '../../cache/cache.service.js';
import { CACHE_KEYS, CACHE_TTL } from '../../cache/cache.constants.js';
import { safeJsonParse } from '../../common/utils/safe-json.util.js';

/**
 * Refresh token data stored in cache.
 */
export interface RefreshTokenData {
  /** The token family ID - all rotated tokens share the same family */
  familyId: string;
  /** User ID this token belongs to */
  userId: string;
  /** User email for logging purposes */
  email: string;
  /** Timestamp when the token was created */
  createdAt: number;
  /** Whether this token has been used (rotated) */
  used: boolean;
}

/**
 * Result of refresh token validation and rotation.
 */
export interface RefreshTokenRotationResult {
  /** Whether the validation was successful */
  valid: boolean;
  /** User ID if valid */
  userId?: string;
  /** User email if valid */
  email?: string;
  /** New family ID for the rotated token (same as old if rotation, new if fresh login) */
  familyId?: string;
  /** Error message if invalid */
  error?: string;
  /** Whether a token theft was detected (reuse attack) */
  theftDetected?: boolean;
}

/**
 * Service for managing refresh token rotation.
 *
 * Implements refresh token rotation for enhanced security:
 * - Each refresh token can only be used once
 * - Tokens are part of a "family" - all tokens issued from the same login session
 * - If a used token is presented again, it indicates potential token theft
 * - When theft is detected, the entire token family is invalidated
 *
 * This prevents refresh token replay attacks and limits the damage from token theft.
 */
@Injectable()
export class RefreshTokenService {
  private readonly logger = new Logger(RefreshTokenService.name);

  constructor(private readonly cacheService: CacheService) {}

  /**
   * Hashes a token using SHA256 for secure storage.
   * We store hashes instead of raw tokens to prevent token exposure if cache is compromised.
   * @param token - The refresh token to hash
   * @returns The SHA256 hash of the token
   */
  private hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  /**
   * Creates a new token family ID.
   * Called when a user logs in to start a new token family.
   * @returns A new UUID for the token family
   */
  createTokenFamily(): string {
    return crypto.randomUUID();
  }

  /**
   * Stores a refresh token with its associated data.
   * Called when issuing a new refresh token (login or rotation).
   *
   * @param token - The JWT refresh token
   * @param data - Token metadata (family, user, etc.)
   * @param ttl - TTL in seconds (default: 7 days)
   */
  async storeRefreshToken(
    token: string,
    data: Omit<RefreshTokenData, 'createdAt' | 'used'>,
    ttl: number = CACHE_TTL.REFRESH_TOKEN,
  ): Promise<void> {
    const tokenHash = this.hashToken(token);
    const tokenKey = CACHE_KEYS.REFRESH_TOKEN(tokenHash);
    const familyKey = CACHE_KEYS.REFRESH_TOKEN_FAMILY(data.familyId);

    const tokenData: RefreshTokenData = {
      ...data,
      createdAt: Date.now(),
      used: false,
    };

    // Store the token data
    await this.cacheService.setWithExpiry(tokenKey, JSON.stringify(tokenData), ttl);

    // Add token hash to the family set
    await this.cacheService.sadd(familyKey, tokenHash);
    await this.cacheService.expireSet(familyKey, ttl);

    this.logger.debug(
      `Stored refresh token for user ${data.email} in family ${data.familyId.substring(0, 8)}...`,
    );
  }

  /**
   * Validates a refresh token and performs rotation.
   *
   * This is the core security function:
   * 1. Check if token exists and is valid
   * 2. Check if token has already been used (theft detection)
   * 3. If token was reused, invalidate the entire family
   * 4. Mark the token as used
   * 5. Return the family ID for the new rotated token
   *
   * @param token - The JWT refresh token to validate
   * @returns Validation result with user info and family ID for rotation
   */
  async validateAndRotate(token: string): Promise<RefreshTokenRotationResult> {
    const tokenHash = this.hashToken(token);
    const tokenKey = CACHE_KEYS.REFRESH_TOKEN(tokenHash);
    const usedKey = CACHE_KEYS.REFRESH_TOKEN_USED(tokenHash);

    // Atomically claim this token using setNX. Only the first request to call
    // setNX wins — all concurrent requests with the same token will see false.
    // This prevents the race condition where two requests both pass exists()
    // before either sets the used flag.
    const isFirstUse = await this.cacheService.setNX(usedKey, '1', CACHE_TTL.REFRESH_TOKEN_USED);

    if (!isFirstUse) {
      // Token reuse detected! This is a potential theft attack.
      this.logger.warn(
        `SECURITY: Refresh token reuse detected! Token hash: ${tokenHash.substring(0, 8)}...`,
      );

      // Get the token data to find the family
      const tokenDataStr = await this.cacheService.get(tokenKey);
      if (tokenDataStr) {
        const tokenData = safeJsonParse<RefreshTokenData>(tokenDataStr, 'refresh token for theft detection');
        if (tokenData) {
          // Invalidate the entire token family
          await this.invalidateTokenFamily(tokenData.familyId, 'Token reuse detected');
        }
      }

      return {
        valid: false,
        error: 'Token has already been used. For security, all sessions have been invalidated.',
        theftDetected: true,
      };
    }

    // Get the token data
    const tokenDataStr = await this.cacheService.get(tokenKey);
    if (!tokenDataStr) {
      this.logger.debug(`Refresh token not found: ${tokenHash.substring(0, 8)}...`);
      return {
        valid: false,
        error: 'Invalid or expired refresh token',
      };
    }

    const tokenData = safeJsonParse<RefreshTokenData>(tokenDataStr, 'refresh token validation');
    if (!tokenData) {
      this.logger.error(`Corrupt refresh token data: ${tokenHash.substring(0, 8)}...`);
      return {
        valid: false,
        error: 'Invalid refresh token data',
      };
    }

    // Mark the token data as used
    tokenData.used = true;
    await this.cacheService.set(tokenKey, JSON.stringify(tokenData));

    this.logger.debug(`Refresh token validated and marked as used for user ${tokenData.email}`);

    return {
      valid: true,
      userId: tokenData.userId,
      email: tokenData.email,
      familyId: tokenData.familyId,
    };
  }

  /**
   * Invalidates an entire token family.
   * Called when token theft is detected or when a user logs out from all devices.
   *
   * @param familyId - The token family ID to invalidate
   * @param reason - Reason for invalidation (for logging)
   */
  async invalidateTokenFamily(familyId: string, reason: string): Promise<void> {
    const familyKey = CACHE_KEYS.REFRESH_TOKEN_FAMILY(familyId);

    try {
      // Get all token hashes in the family
      const tokenHashes = await this.cacheService.smembers(familyKey);

      if (tokenHashes.length > 0) {
        // Delete all tokens in the family
        const deletePromises = tokenHashes.map(async (hash) => {
          const tokenKey = CACHE_KEYS.REFRESH_TOKEN(hash);
          await this.cacheService.del(tokenKey);
          // Also mark as used to prevent any race conditions
          const usedKey = CACHE_KEYS.REFRESH_TOKEN_USED(hash);
          await this.cacheService.setWithExpiry(usedKey, '1', CACHE_TTL.REFRESH_TOKEN_USED);
        });

        await Promise.all(deletePromises);
      }

      // Delete the family set
      await this.cacheService.delSet(familyKey);

      this.logger.warn(
        `Token family ${familyId.substring(0, 8)}... invalidated. Reason: ${reason}. ` +
          `${tokenHashes.length} tokens removed.`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to invalidate token family ${familyId.substring(0, 8)}...: ${(error as Error).message}`,
      );
    }
  }

  /**
   * Invalidates a single refresh token.
   * Called on logout to prevent the token from being used.
   *
   * @param token - The refresh token to invalidate
   */
  async invalidateToken(token: string): Promise<void> {
    const tokenHash = this.hashToken(token);
    const tokenKey = CACHE_KEYS.REFRESH_TOKEN(tokenHash);
    const usedKey = CACHE_KEYS.REFRESH_TOKEN_USED(tokenHash);

    // Get token data to remove from family
    const tokenDataStr = await this.cacheService.get(tokenKey);
    if (tokenDataStr) {
      const tokenData = safeJsonParse<RefreshTokenData>(tokenDataStr, 'refresh token invalidation');
      if (tokenData) {
        const familyKey = CACHE_KEYS.REFRESH_TOKEN_FAMILY(tokenData.familyId);
        await this.cacheService.srem(familyKey, tokenHash);
      }
    }

    // Delete the token
    await this.cacheService.del(tokenKey);

    // Mark as used
    await this.cacheService.setWithExpiry(usedKey, '1', CACHE_TTL.REFRESH_TOKEN_USED);

    this.logger.debug(`Refresh token invalidated: ${tokenHash.substring(0, 8)}...`);
  }

  /**
   * Invalidates all refresh tokens for a user.
   * Called when user changes password or requests logout from all devices.
   *
   * Note: This scans cache keys, which can be slow on large datasets.
   * Consider using a user-to-families mapping for production at scale.
   *
   * @param userId - The user ID to invalidate tokens for
   */
  async invalidateAllUserTokens(userId: string): Promise<void> {
    const pattern = 'auth:refresh:family:*';

    try {
      // Scan for all family keys
      const familyKeys = await this.cacheService.keys(pattern);

      for (const familyKey of familyKeys) {
        const tokenHashes = await this.cacheService.smembers(familyKey);

        for (const hash of tokenHashes) {
          const tokenKey = CACHE_KEYS.REFRESH_TOKEN(hash);
          const tokenDataStr = await this.cacheService.get(tokenKey);

          if (tokenDataStr) {
            const tokenData = safeJsonParse<RefreshTokenData>(tokenDataStr, 'refresh token user lookup');
            if (tokenData && tokenData.userId === userId) {
              // Found a token for this user, invalidate the family
              const familyId = familyKey.replace('auth:refresh:family:', '');
              await this.invalidateTokenFamily(familyId, `User ${userId} logout all devices`);
              break; // Move to next family since this one is now invalidated
            }
          }
        }
      }

      this.logger.log(`All refresh tokens invalidated for user ${userId}`);
    } catch (error) {
      this.logger.error(
        `Failed to invalidate all tokens for user ${userId}: ${(error as Error).message}`,
      );
    }
  }
}
