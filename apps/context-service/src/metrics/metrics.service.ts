import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import {
  Registry,
  Counter,
  Histogram,
  Gauge,
  collectDefaultMetrics,
} from 'prom-client';

@Injectable()
export class MetricsService implements OnModuleInit {
  private readonly logger = new Logger(MetricsService.name);
  private readonly registry: Registry;

  // HTTP Metrics
  readonly httpRequestsTotal: Counter<string>;
  readonly httpRequestDuration: Histogram<string>;

  // Context Service Specific Metrics
  readonly contextCacheHitsTotal: Counter<string>;
  readonly contextCacheMissesTotal: Counter<string>;
  readonly contextCacheLatency: Histogram<string>;
  readonly contextCacheSizeGauge: Gauge<string>;

  // Context Operations Metrics
  readonly contextGetTotal: Counter<string>;
  readonly contextSetTotal: Counter<string>;
  readonly contextDeleteTotal: Counter<string>;
  readonly contextRefreshTotal: Counter<string>;

  // Event Metrics
  readonly contextEventsPublished: Counter<string>;
  readonly contextEventsReceived: Counter<string>;

  // Error Metrics
  readonly errorsTotal: Counter<string>;

  constructor() {
    this.registry = new Registry();

    // HTTP Metrics
    this.httpRequestsTotal = new Counter({
      name: 'http_requests_total',
      help: 'Total number of HTTP requests',
      labelNames: ['method', 'path', 'status'],
      registers: [this.registry],
    });

    this.httpRequestDuration = new Histogram({
      name: 'http_request_duration_seconds',
      help: 'Duration of HTTP requests in seconds',
      labelNames: ['method', 'path'],
      buckets: [0.001, 0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
      registers: [this.registry],
    });

    // Context Service Specific Metrics
    this.contextCacheHitsTotal = new Counter({
      name: 'context_cache_hits_total',
      help: 'Total number of context cache hits',
      labelNames: ['tenant_id'],
      registers: [this.registry],
    });

    this.contextCacheMissesTotal = new Counter({
      name: 'context_cache_misses_total',
      help: 'Total number of context cache misses',
      labelNames: ['tenant_id'],
      registers: [this.registry],
    });

    this.contextCacheLatency = new Histogram({
      name: 'context_cache_latency_seconds',
      help: 'Latency of cache operations in seconds',
      labelNames: ['operation'],
      buckets: [0.0001, 0.0005, 0.001, 0.005, 0.01, 0.025, 0.05, 0.1],
      registers: [this.registry],
    });

    this.contextCacheSizeGauge = new Gauge({
      name: 'context_cache_size',
      help: 'Current number of cached contexts',
      labelNames: ['tenant_id'],
      registers: [this.registry],
    });

    // Context Operations Metrics
    this.contextGetTotal = new Counter({
      name: 'context_get_total',
      help: 'Total number of context get operations',
      labelNames: ['tenant_id', 'source'],
      registers: [this.registry],
    });

    this.contextSetTotal = new Counter({
      name: 'context_set_total',
      help: 'Total number of context set operations',
      labelNames: ['tenant_id'],
      registers: [this.registry],
    });

    this.contextDeleteTotal = new Counter({
      name: 'context_delete_total',
      help: 'Total number of context delete operations',
      labelNames: ['tenant_id'],
      registers: [this.registry],
    });

    this.contextRefreshTotal = new Counter({
      name: 'context_refresh_total',
      help: 'Total number of context TTL refresh operations',
      labelNames: ['tenant_id'],
      registers: [this.registry],
    });

    // Event Metrics
    this.contextEventsPublished = new Counter({
      name: 'context_events_published_total',
      help: 'Total number of context events published',
      labelNames: ['channel', 'event_type'],
      registers: [this.registry],
    });

    this.contextEventsReceived = new Counter({
      name: 'context_events_received_total',
      help: 'Total number of context events received',
      labelNames: ['channel', 'event_type'],
      registers: [this.registry],
    });

    // Error Metrics
    this.errorsTotal = new Counter({
      name: 'context_errors_total',
      help: 'Total number of errors in context service',
      labelNames: ['type', 'code'],
      registers: [this.registry],
    });
  }

  onModuleInit(): void {
    // Collect default Node.js metrics (CPU, memory, event loop, etc.)
    collectDefaultMetrics({
      register: this.registry,
      prefix: 'nodejs_',
    });

    this.logger.log('Context Service Prometheus metrics initialized');
  }

  async getMetrics(): Promise<string> {
    return this.registry.metrics();
  }

  getContentType(): string {
    return this.registry.contentType;
  }

  // HTTP Metric Helpers
  recordHttpRequest(method: string, path: string, status: number): void {
    const normalizedPath = this.normalizePath(path);
    this.httpRequestsTotal.inc({ method, path: normalizedPath, status: String(status) });
  }

  recordHttpDuration(method: string, path: string, durationSeconds: number): void {
    const normalizedPath = this.normalizePath(path);
    this.httpRequestDuration.observe({ method, path: normalizedPath }, durationSeconds);
  }

  // Cache Metric Helpers
  recordCacheHit(tenantId: string): void {
    this.contextCacheHitsTotal.inc({ tenant_id: tenantId });
  }

  recordCacheMiss(tenantId: string): void {
    this.contextCacheMissesTotal.inc({ tenant_id: tenantId });
  }

  recordCacheLatency(operation: string, durationSeconds: number): void {
    this.contextCacheLatency.observe({ operation }, durationSeconds);
  }

  setCacheSize(tenantId: string, size: number): void {
    this.contextCacheSizeGauge.set({ tenant_id: tenantId }, size);
  }

  // Context Operation Helpers
  recordContextGet(tenantId: string, source: 'cache' | 'database'): void {
    this.contextGetTotal.inc({ tenant_id: tenantId, source });
  }

  recordContextSet(tenantId: string): void {
    this.contextSetTotal.inc({ tenant_id: tenantId });
  }

  recordContextDelete(tenantId: string): void {
    this.contextDeleteTotal.inc({ tenant_id: tenantId });
  }

  recordContextRefresh(tenantId: string): void {
    this.contextRefreshTotal.inc({ tenant_id: tenantId });
  }

  // Event Metric Helpers
  recordEventPublished(channel: string, eventType: string): void {
    this.contextEventsPublished.inc({ channel, event_type: eventType });
  }

  recordEventReceived(channel: string, eventType: string): void {
    this.contextEventsReceived.inc({ channel, event_type: eventType });
  }

  // Error Metric Helpers
  recordError(type: string, code: string): void {
    this.errorsTotal.inc({ type, code });
  }

  // Utility to normalize paths (replace UUIDs/IDs with :id)
  private normalizePath(path: string): string {
    const pathWithoutQuery = path.split('?')[0];
    const uuidPattern = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
    let normalized = pathWithoutQuery.replace(uuidPattern, ':id');
    normalized = normalized.replace(/\/\d+(?=\/|$)/g, '/:id');
    return normalized;
  }
}
