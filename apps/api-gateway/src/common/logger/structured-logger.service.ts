import { Injectable, LoggerService, ConsoleLogger, Scope } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * Log levels supported by the structured logger
 */
export type LogLevel = 'error' | 'warn' | 'log' | 'debug' | 'verbose';

/**
 * Structured log entry format
 */
export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  context?: string;
  message: string;
  requestId?: string;
  tenantId?: string;
  userId?: string;
  error?: {
    name: string;
    message: string;
    stack?: string;
  };
  metadata?: Record<string, unknown>;
  service: string;
  environment: string;
}

/**
 * Context data for request-scoped logging
 */
export interface LogContext {
  requestId?: string;
  tenantId?: string;
  userId?: string;
}

/**
 * Structured JSON Logger Service
 *
 * Provides structured logging with:
 * - JSON format in production for log aggregation (ELK, CloudWatch, etc.)
 * - Pretty-printed output in development for readability
 * - Request ID, tenant ID, and user ID propagation
 * - Consistent log entry structure
 */
@Injectable({ scope: Scope.TRANSIENT })
export class StructuredLoggerService extends ConsoleLogger implements LoggerService {
  private isProduction: boolean;
  private useJson: boolean;
  private serviceName: string;
  private environment: string;
  private requestContext: LogContext = {};

  constructor(private readonly configService: ConfigService) {
    super();
    this.isProduction = this.configService.get<string>('NODE_ENV') === 'production';
    this.useJson = this.configService.get<string>('LOG_FORMAT', this.isProduction ? 'json' : 'pretty') === 'json';
    this.serviceName = this.configService.get<string>('SERVICE_NAME', 'api-gateway');
    this.environment = this.configService.get<string>('NODE_ENV', 'development');
  }

  /**
   * Set request context for log enrichment
   */
  setRequestContext(context: LogContext): void {
    this.requestContext = { ...context };
  }

  /**
   * Clear request context
   */
  clearRequestContext(): void {
    this.requestContext = {};
  }

  /**
   * Create a structured log entry
   */
  private createLogEntry(
    level: LogLevel,
    message: unknown,
    context?: string,
    error?: Error,
    metadata?: Record<string, unknown>,
  ): LogEntry {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      message: typeof message === 'string' ? message : JSON.stringify(message),
      service: this.serviceName,
      environment: this.environment,
    };

    if (context) {
      entry.context = context;
    }

    if (this.requestContext.requestId) {
      entry.requestId = this.requestContext.requestId;
    }

    if (this.requestContext.tenantId) {
      entry.tenantId = this.requestContext.tenantId;
    }

    if (this.requestContext.userId) {
      entry.userId = this.requestContext.userId;
    }

    if (error) {
      entry.error = {
        name: error.name,
        message: error.message,
        stack: this.isProduction ? undefined : error.stack, // Don't leak stack traces in production logs
      };
    }

    if (metadata && Object.keys(metadata).length > 0) {
      entry.metadata = metadata;
    }

    return entry;
  }

  /**
   * Format and output the log entry
   */
  private outputLog(entry: LogEntry): void {
    if (this.useJson) {
      // JSON format for production/log aggregation
       
      console.log(JSON.stringify(entry));
    } else {
      // Pretty format for development
      const color = this.getColorForLevel(entry.level);
      const contextStr = entry.context ? `[${entry.context}] ` : '';
      const requestStr = entry.requestId ? `[req:${entry.requestId.slice(0, 8)}] ` : '';
      const tenantStr = entry.tenantId ? `[tenant:${entry.tenantId.slice(0, 8)}] ` : '';

      const prefix = `${color}[${entry.level.toUpperCase()}]\x1b[0m ${entry.timestamp} ${contextStr}${requestStr}${tenantStr}`;

       
      console.log(`${prefix}${entry.message}`);

      if (entry.error) {
         
        console.log(`  Error: ${entry.error.name}: ${entry.error.message}`);
        if (entry.error.stack) {
           
          console.log(`  ${entry.error.stack}`);
        }
      }

      if (entry.metadata) {
         
        console.log(`  Metadata: ${JSON.stringify(entry.metadata, null, 2)}`);
      }
    }
  }

  /**
   * Get ANSI color code for log level
   */
  private getColorForLevel(level: LogLevel): string {
    switch (level) {
      case 'error':
        return '\x1b[31m'; // Red
      case 'warn':
        return '\x1b[33m'; // Yellow
      case 'log':
        return '\x1b[32m'; // Green
      case 'debug':
        return '\x1b[36m'; // Cyan
      case 'verbose':
        return '\x1b[35m'; // Magenta
      default:
        return '\x1b[0m'; // Reset
    }
  }

  /**
   * Log an error message
   */
  override error(message: unknown, trace?: string, context?: string): void;
  override error(message: unknown, ...optionalParams: unknown[]): void {
    const context = typeof optionalParams[1] === 'string' ? optionalParams[1] : this.context;
    const trace = typeof optionalParams[0] === 'string' ? optionalParams[0] : undefined;

    let error: Error | undefined;
    if (trace) {
      error = new Error();
      error.stack = trace;
    } else if (optionalParams[0] instanceof Error) {
      error = optionalParams[0];
    }

    const entry = this.createLogEntry('error', message, context, error);
    this.outputLog(entry);
  }

  /**
   * Log a warning message
   */
  override warn(message: unknown, context?: string): void;
  override warn(message: unknown, ...optionalParams: unknown[]): void {
    const context = typeof optionalParams[0] === 'string' ? optionalParams[0] : this.context;
    const entry = this.createLogEntry('warn', message, context);
    this.outputLog(entry);
  }

  /**
   * Log an info message
   */
  override log(message: unknown, context?: string): void;
  override log(message: unknown, ...optionalParams: unknown[]): void {
    const context = typeof optionalParams[0] === 'string' ? optionalParams[0] : this.context;
    const entry = this.createLogEntry('log', message, context);
    this.outputLog(entry);
  }

  /**
   * Log a debug message
   */
  override debug(message: unknown, context?: string): void;
  override debug(message: unknown, ...optionalParams: unknown[]): void {
    const context = typeof optionalParams[0] === 'string' ? optionalParams[0] : this.context;
    const entry = this.createLogEntry('debug', message, context);
    this.outputLog(entry);
  }

  /**
   * Log a verbose message
   */
  override verbose(message: unknown, context?: string): void;
  override verbose(message: unknown, ...optionalParams: unknown[]): void {
    const context = typeof optionalParams[0] === 'string' ? optionalParams[0] : this.context;
    const entry = this.createLogEntry('verbose', message, context);
    this.outputLog(entry);
  }

  /**
   * Log with metadata (custom method for rich logging)
   */
  logWithMetadata(
    level: LogLevel,
    message: string,
    metadata: Record<string, unknown>,
    context?: string,
  ): void {
    const entry = this.createLogEntry(level, message, context || this.context, undefined, metadata);
    this.outputLog(entry);
  }
}
