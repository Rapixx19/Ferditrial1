import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../database/prisma.service.js';
import { CacheService } from '../cache/cache.service.js';
import type {
  HealthStatus,
  DatabaseComponentStatus,
  MemoryComponentStatus,
  CacheComponentStatus,
  HealthComponents,
  LivenessResponse,
  ReadinessResponse,
} from './dto/health.dto.js';

// Default configuration constants
const DEFAULT_HEALTH_CHECK_TIMEOUT_MS = 5000;
const DEFAULT_MEMORY_THRESHOLD = 0.9;

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);
  private readonly startTime = Date.now();
  private readonly cacheDriver: 'memory' | 'redis';
  private readonly healthCheckTimeoutMs: number;
  private readonly memoryThreshold: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
    private readonly config: ConfigService,
  ) {
    this.cacheDriver = this.config.get<string>('CACHE_DRIVER', 'memory') as 'memory' | 'redis';
    this.healthCheckTimeoutMs = this.config.get<number>(
      'HEALTH_CHECK_TIMEOUT_MS',
      DEFAULT_HEALTH_CHECK_TIMEOUT_MS,
    );
    this.memoryThreshold = this.config.get<number>(
      'HEALTH_MEMORY_THRESHOLD',
      DEFAULT_MEMORY_THRESHOLD,
    );
  }

  /**
   * Create a timeout promise that rejects after specified milliseconds
   */
  private createTimeout<T>(ms: number, errorMessage: string): Promise<T> {
    return new Promise((_, reject) => {
      setTimeout(() => reject(new Error(errorMessage)), ms);
    });
  }

  /**
   * Basic liveness check - returns healthy if the server is running
   */
  getLiveness(): LivenessResponse {
    return {
      status: 'healthy',
      service: 'api-gateway',
      timestamp: new Date().toISOString(),
      uptime: this.getUptime(),
    };
  }

  /**
   * Comprehensive readiness check - verifies database connection, cache, and memory usage
   */
  async getReadiness(): Promise<ReadinessResponse> {
    const [databaseStatus, memoryStatus, cacheStatus] = await Promise.all([
      this.checkDatabase(),
      this.checkMemory(),
      this.checkCache(),
    ]);

    const components: HealthComponents = {
      database: databaseStatus,
      memory: memoryStatus,
      cache: cacheStatus,
    };

    // Overall status is unhealthy if any critical component is unhealthy
    // Cache is considered critical if using Redis driver
    const cacheHealthy = this.cacheDriver === 'memory' || cacheStatus.status === 'healthy';
    const overallStatus: HealthStatus =
      databaseStatus.status === 'healthy' &&
      memoryStatus.status === 'healthy' &&
      cacheHealthy
        ? 'healthy'
        : 'unhealthy';

    return {
      status: overallStatus,
      timestamp: new Date().toISOString(),
      uptime: this.getUptime(),
      components,
    };
  }

  /**
   * Check database connectivity and measure latency
   * Uses Promise.race with timeout to prevent hanging checks
   */
  private async checkDatabase(): Promise<DatabaseComponentStatus> {
    const startTime = Date.now();

    try {
      // Race between the actual query and a timeout
      await Promise.race([
        this.prisma.$queryRaw`SELECT 1`,
        this.createTimeout<void>(
          this.healthCheckTimeoutMs,
          `Database health check timed out after ${this.healthCheckTimeoutMs}ms`,
        ),
      ]);
      const latency = Date.now() - startTime;

      return {
        status: 'healthy',
        latency,
      };
    } catch (error) {
      const latency = Date.now() - startTime;
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      const isTimeout = errorMessage.includes('timed out');

      this.logger.error(
        `Database health check failed: ${errorMessage}`,
        isTimeout ? undefined : error,
      );

      return {
        status: 'unhealthy',
        latency,
        error: isTimeout ? 'timeout' : 'connection_error',
      };
    }
  }

  /**
   * Check cache connectivity (in-memory or Redis)
   * Uses Promise.race with timeout to prevent hanging checks
   */
  private async checkCache(): Promise<CacheComponentStatus> {
    const startTime = Date.now();

    try {
      // Race between the actual ping and a timeout
      const isConnected = await Promise.race([
        this.cache.ping(),
        this.createTimeout<boolean>(
          this.healthCheckTimeoutMs,
          `Cache health check timed out after ${this.healthCheckTimeoutMs}ms`,
        ),
      ]);
      const latency = Date.now() - startTime;

      return {
        status: isConnected ? 'healthy' : 'unhealthy',
        latency,
        driver: this.cacheDriver,
      };
    } catch (error) {
      const latency = Date.now() - startTime;
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      const isTimeout = errorMessage.includes('timed out');

      this.logger.error(
        `Cache health check failed: ${errorMessage}`,
        isTimeout ? undefined : error,
      );

      return {
        status: 'unhealthy',
        latency,
        driver: this.cacheDriver,
        error: isTimeout ? 'timeout' : 'connection_error',
      };
    }
  }

  /**
   * Check memory usage
   * Considers unhealthy if heap usage exceeds configurable threshold (default 90%)
   */
  private async checkMemory(): Promise<MemoryComponentStatus> {
    const memoryUsage = process.memoryUsage();
    const heapUsed = memoryUsage.heapUsed;
    const heapTotal = memoryUsage.heapTotal;
    const rss = memoryUsage.rss;

    // Consider unhealthy if heap usage exceeds configured threshold
    const heapUsageRatio = heapUsed / heapTotal;
    const status: HealthStatus = heapUsageRatio < this.memoryThreshold ? 'healthy' : 'unhealthy';

    if (status === 'unhealthy') {
      this.logger.warn(
        `High memory usage detected: ${this.formatBytes(heapUsed)} / ${this.formatBytes(heapTotal)} (${Math.round(heapUsageRatio * 100)}%) - threshold: ${Math.round(this.memoryThreshold * 100)}%`,
      );
    }

    return {
      status,
      heapUsed: this.formatBytes(heapUsed),
      heapTotal: this.formatBytes(heapTotal),
      rss: this.formatBytes(rss),
      threshold: `${Math.round(this.memoryThreshold * 100)}%`,
    };
  }

  /**
   * Get process uptime in seconds
   */
  private getUptime(): number {
    return Math.floor((Date.now() - this.startTime) / 1000);
  }

  /**
   * Format bytes to human-readable string (e.g., "150MB")
   */
  private formatBytes(bytes: number): string {
    const mb = bytes / (1024 * 1024);
    return `${Math.round(mb)}MB`;
  }
}
