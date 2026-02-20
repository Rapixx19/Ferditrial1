import 'reflect-metadata';
import { Injectable, NestInterceptor, ExecutionContext, CallHandler, Logger } from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap, catchError } from 'rxjs/operators';
import { Request, Response } from 'express';
import { AuditService } from './audit.service.js';
import { AuditAction, AuditResource, httpMethodToAction, pathToResource } from './dto/audit.dto.js';

/**
 * Extended Request interface to include user data from JWT authentication.
 */
interface AuthenticatedRequest extends Request {
  user?: {
    id?: string;
    sub?: string;
    tenantId?: string | null;
    email?: string;
    role?: string;
  };
}

/**
 * Configuration options for the audit interceptor.
 */
export interface AuditInterceptorOptions {
  /** Skip logging for specific paths (regex patterns) */
  excludePaths?: RegExp[];
  /** Skip logging for specific HTTP methods */
  excludeMethods?: string[];
  /** Log request body (default: true) */
  logRequestBody?: boolean;
  /** Maximum request body size to log in bytes (default: 10KB) */
  maxBodySize?: number;
}

/**
 * Default paths to exclude from audit logging.
 * These are typically high-frequency endpoints that would create too much noise.
 */
const DEFAULT_EXCLUDE_PATHS = [
  /^\/health/i,
  /^\/metrics/i,
  /^\/favicon\.ico/i,
  /^\/api-docs/i,
  /^\/swagger/i,
];

/**
 * NestJS interceptor that automatically logs all API requests to the audit trail.
 *
 * Features:
 * - Captures request/response timing
 * - Extracts user/tenant info from JWT
 * - Sanitizes sensitive data from request bodies
 * - Maps HTTP methods to CRUD actions
 * - Extracts resource types from URL paths
 *
 * @example
 * // Apply globally in main.ts or app.module.ts
 * app.useGlobalInterceptors(new AuditInterceptor(auditService));
 *
 * // Or apply to specific controllers
 * @UseInterceptors(AuditInterceptor)
 * @Controller('users')
 * export class UsersController {}
 */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  private readonly logger = new Logger(AuditInterceptor.name);
  private readonly options: Required<AuditInterceptorOptions>;

  constructor(
    private readonly auditService: AuditService,
    options?: AuditInterceptorOptions,
  ) {
    this.options = {
      excludePaths: options?.excludePaths ?? DEFAULT_EXCLUDE_PATHS,
      excludeMethods: options?.excludeMethods ?? ['OPTIONS'],
      logRequestBody: options?.logRequestBody ?? true,
      maxBodySize: options?.maxBodySize ?? 10240, // 10KB
    };
  }

  /**
   * Intercepts incoming requests and logs them to the audit trail.
   *
   * @param context - The execution context
   * @param next - The next handler in the chain
   * @returns Observable of the response
   */
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const response = context.switchToHttp().getResponse<Response>();

    // Check if this request should be excluded from logging
    if (this.shouldExclude(request)) {
      return next.handle();
    }

    const startTime = Date.now();
    const { action, resource, resourceId } = this.extractRequestInfo(request);

    return next.handle().pipe(
      tap(async () => {
        const durationMs = Date.now() - startTime;

        try {
          await this.auditService.create({
            tenantId: this.extractTenantId(request),
            userId: this.extractUserId(request),
            action,
            resource,
            resourceId,
            requestPath: request.originalUrl || request.url,
            requestMethod: request.method,
            requestBody: this.options.logRequestBody ? this.extractRequestBody(request) : undefined,
            responseStatus: response.statusCode,
            ipAddress: this.extractIpAddress(request),
            userAgent: request.headers['user-agent'] || undefined,
            durationMs,
          });
        } catch (error) {
          // Don't let audit logging failures affect the request
          this.logger.error(`Failed to create audit log: ${(error as Error).message}`);
        }
      }),
      catchError(async (error: Error) => {
        const durationMs = Date.now() - startTime;

        try {
          // Log failed requests with error details
          await this.auditService.create({
            tenantId: this.extractTenantId(request),
            userId: this.extractUserId(request),
            action,
            resource,
            resourceId,
            requestPath: request.originalUrl || request.url,
            requestMethod: request.method,
            requestBody: this.options.logRequestBody ? this.extractRequestBody(request) : undefined,
            responseStatus: this.getErrorStatusCode(error),
            ipAddress: this.extractIpAddress(request),
            userAgent: request.headers['user-agent'] || undefined,
            durationMs,
            errorMessage: error.message,
          });
        } catch (auditError) {
          this.logger.error(`Failed to create audit log: ${(auditError as Error).message}`);
        }

        // Re-throw the original error
        throw error;
      }),
    );
  }

  /**
   * Determines if a request should be excluded from audit logging.
   */
  private shouldExclude(request: Request): boolean {
    const path = request.originalUrl || request.url;
    const method = request.method.toUpperCase();

    // Check excluded methods
    if (this.options.excludeMethods.includes(method)) {
      return true;
    }

    // Check excluded paths
    for (const pattern of this.options.excludePaths) {
      if (pattern.test(path)) {
        return true;
      }
    }

    return false;
  }

  /**
   * Extracts action type, resource type, and resource ID from the request.
   */
  private extractRequestInfo(request: Request): {
    action: AuditAction;
    resource: AuditResource;
    resourceId?: string;
  } {
    const method = request.method;
    const path = request.originalUrl || request.url;

    // Determine action based on HTTP method and path
    let action = httpMethodToAction(method);

    // Override action for specific patterns
    if (path.includes('/login') || path.includes('/auth/login')) {
      action = AuditAction.LOGIN;
    } else if (path.includes('/logout') || path.includes('/auth/logout')) {
      action = AuditAction.LOGOUT;
    } else if (path.includes('/register') || path.includes('/auth/register')) {
      action = AuditAction.REGISTER;
    } else if (path.includes('/password-reset') || path.includes('/forgot-password')) {
      action = AuditAction.PASSWORD_RESET;
    } else if (path.includes('/sync')) {
      action = AuditAction.SYNC;
    } else if (path.includes('/export')) {
      action = AuditAction.EXPORT;
    } else if (path.includes('/import')) {
      action = AuditAction.IMPORT;
    } else if (path.includes('/bulk/create')) {
      action = AuditAction.BULK_CREATE;
    } else if (path.includes('/bulk/update')) {
      action = AuditAction.BULK_UPDATE;
    } else if (path.includes('/bulk/delete')) {
      action = AuditAction.BULK_DELETE;
    }

    // Determine resource type
    const resource = pathToResource(path);

    // Extract resource ID from path parameters
    const resourceId = this.extractResourceId(request);

    return { action, resource, resourceId };
  }

  /**
   * Extracts the resource ID from request parameters.
   */
  private extractResourceId(request: Request): string | undefined {
    // Check common parameter names for resource IDs
    const params = request.params as Record<string, string>;
    const idParams = ['id', 'customerId', 'appointmentId', 'userId', 'staffId', 'serviceId'];

    for (const param of idParams) {
      if (params[param] && this.isUuid(params[param])) {
        return params[param];
      }
    }

    return undefined;
  }

  /**
   * Extracts user ID from the authenticated request.
   */
  private extractUserId(request: AuthenticatedRequest): string | undefined {
    // User data is typically set by JWT strategy
    if (request.user) {
      return request.user.id || request.user.sub;
    }
    return undefined;
  }

  /**
   * Extracts tenant ID from the request.
   * Checks route params first, then JWT payload.
   */
  private extractTenantId(request: AuthenticatedRequest): string | undefined {
    // Check route parameters
    const params = request.params as Record<string, string>;
    if (params.tenantId && this.isUuid(params.tenantId)) {
      return params.tenantId;
    }

    // Check JWT payload
    if (request.user?.tenantId) {
      return request.user.tenantId;
    }

    return undefined;
  }

  /**
   * Extracts and truncates the request body for logging.
   */
  private extractRequestBody(request: Request): Record<string, unknown> | undefined {
    if (!request.body || typeof request.body !== 'object') {
      return undefined;
    }

    // Check body size
    const bodyString = JSON.stringify(request.body);
    if (bodyString.length > this.options.maxBodySize) {
      return {
        _truncated: true,
        _originalSize: bodyString.length,
        _message: `Request body exceeded max size (${this.options.maxBodySize} bytes)`,
      };
    }

    return request.body as Record<string, unknown>;
  }

  /**
   * Extracts the client IP address from the request.
   * Handles proxy headers for accurate IP detection.
   */
  private extractIpAddress(request: Request): string {
    // Check for forwarded headers (when behind a proxy)
    const forwardedFor = request.headers['x-forwarded-for'];
    if (forwardedFor) {
      const ips = (Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor).split(',');
      return ips[0].trim();
    }

    // Check other common proxy headers
    const realIp = request.headers['x-real-ip'];
    if (realIp) {
      return Array.isArray(realIp) ? realIp[0] : realIp;
    }

    // Fall back to socket address
    return request.ip || request.socket?.remoteAddress || 'unknown';
  }

  /**
   * Extracts error status code from an error object.
   */
  private getErrorStatusCode(error: Error & { status?: number; statusCode?: number }): number {
    return error.status || error.statusCode || 500;
  }

  /**
   * Validates if a string is a valid UUID.
   */
  private isUuid(str: string): boolean {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    return uuidRegex.test(str);
  }
}
