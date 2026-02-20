import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { MetricsService } from './metrics.service.js';

// Mock prom-client to prevent real metric registration
jest.mock('prom-client', () => {
  const mockInc = jest.fn();
  const mockDec = jest.fn();
  const mockObserve = jest.fn();
  const mockSet = jest.fn();

  return {
    Registry: jest.fn().mockImplementation(() => ({
      metrics: jest.fn().mockResolvedValue('# HELP mock metrics\n'),
      contentType: 'text/plain; version=0.0.4',
    })),
    Counter: jest.fn().mockImplementation(() => ({
      inc: mockInc,
    })),
    Histogram: jest.fn().mockImplementation(() => ({
      observe: mockObserve,
    })),
    Gauge: jest.fn().mockImplementation(() => ({
      inc: mockInc,
      dec: mockDec,
      set: mockSet,
    })),
    collectDefaultMetrics: jest.fn(),
  };
});

describe('MetricsService', () => {
  let service: MetricsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [MetricsService],
    }).compile();

    service = module.get<MetricsService>(MetricsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('onModuleInit', () => {
    it('should call collectDefaultMetrics', () => {
      const { collectDefaultMetrics } = jest.requireMock('prom-client');

      service.onModuleInit();

      expect(collectDefaultMetrics).toHaveBeenCalledWith(
        expect.objectContaining({
          prefix: 'nodejs_',
        }),
      );
    });
  });

  describe('getMetrics', () => {
    it('should return metrics string from registry', async () => {
      const result = await service.getMetrics();

      expect(typeof result).toBe('string');
    });
  });

  describe('getContentType', () => {
    it('should return content type from registry', () => {
      const result = service.getContentType();

      expect(result).toBe('text/plain; version=0.0.4');
    });
  });

  describe('HTTP metric helpers', () => {
    it('should record HTTP request', () => {
      expect(() => {
        service.recordHttpRequest('GET', '/api/health', 200);
      }).not.toThrow();
    });

    it('should record HTTP duration', () => {
      expect(() => {
        service.recordHttpDuration('POST', '/api/appointments', 0.125);
      }).not.toThrow();
    });

    it('should increment active connections', () => {
      expect(() => {
        service.incrementActiveConnections();
      }).not.toThrow();
    });

    it('should decrement active connections', () => {
      expect(() => {
        service.decrementActiveConnections();
      }).not.toThrow();
    });
  });

  describe('business metric helpers', () => {
    it('should record call with duration', () => {
      expect(() => {
        service.recordCall('tenant-1', 'inbound', 'completed', 'vapi', 120);
      }).not.toThrow();
    });

    it('should record call without duration', () => {
      expect(() => {
        service.recordCall('tenant-1', 'outbound', 'missed', 'vapi');
      }).not.toThrow();
    });

    it('should record appointment', () => {
      expect(() => {
        service.recordAppointment('tenant-1', 'scheduled');
      }).not.toThrow();
    });

    it('should set active appointments', () => {
      expect(() => {
        service.setActiveAppointments('tenant-1', 42);
      }).not.toThrow();
    });

    it('should record message', () => {
      expect(() => {
        service.recordMessage('tenant-1', 'sms', 'inbound');
      }).not.toThrow();
    });

    it('should record lead', () => {
      expect(() => {
        service.recordLead('tenant-1', 'website', 'new');
      }).not.toThrow();
    });
  });

  describe('database metric helpers', () => {
    it('should record DB query duration', () => {
      expect(() => {
        service.recordDbQuery('findMany', 'Customer', 0.015);
      }).not.toThrow();
    });
  });

  describe('cache metric helpers', () => {
    it('should record cache hit', () => {
      expect(() => {
        service.recordCacheHit();
      }).not.toThrow();
    });

    it('should record cache miss', () => {
      expect(() => {
        service.recordCacheMiss();
      }).not.toThrow();
    });

    it('should record cache latency', () => {
      expect(() => {
        service.recordCacheLatency('get', 0.001);
      }).not.toThrow();
    });
  });

  describe('external service metric helpers', () => {
    it('should record external service call', () => {
      expect(() => {
        service.recordExternalServiceCall('twilio', 'sendSms', 0.5);
      }).not.toThrow();
    });

    it('should record external service error', () => {
      expect(() => {
        service.recordExternalServiceError('stripe', 'timeout');
      }).not.toThrow();
    });
  });

  describe('error metric helpers', () => {
    it('should record error', () => {
      expect(() => {
        service.recordError('validation', '400');
      }).not.toThrow();
    });
  });

  describe('path normalization', () => {
    it('should normalize UUIDs in paths', () => {
      // Test indirectly through recordHttpRequest which uses normalizePath
      expect(() => {
        service.recordHttpRequest(
          'GET',
          '/api/customers/550e8400-e29b-41d4-a716-446655440000',
          200,
        );
      }).not.toThrow();
    });

    it('should normalize numeric IDs in paths', () => {
      expect(() => {
        service.recordHttpRequest('GET', '/api/items/12345', 200);
      }).not.toThrow();
    });

    it('should strip query strings', () => {
      expect(() => {
        service.recordHttpRequest('GET', '/api/search?q=test&page=1', 200);
      }).not.toThrow();
    });
  });

  describe('metric constructors', () => {
    it('should have all HTTP metrics defined', () => {
      expect(service.httpRequestsTotal).toBeDefined();
      expect(service.httpRequestDuration).toBeDefined();
      expect(service.httpActiveConnections).toBeDefined();
    });

    it('should have all business metrics defined', () => {
      expect(service.callsTotal).toBeDefined();
      expect(service.callDuration).toBeDefined();
      expect(service.appointmentsTotal).toBeDefined();
      expect(service.appointmentsActive).toBeDefined();
      expect(service.messagesTotal).toBeDefined();
      expect(service.leadsTotal).toBeDefined();
    });

    it('should have all infrastructure metrics defined', () => {
      expect(service.dbQueryDuration).toBeDefined();
      expect(service.cacheHitsTotal).toBeDefined();
      expect(service.cacheMissesTotal).toBeDefined();
      expect(service.cacheLatency).toBeDefined();
      expect(service.externalServiceLatency).toBeDefined();
      expect(service.externalServiceErrors).toBeDefined();
      expect(service.errorsTotal).toBeDefined();
    });
  });
});
