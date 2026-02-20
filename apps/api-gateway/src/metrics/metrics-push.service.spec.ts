import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { MetricsPushService } from './metrics-push.service.js';
import { MetricsService } from './metrics.service.js';

const createMockConfig = (overrides: Record<string, unknown> = {}) => ({
  get: jest.fn((key: string, defaultValue?: unknown) => {
    const values: Record<string, unknown> = {
      GRAFANA_METRICS_IMPORT_URL: undefined,
      GRAFANA_CLOUD_PROMETHEUS_USER: undefined,
      GRAFANA_CLOUD_API_KEY: undefined,
      METRICS_PUSH_INTERVAL_MS: undefined,
      ...overrides,
    };
    return values[key] ?? defaultValue;
  }),
});

const createMockMetricsService = () => ({
  getMetrics: jest.fn().mockResolvedValue('# HELP test_metric\ntest_metric 1'),
});

describe('MetricsPushService', () => {
  let service: MetricsPushService;
  let metricsService: ReturnType<typeof createMockMetricsService>;

  afterEach(() => {
    jest.clearAllMocks();
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  describe('when Grafana Cloud is not configured', () => {
    beforeEach(async () => {
      metricsService = createMockMetricsService();
      const config = createMockConfig();

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          MetricsPushService,
          { provide: ConfigService, useValue: config },
          { provide: MetricsService, useValue: metricsService },
        ],
      }).compile();

      service = module.get<MetricsPushService>(MetricsPushService);
    });

    it('should be defined', () => {
      expect(service).toBeDefined();
    });

    it('should not start interval when config is missing', () => {
      jest.useFakeTimers();
      const setIntervalSpy = jest.spyOn(global, 'setInterval');

      service.onModuleInit();

      expect(setIntervalSpy).not.toHaveBeenCalled();
    });
  });

  describe('when Grafana Cloud is configured', () => {
    beforeEach(async () => {
      metricsService = createMockMetricsService();
      const config = createMockConfig({
        GRAFANA_METRICS_IMPORT_URL: 'https://prometheus.grafana.net/api/prom/push',
        GRAFANA_CLOUD_PROMETHEUS_USER: 'user123',
        GRAFANA_CLOUD_API_KEY: 'api-key-secret',
        METRICS_PUSH_INTERVAL_MS: 5000,
      });

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          MetricsPushService,
          { provide: ConfigService, useValue: config },
          { provide: MetricsService, useValue: metricsService },
        ],
      }).compile();

      service = module.get<MetricsPushService>(MetricsPushService);
    });

    it('should start interval on module init', () => {
      jest.useFakeTimers();
      const setIntervalSpy = jest.spyOn(global, 'setInterval');

      service.onModuleInit();

      expect(setIntervalSpy).toHaveBeenCalledWith(
        expect.any(Function),
        5000,
      );

      // Cleanup
      service.onModuleDestroy();
    });

    it('should clear interval on module destroy', () => {
      jest.useFakeTimers();
      const clearIntervalSpy = jest.spyOn(global, 'clearInterval');

      service.onModuleInit();
      service.onModuleDestroy();

      expect(clearIntervalSpy).toHaveBeenCalled();
    });

    it('should not throw on destroy when interval was not started', () => {
      expect(() => {
        service.onModuleDestroy();
      }).not.toThrow();
    });
  });

  describe('push interval defaults', () => {
    it('should use default 15000ms when METRICS_PUSH_INTERVAL_MS is not set', async () => {
      metricsService = createMockMetricsService();
      const config = createMockConfig({
        GRAFANA_METRICS_IMPORT_URL: 'https://prometheus.grafana.net/api/prom/push',
        GRAFANA_CLOUD_PROMETHEUS_USER: 'user123',
        GRAFANA_CLOUD_API_KEY: 'api-key-secret',
      });

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          MetricsPushService,
          { provide: ConfigService, useValue: config },
          { provide: MetricsService, useValue: metricsService },
        ],
      }).compile();

      const svc = module.get<MetricsPushService>(MetricsPushService);

      jest.useFakeTimers();
      const setIntervalSpy = jest.spyOn(global, 'setInterval');

      svc.onModuleInit();

      expect(setIntervalSpy).toHaveBeenCalledWith(expect.any(Function), 15000);

      svc.onModuleDestroy();
    });
  });
});
