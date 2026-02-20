import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as Sentry from '@sentry/node';

export interface SentryContext {
  user?: {
    id?: string;
    email?: string;
    tenantId?: string;
  };
  tags?: Record<string, string>;
  extra?: Record<string, unknown>;
}

@Injectable()
export class SentryService implements OnModuleInit {
  private readonly logger = new Logger(SentryService.name);
  private initialized = false;

  constructor(private readonly config: ConfigService) {}

  onModuleInit(): void {
    const dsn = this.config.get<string>('SENTRY_DSN');

    if (!dsn) {
      this.logger.log('Sentry DSN not configured - error tracking disabled');
      return;
    }

    const environment = this.config.get<string>('NODE_ENV', 'development');
    const release = this.config.get<string>('APP_VERSION', '1.0.0');

    Sentry.init({
      dsn,
      environment,
      release: `vecterai-api@${release}`,
      // Performance monitoring
      tracesSampleRate: environment === 'production' ? 0.1 : 1.0,
      // Only send errors in production/staging
      enabled: environment !== 'development',
      // Integrations
      integrations: [
        Sentry.httpIntegration(),
      ],
      // Filter sensitive data
      beforeSend: (event) => {
        // Remove sensitive headers
        if (event.request?.headers) {
          delete event.request.headers['authorization'];
          delete event.request.headers['cookie'];
          delete event.request.headers['x-api-key'];
        }
        // Remove sensitive data from request body
        if (event.request?.data) {
          const sensitiveFields = ['password', 'token', 'secret', 'apiKey', 'creditCard'];
          const data = event.request.data as Record<string, unknown>;
          for (const field of sensitiveFields) {
            if (data[field]) {
              data[field] = '[REDACTED]';
            }
          }
        }
        return event;
      },
      // Ignore certain errors
      ignoreErrors: [
        // Common client errors that don't need tracking
        'ResizeObserver loop limit exceeded',
        'Non-Error promise rejection captured',
        // Expected HTTP errors
        /^4\d{2}/, // 4xx errors
      ],
    });

    this.initialized = true;
    this.logger.log(`Sentry initialized for environment: ${environment}`);
  }

  /**
   * Check if Sentry is configured and initialized
   */
  isEnabled(): boolean {
    return this.initialized;
  }

  /**
   * Capture an exception and send to Sentry
   */
  captureException(error: Error | unknown, context?: SentryContext): string | undefined {
    if (!this.initialized) {
      return undefined;
    }

    Sentry.withScope((scope) => {
      if (context?.user) {
        scope.setUser({
          id: context.user.id,
          email: context.user.email,
        });
        if (context.user.tenantId) {
          scope.setTag('tenantId', context.user.tenantId);
        }
      }

      if (context?.tags) {
        for (const [key, value] of Object.entries(context.tags)) {
          scope.setTag(key, value);
        }
      }

      if (context?.extra) {
        for (const [key, value] of Object.entries(context.extra)) {
          scope.setExtra(key, value);
        }
      }

      Sentry.captureException(error);
    });

    // Return the event ID for reference
    return Sentry.lastEventId();
  }

  /**
   * Capture a message
   */
  captureMessage(message: string, level: Sentry.SeverityLevel = 'info', context?: SentryContext): string | undefined {
    if (!this.initialized) {
      return undefined;
    }

    Sentry.withScope((scope) => {
      scope.setLevel(level);

      if (context?.user) {
        scope.setUser({
          id: context.user.id,
          email: context.user.email,
        });
      }

      if (context?.tags) {
        for (const [key, value] of Object.entries(context.tags)) {
          scope.setTag(key, value);
        }
      }

      Sentry.captureMessage(message);
    });

    return Sentry.lastEventId();
  }

  /**
   * Set user context for subsequent events
   */
  setUser(user: { id: string; email?: string; tenantId?: string } | null): void {
    if (!this.initialized) {
      return;
    }

    if (user) {
      Sentry.setUser({
        id: user.id,
        email: user.email,
      });
      if (user.tenantId) {
        Sentry.setTag('tenantId', user.tenantId);
      }
    } else {
      Sentry.setUser(null);
    }
  }

  /**
   * Add breadcrumb for debugging
   */
  addBreadcrumb(breadcrumb: Sentry.Breadcrumb): void {
    if (!this.initialized) {
      return;
    }
    Sentry.addBreadcrumb(breadcrumb);
  }

  /**
   * Start a new transaction for performance monitoring
   */
  startTransaction(name: string, op: string): Sentry.Span | undefined {
    if (!this.initialized) {
      return undefined;
    }
    return Sentry.startInactiveSpan({ name, op });
  }
}
