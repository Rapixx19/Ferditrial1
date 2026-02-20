/**
 * apps/api-gateway/src/widget/guards/widget-auth.guard.ts
 *
 * Purpose: Guard for protecting widget endpoints
 * Responsibilities:
 *   - Verify widget session tokens
 *   - Validate origin matches token origin
 *   - Attach session context to request
 */

import { Injectable, CanActivate, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import { WidgetTokenService } from '../services/widget-token.service.js';
import type { WidgetTokenPayload } from '../dto/widget.dto.js';

/**
 * Extended request interface with widget session data
 */
export interface WidgetRequest extends Request {
  widgetSession?: WidgetTokenPayload;
}

/**
 * Guard that validates widget session tokens.
 * Use this on widget endpoints that require an initialized session.
 *
 * The token can be provided via:
 * - Authorization header: "Bearer <token>"
 * - X-Widget-Token header: "<token>"
 */
@Injectable()
export class WidgetAuthGuard implements CanActivate {
  constructor(private readonly widgetTokenService: WidgetTokenService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<WidgetRequest>();

    // Extract token from headers
    const token = this.extractToken(request);
    if (!token) {
      throw new UnauthorizedException('Widget session token is required');
    }

    // Verify the token
    const payload = this.widgetTokenService.verifyWidgetToken(token);

    // Validate origin matches (prevent token theft)
    const requestOrigin = request.headers.origin || request.headers.referer;
    if (requestOrigin) {
      const originMatches = this.validateOriginMatch(payload.origin, requestOrigin);
      if (!originMatches) {
        throw new UnauthorizedException('Widget token origin mismatch');
      }
    }

    // Attach session to request
    request.widgetSession = payload;

    return true;
  }

  /**
   * Extracts the widget token from request headers.
   */
  private extractToken(request: Request): string | null {
    // Check Authorization header first
    const authHeader = request.headers.authorization;
    if (authHeader?.startsWith('Bearer ')) {
      return authHeader.slice(7);
    }

    // Check X-Widget-Token header
    const widgetTokenHeader = request.headers['x-widget-token'];
    if (typeof widgetTokenHeader === 'string') {
      return widgetTokenHeader;
    }

    return null;
  }

  /**
   * Validates that the request origin matches the token origin.
   * Allows for some flexibility (e.g., with/without port).
   */
  private validateOriginMatch(tokenOrigin: string, requestOrigin: string): boolean {
    try {
      const tokenUrl = new URL(tokenOrigin);
      const requestUrl = new URL(requestOrigin);

      // Compare hostnames (case-insensitive)
      return tokenUrl.hostname.toLowerCase() === requestUrl.hostname.toLowerCase();
    } catch {
      // If parsing fails, do strict comparison
      return tokenOrigin === requestOrigin;
    }
  }
}
