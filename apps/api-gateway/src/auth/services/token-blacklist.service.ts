import { Injectable, Logger } from '@nestjs/common';
import * as crypto from 'crypto';
import { CacheService } from '../../cache/cache.service.js';
import { CACHE_KEYS, CACHE_TTL } from '../../cache/cache.constants.js';

/**
 * Service for managing blacklisted JWT tokens.
 * Tokens are added to the blacklist upon logout to prevent reuse.
 * Uses in-memory cache for storage.
 */
@Injectable()
export class TokenBlacklistService {
  private readonly logger = new Logger(TokenBlacklistService.name);

  constructor(private readonly cacheService: CacheService) {}

  /**
   * Hashes a token using SHA256 for secure storage.
   * We store hashes instead of raw tokens to prevent token exposure if cache is compromised.
   * @param token - The JWT token to hash
   * @returns The SHA256 hash of the token
   */
  private hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  /**
   * Adds a token to the blacklist with an optional TTL.
   * @param token - The JWT token to blacklist
   * @param ttl - Optional TTL in seconds (default: 24 hours)
   */
  async addToBlacklist(token: string, ttl: number = CACHE_TTL.TOKEN_BLACKLIST): Promise<void> {
    const tokenHash = this.hashToken(token);
    const key = CACHE_KEYS.TOKEN_BLACKLIST(tokenHash);

    const success = await this.cacheService.setWithExpiry(key, '1', ttl);

    if (success) {
      this.logger.debug(`Token added to blacklist (hash: ${tokenHash.substring(0, 8)}...)`);
    } else {
      this.logger.warn(`Failed to add token to blacklist (hash: ${tokenHash.substring(0, 8)}...)`);
    }
  }

  /**
   * Checks if a token is blacklisted.
   * @param token - The JWT token to check
   * @returns true if the token is blacklisted, false otherwise
   */
  async isBlacklisted(token: string): Promise<boolean> {
    const tokenHash = this.hashToken(token);
    const key = CACHE_KEYS.TOKEN_BLACKLIST(tokenHash);

    return await this.cacheService.exists(key);
  }

  /**
   * Removes a token from the blacklist.
   * @param token - The JWT token to remove from blacklist
   */
  async removeFromBlacklist(token: string): Promise<void> {
    const tokenHash = this.hashToken(token);
    const key = CACHE_KEYS.TOKEN_BLACKLIST(tokenHash);

    const deleted = await this.cacheService.del(key);

    if (deleted > 0) {
      this.logger.debug(`Token removed from blacklist (hash: ${tokenHash.substring(0, 8)}...)`);
    }
  }

  /**
   * Clears all blacklisted tokens.
   * Use with caution - primarily for testing purposes.
   */
  async clearBlacklist(): Promise<void> {
    const pattern = 'auth:blacklist:*';

    try {
      const keys = await this.cacheService.keys(pattern);
      if (keys.length > 0) {
        for (const key of keys) {
          await this.cacheService.del(key);
        }
        this.logger.warn(`Token blacklist cleared (${keys.length} tokens removed)`);
      } else {
        this.logger.warn('Token blacklist cleared (no tokens to remove)');
      }
    } catch (error) {
      this.logger.error(`Failed to clear blacklist: ${(error as Error).message}`);
    }
  }
}
