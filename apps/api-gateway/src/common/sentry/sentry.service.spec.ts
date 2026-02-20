import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { SentryService } from './sentry.service.js';
import type { SentryContext } from './sentry.service.js';

// Mock @sentry/node
jest.mock('@sentry/node', () => ({
  init: jest.fn(),
  captureException: jest.fn(),
  captureMessage: jest.fn(),
  withScope: jest.fn((callback) => {
    const mockScope = {
      setUser: jest.fn(),
      setTag: jest.fn(),
      setExtra: jest.fn(),
      setLevel: jest.fn(),
    };
    callback(mockScope);
  }),
  setUser: jest.fn(),
  setTag: jest.fn(),
  addBreadcrumb: jest.fn(),
  lastEventId: jest.fn().mockReturnValue('event-id-123'),
  startInactiveSpan: jest.fn().mockReturnValue({ name: 'test-span' }),
  httpIntegration: jest.fn().mockReturnValue({}),
}));

const createMockConfig = (overrides: Record<string, unknown> = {}) => ({
  get: jest.fn((key: string, defaultValue?: unknown) => {
    const values: Record<string, unknown> = {
      SENTRY_DSN: undefined,
      NODE_ENV: 'development',
      APP_VERSION: '1.0.0',
      ...overrides,
    };
    return values[key] ?? defaultValue;
  }),
});

describe('SentryService', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('when Sentry DSN is not configured', () => {
    let service: SentryService;

    beforeEach(async () => {
      const config = createMockConfig();

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          SentryService,
          { provide: ConfigService, useValue: config },
        ],
      }).compile();

      service = module.get<SentryService>(SentryService);
      service.onModuleInit();
    });

    it('should not be enabled', () => {
      expect(service.isEnabled()).toBe(false);
    });

    it('should not initialize Sentry', () => {
      const Sentry = jest.requireMock('@sentry/node');
      expect(Sentry.init).not.toHaveBeenCalled();
    });

    it('should return undefined from captureException', () => {
      const result = service.captureException(new Error('test'));

      expect(result).toBeUndefined();
    });

    it('should return undefined from captureMessage', () => {
      const result = service.captureMessage('test message');

      expect(result).toBeUndefined();
    });

    it('should not call Sentry.setUser when not initialized', () => {
      const Sentry = jest.requireMock('@sentry/node');

      service.setUser({ id: 'user-1' });

      expect(Sentry.setUser).not.toHaveBeenCalled();
    });

    it('should not call Sentry.addBreadcrumb when not initialized', () => {
      const Sentry = jest.requireMock('@sentry/node');

      service.addBreadcrumb({ message: 'test' });

      expect(Sentry.addBreadcrumb).not.toHaveBeenCalled();
    });

    it('should return undefined from startTransaction', () => {
      const result = service.startTransaction('test', 'http');

      expect(result).toBeUndefined();
    });
  });

  describe('when Sentry DSN is configured', () => {
    let service: SentryService;

    beforeEach(async () => {
      const config = createMockConfig({
        SENTRY_DSN: 'https://key@sentry.io/12345',
        NODE_ENV: 'production',
        APP_VERSION: '2.0.0',
      });

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          SentryService,
          { provide: ConfigService, useValue: config },
        ],
      }).compile();

      service = module.get<SentryService>(SentryService);
      service.onModuleInit();
    });

    it('should be enabled', () => {
      expect(service.isEnabled()).toBe(true);
    });

    it('should initialize Sentry with correct config', () => {
      const Sentry = jest.requireMock('@sentry/node');

      expect(Sentry.init).toHaveBeenCalledWith(
        expect.objectContaining({
          dsn: 'https://key@sentry.io/12345',
          environment: 'production',
          release: 'vecterai-api@2.0.0',
        }),
      );
    });

    describe('captureException', () => {
      it('should capture an exception', () => {
        const Sentry = jest.requireMock('@sentry/node');
        const error = new Error('Test error');

        const eventId = service.captureException(error);

        expect(Sentry.withScope).toHaveBeenCalled();
        expect(Sentry.captureException).toHaveBeenCalledWith(error);
        expect(eventId).toBe('event-id-123');
      });

      it('should capture exception with user context', () => {
        const Sentry = jest.requireMock('@sentry/node');
        const error = new Error('Test error');
        const context: SentryContext = {
          user: { id: 'user-1', email: 'test@example.com', tenantId: 'tenant-1' },
        };

        service.captureException(error, context);

        expect(Sentry.withScope).toHaveBeenCalled();
      });

      it('should capture exception with tags', () => {
        const Sentry = jest.requireMock('@sentry/node');
        const error = new Error('Test error');
        const context: SentryContext = {
          tags: { module: 'billing', severity: 'high' },
        };

        service.captureException(error, context);

        expect(Sentry.withScope).toHaveBeenCalled();
      });

      it('should capture exception with extra context', () => {
        const Sentry = jest.requireMock('@sentry/node');
        const error = new Error('Test error');
        const context: SentryContext = {
          extra: { requestId: 'req-123', payload: { foo: 'bar' } },
        };

        service.captureException(error, context);

        expect(Sentry.withScope).toHaveBeenCalled();
      });
    });

    describe('captureMessage', () => {
      it('should capture a message', () => {
        const Sentry = jest.requireMock('@sentry/node');

        const eventId = service.captureMessage('Test message');

        expect(Sentry.withScope).toHaveBeenCalled();
        expect(Sentry.captureMessage).toHaveBeenCalledWith('Test message');
        expect(eventId).toBe('event-id-123');
      });

      it('should capture message with user context', () => {
        const Sentry = jest.requireMock('@sentry/node');
        const context: SentryContext = {
          user: { id: 'user-1' },
        };

        service.captureMessage('Test message', 'warning', context);

        expect(Sentry.withScope).toHaveBeenCalled();
      });

      it('should capture message with tags', () => {
        const Sentry = jest.requireMock('@sentry/node');
        const context: SentryContext = {
          tags: { feature: 'auth' },
        };

        service.captureMessage('Test message', 'info', context);

        expect(Sentry.withScope).toHaveBeenCalled();
      });
    });

    describe('setUser', () => {
      it('should set user context', () => {
        const Sentry = jest.requireMock('@sentry/node');

        service.setUser({
          id: 'user-1',
          email: 'test@example.com',
          tenantId: 'tenant-1',
        });

        expect(Sentry.setUser).toHaveBeenCalledWith({
          id: 'user-1',
          email: 'test@example.com',
        });
        expect(Sentry.setTag).toHaveBeenCalledWith('tenantId', 'tenant-1');
      });

      it('should clear user context when null is passed', () => {
        const Sentry = jest.requireMock('@sentry/node');

        service.setUser(null);

        expect(Sentry.setUser).toHaveBeenCalledWith(null);
      });
    });

    describe('addBreadcrumb', () => {
      it('should add a breadcrumb', () => {
        const Sentry = jest.requireMock('@sentry/node');
        const breadcrumb = {
          message: 'User clicked button',
          category: 'ui',
          level: 'info' as const,
        };

        service.addBreadcrumb(breadcrumb);

        expect(Sentry.addBreadcrumb).toHaveBeenCalledWith(breadcrumb);
      });
    });

    describe('startTransaction', () => {
      it('should start a new transaction', () => {
        const Sentry = jest.requireMock('@sentry/node');

        const span = service.startTransaction('POST /api/appointments', 'http');

        expect(Sentry.startInactiveSpan).toHaveBeenCalledWith({
          name: 'POST /api/appointments',
          op: 'http',
        });
        expect(span).toBeDefined();
      });
    });
  });

  describe('Sentry init configuration', () => {
    it('should set traces sample rate to 0.1 for production', async () => {
      const config = createMockConfig({
        SENTRY_DSN: 'https://key@sentry.io/12345',
        NODE_ENV: 'production',
      });

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          SentryService,
          { provide: ConfigService, useValue: config },
        ],
      }).compile();

      const svc = module.get<SentryService>(SentryService);
      svc.onModuleInit();

      const Sentry = jest.requireMock('@sentry/node');
      expect(Sentry.init).toHaveBeenCalledWith(
        expect.objectContaining({
          tracesSampleRate: 0.1,
          enabled: true,
        }),
      );
    });

    it('should set traces sample rate to 1.0 for non-production', async () => {
      const config = createMockConfig({
        SENTRY_DSN: 'https://key@sentry.io/12345',
        NODE_ENV: 'staging',
      });

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          SentryService,
          { provide: ConfigService, useValue: config },
        ],
      }).compile();

      const svc = module.get<SentryService>(SentryService);
      svc.onModuleInit();

      const Sentry = jest.requireMock('@sentry/node');
      expect(Sentry.init).toHaveBeenCalledWith(
        expect.objectContaining({
          tracesSampleRate: 1.0,
        }),
      );
    });

    it('should disable Sentry in development', async () => {
      const config = createMockConfig({
        SENTRY_DSN: 'https://key@sentry.io/12345',
        NODE_ENV: 'development',
      });

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          SentryService,
          { provide: ConfigService, useValue: config },
        ],
      }).compile();

      const svc = module.get<SentryService>(SentryService);
      svc.onModuleInit();

      const Sentry = jest.requireMock('@sentry/node');
      expect(Sentry.init).toHaveBeenCalledWith(
        expect.objectContaining({
          enabled: false,
        }),
      );
    });
  });
});
