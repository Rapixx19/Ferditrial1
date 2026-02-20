import { Injectable, Logger } from '@nestjs/common';
import { CacheService } from '../../cache/cache.service.js';
import { CACHE_KEYS } from '../../cache/cache.constants.js';

/**
 * Account lockout configuration
 */
export interface LockoutConfig {
  /** Maximum failed attempts before lockout (default: 5) */
  maxAttempts: number;
  /** Lockout duration in seconds (default: 15 minutes) */
  lockoutDuration: number;
  /** Window for counting attempts in seconds (default: 15 minutes) */
  attemptWindow: number;
}

/**
 * Account lockout status
 */
export interface LockoutStatus {
  isLocked: boolean;
  failedAttempts: number;
  remainingAttempts: number;
  lockoutExpiresAt?: Date;
  lockoutRemainingSeconds?: number;
}

const DEFAULT_CONFIG: LockoutConfig = {
  maxAttempts: 5,
  lockoutDuration: 15 * 60, // 15 minutes
  attemptWindow: 15 * 60, // 15 minutes
};

/**
 * Service for managing account lockout after failed login attempts.
 * Provides brute-force protection by temporarily locking accounts
 * after multiple failed authentication attempts.
 */
@Injectable()
export class AccountLockoutService {
  private readonly logger = new Logger(AccountLockoutService.name);
  private readonly config: LockoutConfig;

  constructor(private readonly cacheService: CacheService) {
    this.config = DEFAULT_CONFIG;
  }

  /**
   * Check if an account is currently locked.
   * @param identifier - User ID or email to check
   * @returns Lockout status including remaining time if locked
   */
  async isLocked(identifier: string): Promise<LockoutStatus> {
    const lockoutKey = CACHE_KEYS.ACCOUNT_LOCKOUT(identifier);
    const attemptsKey = CACHE_KEYS.LOGIN_ATTEMPTS(identifier);

    // Check if account is locked
    const lockoutData = await this.cacheService.get(lockoutKey);
    if (lockoutData) {
      const ttl = await this.cacheService.ttl(lockoutKey);
      const expiresAt = new Date(Date.now() + ttl * 1000);

      this.logger.debug(`Account ${identifier} is locked until ${expiresAt.toISOString()}`);

      return {
        isLocked: true,
        failedAttempts: this.config.maxAttempts,
        remainingAttempts: 0,
        lockoutExpiresAt: expiresAt,
        lockoutRemainingSeconds: ttl > 0 ? ttl : 0,
      };
    }

    // Get current failed attempts
    const attemptsStr = await this.cacheService.get(attemptsKey);
    const failedAttempts = attemptsStr ? parseInt(attemptsStr, 10) : 0;

    return {
      isLocked: false,
      failedAttempts,
      remainingAttempts: Math.max(0, this.config.maxAttempts - failedAttempts),
    };
  }

  /**
   * Record a failed login attempt.
   * May trigger account lockout if threshold is reached.
   * @param identifier - User ID or email
   * @returns Updated lockout status
   */
  async recordFailedAttempt(identifier: string): Promise<LockoutStatus> {
    const lockoutKey = CACHE_KEYS.ACCOUNT_LOCKOUT(identifier);
    const attemptsKey = CACHE_KEYS.LOGIN_ATTEMPTS(identifier);

    // Check if already locked
    const currentStatus = await this.isLocked(identifier);
    if (currentStatus.isLocked) {
      return currentStatus;
    }

    // Increment failed attempts atomically
    const newCount = await this.cacheService.incr(attemptsKey);

    // Set expiry on first attempt
    if (newCount === 1) {
      await this.cacheService.expire(attemptsKey, this.config.attemptWindow);
    }

    this.logger.debug(
      `Failed login attempt ${newCount}/${this.config.maxAttempts} for ${identifier}`,
    );

    // Check if we should lock the account
    if (newCount >= this.config.maxAttempts) {
      // Lock the account
      await this.cacheService.set(lockoutKey, 'locked', this.config.lockoutDuration);
      // Clear the attempts counter
      await this.cacheService.del(attemptsKey);

      const expiresAt = new Date(Date.now() + this.config.lockoutDuration * 1000);

      this.logger.warn(
        `Account ${identifier} locked for ${this.config.lockoutDuration} seconds after ${newCount} failed attempts`,
      );

      return {
        isLocked: true,
        failedAttempts: newCount,
        remainingAttempts: 0,
        lockoutExpiresAt: expiresAt,
        lockoutRemainingSeconds: this.config.lockoutDuration,
      };
    }

    return {
      isLocked: false,
      failedAttempts: newCount,
      remainingAttempts: this.config.maxAttempts - newCount,
    };
  }

  /**
   * Reset failed attempts on successful login.
   * @param identifier - User ID or email
   */
  async resetAttempts(identifier: string): Promise<void> {
    const attemptsKey = CACHE_KEYS.LOGIN_ATTEMPTS(identifier);
    await this.cacheService.del(attemptsKey);
    this.logger.debug(`Reset failed attempts for ${identifier}`);
  }

  /**
   * Manually unlock an account (admin action).
   * @param identifier - User ID or email to unlock
   */
  async unlockAccount(identifier: string): Promise<void> {
    const lockoutKey = CACHE_KEYS.ACCOUNT_LOCKOUT(identifier);
    const attemptsKey = CACHE_KEYS.LOGIN_ATTEMPTS(identifier);

    await this.cacheService.del(lockoutKey);
    await this.cacheService.del(attemptsKey);

    this.logger.log(`Account ${identifier} manually unlocked`);
  }

  /**
   * Get the current lockout configuration.
   * @returns Current lockout configuration
   */
  getConfig(): LockoutConfig {
    return { ...this.config };
  }
}
