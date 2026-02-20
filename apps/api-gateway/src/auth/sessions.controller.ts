import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import {
  SessionManagementService,
  SessionResponse,
} from './services/session-management.service.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { CurrentUser } from './decorators/current-user.decorator.js';

interface AuthenticatedUser {
  id: string;
  tenantId: string;
  role: string;
  sessionId?: string;
}

/**
 * Controller for managing user sessions.
 * Allows users to view and revoke their active sessions.
 */
@Controller('sessions')
@UseGuards(JwtAuthGuard)
export class SessionsController {
  constructor(
    private readonly sessionManagementService: SessionManagementService,
  ) {}

  /**
   * Get all active sessions for the current user
   */
  @Get()
  async getSessions(
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request,
  ): Promise<{ sessions: SessionResponse[]; total: number }> {
    // Get session ID from request (could be stored in token or header)
    const currentSessionId = this.extractSessionId(req);
    const sessions = await this.sessionManagementService.getUserSessions(
      user.id,
      currentSessionId,
    );

    return {
      sessions,
      total: sessions.length,
    };
  }

  /**
   * Revoke a specific session
   */
  @Delete(':sessionId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async revokeSession(
    @Param('sessionId') sessionId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<void> {
    await this.sessionManagementService.revokeSession(sessionId, user.id);
  }

  /**
   * Revoke all sessions except the current one
   */
  @Post('revoke-others')
  @HttpCode(HttpStatus.OK)
  async revokeOtherSessions(
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request,
  ): Promise<{ revokedCount: number }> {
    const currentSessionId = this.extractSessionId(req);
    const revokedCount =
      await this.sessionManagementService.revokeAllOtherSessions(
        user.id,
        currentSessionId || '',
      );

    return { revokedCount };
  }

  /**
   * Revoke all sessions (logout everywhere)
   */
  @Post('revoke-all')
  @HttpCode(HttpStatus.OK)
  async revokeAllSessions(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ revokedCount: number }> {
    const revokedCount = await this.sessionManagementService.revokeAllSessions(
      user.id,
    );

    return { revokedCount };
  }

  /**
   * Extract session ID from request
   */
  private extractSessionId(req: Request): string | undefined {
    // Session ID could be in JWT payload, header, or cookie
    // Check header first
    const sessionHeader = req.headers['x-session-id'];
    if (typeof sessionHeader === 'string') {
      return sessionHeader;
    }

    // Check user object (if included in JWT)
    const user = req.user as AuthenticatedUser | undefined;
    return user?.sessionId;
  }
}
