import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CacheService } from '../../cache/cache.service.js';
import { generateSecureSessionId } from '../../common/utils/secure-random.js';

/**
 * Session information stored in Redis
 */
export interface SessionInfo {
  id: string;
  userId: string;
  tenantId: string;
  deviceInfo: string;
  ipAddress: string;
  userAgent: string;
  createdAt: Date;
  lastActivityAt: Date;
  expiresAt: Date;
}

/**
 * Session response for API
 */
export interface SessionResponse {
  id: string;
  deviceInfo: string;
  ipAddress: string;
  location?: string;
  createdAt: Date;
  lastActivityAt: Date;
  isCurrent: boolean;
}

/**
 * Service for managing user sessions.
 * Sessions are stored in Redis with automatic expiration.
 */
@Injectable()
export class SessionManagementService {
  private readonly logger = new Logger(SessionManagementService.name);
  private readonly SESSION_PREFIX = 'session:';
  private readonly USER_SESSIONS_PREFIX = 'user_sessions:';
  private readonly DEFAULT_SESSION_TTL_DAYS = 30;

  constructor(
    private readonly cacheService: CacheService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Create a new session
   */
  async createSession(params: {
    userId: string;
    tenantId: string;
    deviceInfo: string;
    ipAddress: string;
    userAgent: string;
  }): Promise<SessionInfo> {
    const sessionId = this.generateSessionId();
    const now = new Date();
    const ttlDays =
      this.configService.get<number>('SESSION_TTL_DAYS') ||
      this.DEFAULT_SESSION_TTL_DAYS;
    const expiresAt = new Date(now.getTime() + ttlDays * 24 * 60 * 60 * 1000);

    const session: SessionInfo = {
      id: sessionId,
      userId: params.userId,
      tenantId: params.tenantId,
      deviceInfo: params.deviceInfo,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
      createdAt: now,
      lastActivityAt: now,
      expiresAt,
    };

    // Store session data (TTL in seconds)
    await this.cacheService.set(
      `${this.SESSION_PREFIX}${sessionId}`,
      JSON.stringify(session),
      ttlDays * 24 * 60 * 60,
    );

    // Add to user's session list
    await this.addToUserSessions(params.userId, sessionId);

    this.logger.log(
      `Session created: ${sessionId} for user ${params.userId}`,
    );

    return session;
  }

  /**
   * Get session by ID
   */
  async getSession(sessionId: string): Promise<SessionInfo | null> {
    const data = await this.cacheService.get(
      `${this.SESSION_PREFIX}${sessionId}`,
    );

    if (!data) {
      return null;
    }

    return JSON.parse(data) as SessionInfo;
  }

  /**
   * Update session activity timestamp
   */
  async updateActivity(sessionId: string): Promise<void> {
    const session = await this.getSession(sessionId);
    if (!session) {
      return;
    }

    session.lastActivityAt = new Date();

    const ttlSeconds = Math.floor((session.expiresAt.getTime() - Date.now()) / 1000);
    if (ttlSeconds > 0) {
      await this.cacheService.set(
        `${this.SESSION_PREFIX}${sessionId}`,
        JSON.stringify(session),
        ttlSeconds,
      );
    }
  }

  /**
   * Get all sessions for a user
   */
  async getUserSessions(
    userId: string,
    currentSessionId?: string,
  ): Promise<SessionResponse[]> {
    const sessionIds = await this.getUserSessionIds(userId);
    const sessions: SessionResponse[] = [];

    for (const sessionId of sessionIds) {
      const session = await this.getSession(sessionId);
      if (session) {
        sessions.push({
          id: session.id,
          deviceInfo: session.deviceInfo,
          ipAddress: this.maskIpAddress(session.ipAddress),
          createdAt: session.createdAt,
          lastActivityAt: session.lastActivityAt,
          isCurrent: session.id === currentSessionId,
        });
      }
    }

    // Sort by last activity (most recent first)
    return sessions.sort(
      (a, b) =>
        new Date(b.lastActivityAt).getTime() -
        new Date(a.lastActivityAt).getTime(),
    );
  }

  /**
   * Revoke a specific session
   */
  async revokeSession(sessionId: string, userId: string): Promise<boolean> {
    const session = await this.getSession(sessionId);

    if (!session || session.userId !== userId) {
      return false;
    }

    // Remove session data
    await this.cacheService.del(`${this.SESSION_PREFIX}${sessionId}`);

    // Remove from user's session list
    await this.removeFromUserSessions(userId, sessionId);

    this.logger.log(`Session revoked: ${sessionId} for user ${userId}`);

    return true;
  }

  /**
   * Revoke all sessions for a user except the current one
   */
  async revokeAllOtherSessions(
    userId: string,
    currentSessionId: string,
  ): Promise<number> {
    const sessionIds = await this.getUserSessionIds(userId);
    let revokedCount = 0;

    for (const sessionId of sessionIds) {
      if (sessionId !== currentSessionId) {
        await this.cacheService.del(`${this.SESSION_PREFIX}${sessionId}`);
        revokedCount++;
      }
    }

    // Update user's session list to only include current session
    await this.cacheService.set(
      `${this.USER_SESSIONS_PREFIX}${userId}`,
      JSON.stringify([currentSessionId]),
    );

    this.logger.log(
      `Revoked ${revokedCount} sessions for user ${userId}`,
    );

    return revokedCount;
  }

  /**
   * Revoke all sessions for a user (used on password change, etc.)
   */
  async revokeAllSessions(userId: string): Promise<number> {
    const sessionIds = await this.getUserSessionIds(userId);

    for (const sessionId of sessionIds) {
      await this.cacheService.del(`${this.SESSION_PREFIX}${sessionId}`);
    }

    await this.cacheService.del(`${this.USER_SESSIONS_PREFIX}${userId}`);

    this.logger.log(
      `Revoked all ${sessionIds.length} sessions for user ${userId}`,
    );

    return sessionIds.length;
  }

  /**
   * Generate a unique session ID using cryptographically secure random
   */
  private generateSessionId(): string {
    return generateSecureSessionId();
  }

  /**
   * Get all session IDs for a user
   */
  private async getUserSessionIds(userId: string): Promise<string[]> {
    const data = await this.cacheService.get(
      `${this.USER_SESSIONS_PREFIX}${userId}`,
    );

    if (!data) {
      return [];
    }

    return JSON.parse(data) as string[];
  }

  /**
   * Add session to user's session list
   */
  private async addToUserSessions(
    userId: string,
    sessionId: string,
  ): Promise<void> {
    const sessionIds = await this.getUserSessionIds(userId);
    sessionIds.push(sessionId);

    await this.cacheService.set(
      `${this.USER_SESSIONS_PREFIX}${userId}`,
      JSON.stringify(sessionIds),
    );
  }

  /**
   * Remove session from user's session list
   */
  private async removeFromUserSessions(
    userId: string,
    sessionId: string,
  ): Promise<void> {
    const sessionIds = await this.getUserSessionIds(userId);
    const filtered = sessionIds.filter((id) => id !== sessionId);

    await this.cacheService.set(
      `${this.USER_SESSIONS_PREFIX}${userId}`,
      JSON.stringify(filtered),
    );
  }

  /**
   * Mask IP address for privacy (show only first two octets)
   */
  private maskIpAddress(ip: string): string {
    const parts = ip.split('.');
    if (parts.length === 4) {
      return `${parts[0]}.${parts[1]}.*.*`;
    }
    // For IPv6, just show first half
    const ipv6Parts = ip.split(':');
    if (ipv6Parts.length > 4) {
      return `${ipv6Parts.slice(0, 4).join(':')}:****`;
    }
    return ip;
  }
}
