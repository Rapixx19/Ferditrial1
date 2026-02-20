import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
  Inject,
  Optional,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { SentryService } from '../sentry/sentry.service.js';
import { generateSecureRequestId } from '../utils/secure-random.js';

export interface StandardErrorResponse {
  statusCode: number;
  errorCode: string;
  message: string;
  details?: unknown;
  timestamp: string;
  path: string;
  requestId?: string;
  sentryEventId?: string;
}

// Error codes for client handling
export const ErrorCodes = {
  // Authentication errors (1xxx)
  AUTH_INVALID_CREDENTIALS: 'AUTH_1001',
  AUTH_TOKEN_EXPIRED: 'AUTH_1002',
  AUTH_TOKEN_INVALID: 'AUTH_1003',
  AUTH_UNAUTHORIZED: 'AUTH_1004',

  // Validation errors (2xxx)
  VALIDATION_FAILED: 'VAL_2001',
  INVALID_INPUT: 'VAL_2002',
  MISSING_REQUIRED_FIELD: 'VAL_2003',

  // Resource errors (3xxx)
  RESOURCE_NOT_FOUND: 'RES_3001',
  RESOURCE_ALREADY_EXISTS: 'RES_3002',
  RESOURCE_CONFLICT: 'RES_3003',

  // Business logic errors (4xxx)
  APPOINTMENT_CONFLICT: 'BUS_4001',
  APPOINTMENT_PAST_DATE: 'BUS_4002',
  CUSTOMER_INACTIVE: 'BUS_4003',
  TENANT_INACTIVE: 'BUS_4004',
  SERVICE_UNAVAILABLE: 'BUS_4005',

  // External service errors (5xxx)
  TWILIO_ERROR: 'EXT_5001',
  VAPI_ERROR: 'EXT_5002',
  N8N_ERROR: 'EXT_5003',
  DATABASE_ERROR: 'EXT_5004',

  // Rate limiting (6xxx)
  RATE_LIMIT_EXCEEDED: 'RATE_6001',

  // AI service errors (7xxx)
  AI_SERVICE_ERROR: 'AI_7001',
  AI_TIMEOUT: 'AI_7002',

  // Tenant errors (8xxx)
  TENANT_REQUIRED: 'TEN_8001',

  // Generic errors (9xxx)
  INTERNAL_ERROR: 'ERR_9001',
  EXTERNAL_SERVICE_ERROR: 'EXT_9002',
  CONFIGURATION_ERROR: 'CFG_9003',
  UNKNOWN_ERROR: 'ERR_9999',
} as const;

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  constructor(
    @Optional() @Inject(SentryService) private readonly sentry?: SentryService,
  ) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'An unexpected error occurred';
    let errorCode: string = ErrorCodes.UNKNOWN_ERROR;
    let details: Record<string, unknown> | undefined = undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exceptionResponse = exception.getResponse();

      if (typeof exceptionResponse === 'string') {
        message = exceptionResponse;
        errorCode = this.getErrorCodeFromStatus(status);
      } else if (typeof exceptionResponse === 'object' && exceptionResponse !== null) {
        const responseObj = exceptionResponse as Record<string, unknown>;
        message = (responseObj['message'] as string) || message;
        if (responseObj['details'] || responseObj['errors']) {
          details = (responseObj['details'] || responseObj['errors']) as Record<string, unknown>;
        }
        errorCode = (responseObj['errorCode'] as string) || this.getErrorCodeFromStatus(status);
      }
    } else if (exception instanceof Error) {
      message = exception.message;

      // Log the full error for debugging
      this.logger.error(`Unhandled exception: ${exception.message}`, exception.stack);
    }

    // Generate request ID for tracking (using cryptographically secure random)
    const requestId =
      (request.headers['x-request-id'] as string) ||
      generateSecureRequestId();

    // Report to Sentry for server errors (5xx) and unhandled exceptions
    let sentryEventId: string | undefined;
    if (status >= 500 && this.sentry?.isEnabled()) {
      // Extract user info from request if available
      const user = (request as Request & { user?: { id?: string; email?: string; tenantId?: string } }).user;

      sentryEventId = this.sentry.captureException(exception, {
        user: user ? {
          id: user.id,
          email: user.email,
          tenantId: user.tenantId,
        } : undefined,
        tags: {
          errorCode,
          requestId,
          method: request.method,
          path: request.path,
        },
        extra: {
          url: request.url,
          query: request.query,
          headers: {
            'user-agent': request.headers['user-agent'],
            'content-type': request.headers['content-type'],
          },
        },
      });
    }

    const errorResponse: StandardErrorResponse = {
      statusCode: status,
      errorCode,
      message,
      ...(details && { details }),
      timestamp: new Date().toISOString(),
      path: request.url,
      requestId,
      ...(sentryEventId && { sentryEventId }),
    };

    // Log error with context
    this.logger.warn(
      `[${requestId}] ${request.method} ${request.url} - ${status} ${errorCode}: ${message}${sentryEventId ? ` (Sentry: ${sentryEventId})` : ''}`,
    );

    response.status(status).json(errorResponse);
  }

  private getErrorCodeFromStatus(status: number): string {
    switch (status) {
      case HttpStatus.UNAUTHORIZED:
        return ErrorCodes.AUTH_UNAUTHORIZED;
      case HttpStatus.FORBIDDEN:
        return ErrorCodes.AUTH_UNAUTHORIZED;
      case HttpStatus.NOT_FOUND:
        return ErrorCodes.RESOURCE_NOT_FOUND;
      case HttpStatus.CONFLICT:
        return ErrorCodes.RESOURCE_CONFLICT;
      case HttpStatus.BAD_REQUEST:
        return ErrorCodes.VALIDATION_FAILED;
      case HttpStatus.UNPROCESSABLE_ENTITY:
        return ErrorCodes.INVALID_INPUT;
      case HttpStatus.TOO_MANY_REQUESTS:
        return ErrorCodes.RATE_LIMIT_EXCEEDED;
      case HttpStatus.INTERNAL_SERVER_ERROR:
        return ErrorCodes.INTERNAL_ERROR;
      default:
        return ErrorCodes.UNKNOWN_ERROR;
    }
  }
}
