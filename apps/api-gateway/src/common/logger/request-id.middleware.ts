import { Injectable, NestMiddleware } from '@nestjs/common';
import type { Request, Response, NextFunction } from 'express';
import { randomUUID } from 'crypto';

// Extend Express Request to include our custom properties
declare module 'express' {
  interface Request {
    requestId?: string;
    tenantId?: string;
    userId?: string;
  }
}

/**
 * Middleware to add request ID to all incoming requests.
 * Creates a new UUID if X-Request-ID header is not present.
 * Adds the request ID to the response headers for tracing.
 */
@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction): void {
    // Use existing X-Request-ID header or generate a new one
    const requestId = (req.headers['x-request-id'] as string) || randomUUID();

    // Attach to request object for use in logging
    req.requestId = requestId;

    // Add to response headers for client-side tracing
    res.setHeader('X-Request-ID', requestId);

    next();
  }
}

/**
 * Header name for request ID
 */
export const REQUEST_ID_HEADER = 'X-Request-ID';
