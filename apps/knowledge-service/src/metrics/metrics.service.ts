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

  // Knowledge Service Specific Metrics
  readonly knowledgeSearchDuration: Histogram<string>;
  readonly knowledgeChunksTotal: Counter<string>;
  readonly knowledgeDocumentsTotal: Gauge<string>;
  readonly knowledgeSearchTotal: Counter<string>;

  // Document Processing Metrics
  readonly documentUploadTotal: Counter<string>;
  readonly documentProcessingDuration: Histogram<string>;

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

    // Knowledge Service Specific Metrics
    this.knowledgeSearchDuration = new Histogram({
      name: 'knowledge_search_duration_seconds',
      help: 'Duration of knowledge search queries in seconds',
      labelNames: ['tenant_id', 'search_type'],
      buckets: [0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
      registers: [this.registry],
    });

    this.knowledgeChunksTotal = new Counter({
      name: 'knowledge_chunks_total',
      help: 'Total number of knowledge chunks processed',
      labelNames: ['tenant_id', 'operation'],
      registers: [this.registry],
    });

    this.knowledgeDocumentsTotal = new Gauge({
      name: 'knowledge_documents_total',
      help: 'Total number of active knowledge documents',
      labelNames: ['tenant_id', 'type'],
      registers: [this.registry],
    });

    this.knowledgeSearchTotal = new Counter({
      name: 'knowledge_search_total',
      help: 'Total number of knowledge search requests',
      labelNames: ['tenant_id', 'result_count'],
      registers: [this.registry],
    });

    // Document Processing Metrics
    this.documentUploadTotal = new Counter({
      name: 'knowledge_document_upload_total',
      help: 'Total number of document uploads',
      labelNames: ['tenant_id', 'type', 'status'],
      registers: [this.registry],
    });

    this.documentProcessingDuration = new Histogram({
      name: 'knowledge_document_processing_duration_seconds',
      help: 'Duration of document processing (PDF extraction, etc.) in seconds',
      labelNames: ['tenant_id', 'type'],
      buckets: [0.1, 0.5, 1, 2.5, 5, 10, 30, 60],
      registers: [this.registry],
    });

    // Error Metrics
    this.errorsTotal = new Counter({
      name: 'knowledge_errors_total',
      help: 'Total number of errors in knowledge service',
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

    this.logger.log('Knowledge Service Prometheus metrics initialized');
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

  // Knowledge Search Metric Helpers
  recordKnowledgeSearch(
    tenantId: string,
    searchType: string,
    durationSeconds: number,
    resultCount: number,
  ): void {
    this.knowledgeSearchDuration.observe({ tenant_id: tenantId, search_type: searchType }, durationSeconds);
    const resultBucket = resultCount === 0 ? '0' : resultCount <= 5 ? '1-5' : '5+';
    this.knowledgeSearchTotal.inc({ tenant_id: tenantId, result_count: resultBucket });
  }

  recordChunksProcessed(tenantId: string, operation: string, count: number): void {
    this.knowledgeChunksTotal.inc({ tenant_id: tenantId, operation }, count);
  }

  setDocumentCount(tenantId: string, type: string, count: number): void {
    this.knowledgeDocumentsTotal.set({ tenant_id: tenantId, type }, count);
  }

  // Document Processing Metric Helpers
  recordDocumentUpload(tenantId: string, type: string, status: 'success' | 'failure'): void {
    this.documentUploadTotal.inc({ tenant_id: tenantId, type, status });
  }

  recordDocumentProcessing(tenantId: string, type: string, durationSeconds: number): void {
    this.documentProcessingDuration.observe({ tenant_id: tenantId, type }, durationSeconds);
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
