/**
 * Health check response DTOs
 */

export type HealthStatus = 'healthy' | 'unhealthy';

export interface ComponentStatus {
  status: HealthStatus;
}

export interface DatabaseComponentStatus extends ComponentStatus {
  latency: number;
  error?: 'timeout' | 'connection_error';
}

export interface MemoryComponentStatus extends ComponentStatus {
  heapUsed: string;
  heapTotal: string;
  rss?: string;
  threshold?: string;
}

export interface CacheComponentStatus extends ComponentStatus {
  latency: number;
  driver: 'memory' | 'redis';
  error?: 'timeout' | 'connection_error';
}

export interface HealthComponents {
  database: DatabaseComponentStatus;
  memory: MemoryComponentStatus;
  cache?: CacheComponentStatus;
}

export interface HealthResponse {
  status: HealthStatus;
  timestamp: string;
  uptime: number;
}

export interface ReadinessResponse extends HealthResponse {
  components: HealthComponents;
}

export interface LivenessResponse extends HealthResponse {
  service: string;
}
