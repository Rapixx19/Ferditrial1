/**
 * apps/api-gateway/src/widget/services/widget-token.service.ts
 *
 * Purpose: Widget token signing and verification service
 * Responsibilities:
 *   - Sign widget session tokens with HMAC SHA256
 *   - Verify and decode widget tokens
 *   - Manage token expiration (15-30 minutes)
 *   - Generate unique session IDs
 */

import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import type { WidgetTokenPayload } from '../dto/widget.dto.js';

/** Token expiration time in seconds (20 minutes) */
const TOKEN_EXPIRATION_SECONDS = 20 * 60;

/**
 * Service for creating and verifying widget session tokens.
 * Uses HMAC SHA256 JWT-like tokens for widget authentication.
 */
@Injectable()
export class WidgetTokenService {
  private readonly logger = new Logger(WidgetTokenService.name);
  private readonly widgetSecret: string;

  constructor(private readonly configService: ConfigService) {
    const secret = this.configService.get<string>('WIDGET_SECRET');
    if (!secret) {
      this.logger.error('WIDGET_SECRET environment variable is not set');
      throw new Error('WIDGET_SECRET environment variable is required');
    }

    if (secret.length < 32) {
      this.logger.warn('WIDGET_SECRET is shorter than recommended 32 characters');
    }

    this.widgetSecret = secret;
  }

  /**
   * Generates a unique session ID for widget sessions.
   * @returns A random UUID-like session identifier
   */
  generateSessionId(): string {
    return crypto.randomUUID();
  }

  /**
   * Signs a widget token payload using HMAC SHA256.
   *
   * Token structure: base64(header).base64(payload).base64(signature)
   * Similar to JWT but simpler for our use case.
   *
   * @param tenantId - The tenant ID for the widget session
   * @param sessionId - Unique session identifier
   * @param origin - The origin domain that initialized the widget
   * @returns Signed token string
   */
  signWidgetToken(tenantId: string, sessionId: string, origin: string): string {
    const now = Math.floor(Date.now() / 1000);

    const header = {
      alg: 'HS256',
      typ: 'WGT', // Widget token type
    };

    const payload: WidgetTokenPayload = {
      tenantId,
      sessionId,
      origin,
      iat: now,
      exp: now + TOKEN_EXPIRATION_SECONDS,
    };

    // Encode header and payload
    const encodedHeader = this.base64UrlEncode(JSON.stringify(header));
    const encodedPayload = this.base64UrlEncode(JSON.stringify(payload));

    // Create signature
    const signatureInput = `${encodedHeader}.${encodedPayload}`;
    const signature = this.createSignature(signatureInput);

    const token = `${signatureInput}.${signature}`;

    this.logger.debug(
      `Widget token signed for tenant ${tenantId}, session ${sessionId.substring(0, 8)}...`,
    );

    return token;
  }

  /**
   * Verifies a widget token and returns the payload.
   *
   * @param token - The widget token to verify
   * @returns The decoded payload if valid
   * @throws UnauthorizedException if token is invalid or expired
   */
  verifyWidgetToken(token: string): WidgetTokenPayload {
    if (!token || typeof token !== 'string') {
      throw new UnauthorizedException('Invalid widget token');
    }

    const parts = token.split('.');
    if (parts.length !== 3) {
      throw new UnauthorizedException('Malformed widget token');
    }

    const [encodedHeader, encodedPayload, providedSignature] = parts;

    // Verify signature
    const signatureInput = `${encodedHeader}.${encodedPayload}`;
    const expectedSignature = this.createSignature(signatureInput);

    if (!this.timingSafeEqual(providedSignature, expectedSignature)) {
      this.logger.warn('Widget token signature verification failed');
      throw new UnauthorizedException('Invalid widget token signature');
    }

    // Decode header and verify type
    try {
      const header = JSON.parse(this.base64UrlDecode(encodedHeader));
      if (header.typ !== 'WGT' || header.alg !== 'HS256') {
        throw new UnauthorizedException('Invalid widget token type');
      }
    } catch (error) {
      if (error instanceof UnauthorizedException) throw error;
      throw new UnauthorizedException('Malformed widget token header');
    }

    // Decode payload
    let payload: WidgetTokenPayload;
    try {
      payload = JSON.parse(this.base64UrlDecode(encodedPayload)) as WidgetTokenPayload;
    } catch {
      throw new UnauthorizedException('Malformed widget token payload');
    }

    // Validate required fields
    if (!payload.tenantId || !payload.sessionId || !payload.origin) {
      throw new UnauthorizedException('Incomplete widget token payload');
    }

    // Check expiration
    const now = Math.floor(Date.now() / 1000);
    if (payload.exp && payload.exp < now) {
      this.logger.debug(
        `Widget token expired: exp=${payload.exp}, now=${now}, diff=${now - payload.exp}s`,
      );
      throw new UnauthorizedException('Widget token has expired');
    }

    // Check issued-at is not in the future (clock skew tolerance: 60 seconds)
    if (payload.iat && payload.iat > now + 60) {
      throw new UnauthorizedException('Widget token issued in the future');
    }

    return payload;
  }

  /**
   * Encodes a string to base64url format.
   * Base64url is URL-safe: + becomes -, / becomes _, = padding removed.
   */
  private base64UrlEncode(str: string): string {
    return Buffer.from(str, 'utf8')
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
  }

  /**
   * Decodes a base64url string.
   */
  private base64UrlDecode(str: string): string {
    // Add back padding if needed
    let padded = str.replace(/-/g, '+').replace(/_/g, '/');
    const pad = padded.length % 4;
    if (pad === 2) padded += '==';
    else if (pad === 3) padded += '=';

    return Buffer.from(padded, 'base64').toString('utf8');
  }

  /**
   * Creates an HMAC SHA256 signature.
   */
  private createSignature(input: string): string {
    const hmac = crypto.createHmac('sha256', this.widgetSecret);
    hmac.update(input);
    return hmac.digest('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  /**
   * Performs a timing-safe string comparison to prevent timing attacks.
   */
  private timingSafeEqual(a: string, b: string): boolean {
    if (a.length !== b.length) {
      // Still perform comparison to maintain constant time
      const bufA = Buffer.from(a);
      const bufB = Buffer.from(a); // Compare with self to maintain timing
      crypto.timingSafeEqual(bufA, bufB);
      return false;
    }

    const bufA = Buffer.from(a);
    const bufB = Buffer.from(b);
    return crypto.timingSafeEqual(bufA, bufB);
  }
}
