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
  readonly httpActiveConnections: Gauge<string>;

  // Business Metrics - Calls
  readonly callsTotal: Counter<string>;
  readonly callDuration: Histogram<string>;

  // Business Metrics - Appointments
  readonly appointmentsTotal: Counter<string>;
  readonly appointmentsActive: Gauge<string>;

  // Business Metrics - Messages
  readonly messagesTotal: Counter<string>;

  // Business Metrics - Leads
  readonly leadsTotal: Counter<string>;

  // Database Metrics
  readonly dbQueryDuration: Histogram<string>;

  // Cache Metrics
  readonly cacheHitsTotal: Counter<string>;
  readonly cacheMissesTotal: Counter<string>;
  readonly cacheLatency: Histogram<string>;

  // External Service Metrics
  readonly externalServiceLatency: Histogram<string>;
  readonly externalServiceErrors: Counter<string>;

  // Token Governance Metrics
  readonly tokenUsageTotal: Counter<string>;
  readonly tokenLimitChecksTotal: Counter<string>;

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

    this.httpActiveConnections = new Gauge({
      name: 'http_active_connections',
      help: 'Number of active HTTP connections',
      registers: [this.registry],
    });

    // Business Metrics - Calls
    this.callsTotal = new Counter({
      name: 'vecterai_calls_total',
      help: 'Total number of calls',
      labelNames: ['tenant_id', 'direction', 'outcome', 'voice_provider'],
      registers: [this.registry],
    });

    this.callDuration = new Histogram({
      name: 'vecterai_call_duration_seconds',
      help: 'Duration of calls in seconds',
      labelNames: ['tenant_id', 'voice_provider'],
      buckets: [10, 30, 60, 120, 300, 600, 1200, 1800, 3600],
      registers: [this.registry],
    });

    // Business Metrics - Appointments
    this.appointmentsTotal = new Counter({
      name: 'vecterai_appointments_total',
      help: 'Total number of appointments created',
      labelNames: ['tenant_id', 'status'],
      registers: [this.registry],
    });

    this.appointmentsActive = new Gauge({
      name: 'vecterai_appointments_active',
      help: 'Number of active/scheduled appointments',
      labelNames: ['tenant_id'],
      registers: [this.registry],
    });

    // Business Metrics - Messages
    this.messagesTotal = new Counter({
      name: 'vecterai_messages_total',
      help: 'Total number of messages sent/received',
      labelNames: ['tenant_id', 'channel', 'direction'],
      registers: [this.registry],
    });

    // Business Metrics - Leads
    this.leadsTotal = new Counter({
      name: 'vecterai_leads_total',
      help: 'Total number of leads created',
      labelNames: ['tenant_id', 'source', 'status'],
      registers: [this.registry],
    });

    // Database Metrics
    this.dbQueryDuration = new Histogram({
      name: 'vecterai_db_query_duration_seconds',
      help: 'Duration of database queries in seconds',
      labelNames: ['operation', 'model'],
      buckets: [0.001, 0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
      registers: [this.registry],
    });

    // Cache Metrics
    this.cacheHitsTotal = new Counter({
      name: 'vecterai_cache_hits_total',
      help: 'Total number of cache hits',
      registers: [this.registry],
    });

    this.cacheMissesTotal = new Counter({
      name: 'vecterai_cache_misses_total',
      help: 'Total number of cache misses',
      registers: [this.registry],
    });

    this.cacheLatency = new Histogram({
      name: 'vecterai_cache_latency_seconds',
      help: 'Cache operation latency in seconds',
      labelNames: ['operation'],
      buckets: [0.0001, 0.0005, 0.001, 0.005, 0.01, 0.025, 0.05, 0.1],
      registers: [this.registry],
    });

    // External Service Metrics
    this.externalServiceLatency = new Histogram({
      name: 'vecterai_external_service_latency_seconds',
      help: 'Latency of external service calls in seconds',
      labelNames: ['service', 'operation'],
      buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 30],
      registers: [this.registry],
    });

    this.externalServiceErrors = new Counter({
      name: 'vecterai_external_service_errors_total',
      help: 'Total number of external service errors',
      labelNames: ['service', 'error_type'],
      registers: [this.registry],
    });

    // Token Governance Metrics
    this.tokenUsageTotal = new Counter({
      name: 'vecterai_token_usage_total',
      help: 'Total token consumption by tenant and operation',
      labelNames: ['tenant_id', 'operation_type', 'model'],
      registers: [this.registry],
    });

    this.tokenLimitChecksTotal = new Counter({
      name: 'vecterai_token_limit_checks_total',
      help: 'Total token limit check results',
      labelNames: ['result'],
      registers: [this.registry],
    });

    // Error Metrics
    this.errorsTotal = new Counter({
      name: 'vecterai_errors_total',
      help: 'Total number of errors',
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

    this.logger.log('Prometheus metrics initialized');
  }

  async getMetrics(): Promise<string> {
    return this.registry.metrics();
  }

  getContentType(): string {
    return this.registry.contentType;
  }

  // HTTP Metric Helpers
  recordHttpRequest(method: string, path: string, status: number): void {
    // Normalize path to avoid high cardinality (remove IDs)
    const normalizedPath = this.normalizePath(path);
    this.httpRequestsTotal.inc({ method, path: normalizedPath, status: String(status) });
  }

  recordHttpDuration(method: string, path: string, durationSeconds: number): void {
    const normalizedPath = this.normalizePath(path);
    this.httpRequestDuration.observe({ method, path: normalizedPath }, durationSeconds);
  }

  incrementActiveConnections(): void {
    this.httpActiveConnections.inc();
  }

  decrementActiveConnections(): void {
    this.httpActiveConnections.dec();
  }

  // Business Metric Helpers
  recordCall(
    tenantId: string,
    direction: string,
    outcome: string,
    voiceProvider: string,
    durationSeconds?: number,
  ): void {
    this.callsTotal.inc({ tenant_id: tenantId, direction, outcome, voice_provider: voiceProvider });
    if (durationSeconds !== undefined) {
      this.callDuration.observe({ tenant_id: tenantId, voice_provider: voiceProvider }, durationSeconds);
    }
  }

  recordAppointment(tenantId: string, status: string): void {
    this.appointmentsTotal.inc({ tenant_id: tenantId, status });
  }

  setActiveAppointments(tenantId: string, count: number): void {
    this.appointmentsActive.set({ tenant_id: tenantId }, count);
  }

  recordMessage(tenantId: string, channel: string, direction: string): void {
    this.messagesTotal.inc({ tenant_id: tenantId, channel, direction });
  }

  recordLead(tenantId: string, source: string, status: string): void {
    this.leadsTotal.inc({ tenant_id: tenantId, source, status });
  }

  // Database Metric Helpers
  recordDbQuery(operation: string, model: string, durationSeconds: number): void {
    this.dbQueryDuration.observe({ operation, model }, durationSeconds);
  }

  // Cache Metric Helpers
  recordCacheHit(): void {
    this.cacheHitsTotal.inc();
  }

  recordCacheMiss(): void {
    this.cacheMissesTotal.inc();
  }

  recordCacheLatency(operation: string, durationSeconds: number): void {
    this.cacheLatency.observe({ operation }, durationSeconds);
  }

  // External Service Metric Helpers
  recordExternalServiceCall(service: string, operation: string, durationSeconds: number): void {
    this.externalServiceLatency.observe({ service, operation }, durationSeconds);
  }

  recordExternalServiceError(service: string, errorType: string): void {
    this.externalServiceErrors.inc({ service, error_type: errorType });
  }

  // Error Metric Helpers
  recordError(type: string, code: string): void {
    this.errorsTotal.inc({ type, code });
  }

  // Utility to normalize paths (replace UUIDs/IDs with :id)
  private normalizePath(path: string): string {
    // Remove query strings
    const pathWithoutQuery = path.split('?')[0];

    // Replace UUIDs
    const uuidPattern = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
    let normalized = pathWithoutQuery.replace(uuidPattern, ':id');

    // Replace numeric IDs
    normalized = normalized.replace(/\/\d+(?=\/|$)/g, '/:id');

    return normalized;
  }
}
