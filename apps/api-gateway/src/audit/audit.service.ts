import 'reflect-metadata';
import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service.js';
import {
  CreateAuditLogDto,
  QueryAuditLogsDto,
  AuditLogResponse,
  AuditLogListResponse,
  AuditStatsResponse,
  AuditAction,
  AuditResource,
  SENSITIVE_FIELDS,
} from './dto/audit.dto.js';

/**
 * Service responsible for managing audit logs.
 * Provides methods for creating, querying, and analyzing audit trail data.
 *
 * Note: Audit logs are stored in a JSON field on the Tenant model or in a
 * dedicated audit_logs table if available. This implementation uses
 * raw SQL queries with Prisma's $queryRaw for flexibility.
 */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  /**
   * In-memory buffer for batch inserting audit logs.
   * Logs are flushed to the database periodically or when buffer is full.
   */
  private auditBuffer: CreateAuditLogDto[] = [];
  private readonly BUFFER_SIZE = 100;
  private readonly FLUSH_INTERVAL_MS = 5000;
  private flushTimer: NodeJS.Timeout | null = null;

  constructor(private readonly prisma: PrismaService) {
    // Start the periodic flush timer
    this.startFlushTimer();
  }

  /**
   * Creates a new audit log entry.
   * The entry is buffered and written to the database in batches for performance.
   *
   * @param dto - The audit log data to create
   */
  async create(dto: CreateAuditLogDto): Promise<void> {
    // Sanitize request body before storing
    const sanitizedDto: CreateAuditLogDto = {
      ...dto,
      requestBody: dto.requestBody ? this.sanitizeRequestBody(dto.requestBody) : undefined,
    };

    this.auditBuffer.push(sanitizedDto);

    // Flush if buffer is full
    if (this.auditBuffer.length >= this.BUFFER_SIZE) {
      await this.flushBuffer();
    }
  }

  /**
   * Creates an audit log entry immediately without buffering.
   * Use this for critical events that must be logged synchronously.
   *
   * @param dto - The audit log data to create
   * @returns The created audit log entry
   */
  async createImmediate(dto: CreateAuditLogDto): Promise<AuditLogResponse> {
    const sanitizedDto = {
      ...dto,
      requestBody: dto.requestBody ? this.sanitizeRequestBody(dto.requestBody) : null,
    };

    try {
      const result = await this.prisma.$queryRaw<AuditLogResponse[]>`
        INSERT INTO audit_logs (
          id, tenant_id, user_id, action, resource, resource_id,
          request_path, request_method, request_body, response_status,
          ip_address, user_agent, duration_ms, error_message, metadata, created_at
        ) VALUES (
          gen_random_uuid(),
          ${sanitizedDto.tenantId ?? null}::uuid,
          ${sanitizedDto.userId ?? null}::uuid,
          ${sanitizedDto.action},
          ${sanitizedDto.resource},
          ${sanitizedDto.resourceId ?? null}::uuid,
          ${sanitizedDto.requestPath},
          ${sanitizedDto.requestMethod},
          ${sanitizedDto.requestBody ? JSON.stringify(sanitizedDto.requestBody) : null}::jsonb,
          ${sanitizedDto.responseStatus ?? null},
          ${sanitizedDto.ipAddress ?? null},
          ${sanitizedDto.userAgent ?? null},
          ${sanitizedDto.durationMs ?? null},
          ${sanitizedDto.errorMessage ?? null},
          ${sanitizedDto.metadata ? JSON.stringify(sanitizedDto.metadata) : null}::jsonb,
          NOW()
        )
        RETURNING
          id, tenant_id as "tenantId", user_id as "userId", action, resource,
          resource_id as "resourceId", request_path as "requestPath",
          request_method as "requestMethod", request_body as "requestBody",
          response_status as "responseStatus", ip_address as "ipAddress",
          user_agent as "userAgent", duration_ms as "durationMs",
          error_message as "errorMessage", metadata, created_at as "createdAt"
      `;

      return this.mapToResponse(result[0]);
    } catch (error) {
      // If the audit_logs table doesn't exist, log to console and continue
      this.logger.warn(`Failed to create audit log: ${(error as Error).message}`);
      this.logger.debug('Audit log data:', sanitizedDto);

      // Return a mock response for graceful degradation
      return {
        id: 'pending',
        tenantId: sanitizedDto.tenantId ?? null,
        userId: sanitizedDto.userId ?? null,
        action: sanitizedDto.action,
        resource: sanitizedDto.resource,
        resourceId: sanitizedDto.resourceId ?? null,
        requestPath: sanitizedDto.requestPath,
        requestMethod: sanitizedDto.requestMethod,
        requestBody: sanitizedDto.requestBody ?? null,
        responseStatus: sanitizedDto.responseStatus ?? null,
        ipAddress: sanitizedDto.ipAddress ?? null,
        userAgent: sanitizedDto.userAgent ?? null,
        durationMs: sanitizedDto.durationMs ?? null,
        errorMessage: sanitizedDto.errorMessage ?? null,
        metadata: sanitizedDto.metadata ?? null,
        createdAt: new Date(),
      };
    }
  }

  /**
   * Queries audit logs with optional filters and pagination.
   *
   * @param query - Query parameters for filtering and pagination
   * @returns Paginated list of audit logs
   */
  async findAll(query: QueryAuditLogsDto): Promise<AuditLogListResponse> {
    const { page = 1, limit = 50 } = query;
    const offset = (page - 1) * limit;

    try {
      // Build WHERE conditions dynamically
      const conditions: string[] = ['1=1'];
      const params: (string | number | Date | null)[] = [];
      let paramIndex = 1;

      if (query.tenantId) {
        conditions.push(`tenant_id = $${paramIndex}::uuid`);
        params.push(query.tenantId);
        paramIndex++;
      }

      if (query.userId) {
        conditions.push(`user_id = $${paramIndex}::uuid`);
        params.push(query.userId);
        paramIndex++;
      }

      if (query.action) {
        conditions.push(`action = $${paramIndex}`);
        params.push(query.action);
        paramIndex++;
      }

      if (query.resource) {
        conditions.push(`resource = $${paramIndex}`);
        params.push(query.resource);
        paramIndex++;
      }

      if (query.resourceId) {
        conditions.push(`resource_id = $${paramIndex}::uuid`);
        params.push(query.resourceId);
        paramIndex++;
      }

      if (query.startDate) {
        conditions.push(`created_at >= $${paramIndex}::timestamp`);
        params.push(query.startDate);
        paramIndex++;
      }

      if (query.endDate) {
        conditions.push(`created_at <= $${paramIndex}::timestamp`);
        params.push(query.endDate);
        paramIndex++;
      }

      if (query.ipAddress) {
        conditions.push(`ip_address = $${paramIndex}`);
        params.push(query.ipAddress);
        paramIndex++;
      }

      if (query.responseStatus) {
        conditions.push(`response_status = $${paramIndex}`);
        params.push(query.responseStatus);
        paramIndex++;
      }

      const whereClause = conditions.join(' AND ');

      // Use Prisma's $queryRawUnsafe for dynamic queries
      const countQuery = `SELECT COUNT(*)::int as count FROM audit_logs WHERE ${whereClause}`;
      const dataQuery = `
        SELECT
          id, tenant_id as "tenantId", user_id as "userId", action, resource,
          resource_id as "resourceId", request_path as "requestPath",
          request_method as "requestMethod", request_body as "requestBody",
          response_status as "responseStatus", ip_address as "ipAddress",
          user_agent as "userAgent", duration_ms as "durationMs",
          error_message as "errorMessage", metadata, created_at as "createdAt"
        FROM audit_logs
        WHERE ${whereClause}
        ORDER BY created_at DESC
        LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
      `;

      const countParams = [...params];
      const dataParams = [...params, limit, offset];

      const [countResult, dataResult] = await Promise.all([
        this.prisma.$queryRawUnsafe<[{ count: number }]>(countQuery, ...countParams),
        this.prisma.$queryRawUnsafe<AuditLogResponse[]>(dataQuery, ...dataParams),
      ]);

      const total = countResult[0]?.count ?? 0;

      return {
        data: dataResult.map(this.mapToResponse),
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      };
    } catch (error) {
      this.logger.warn(`Failed to query audit logs: ${(error as Error).message}`);
      // Return empty result for graceful degradation
      return {
        data: [],
        total: 0,
        page,
        limit,
        totalPages: 0,
      };
    }
  }

  /**
   * Retrieves a single audit log by ID.
   *
   * @param id - The audit log ID
   * @returns The audit log entry or null if not found
   */
  async findOne(id: string): Promise<AuditLogResponse | null> {
    try {
      const result = await this.prisma.$queryRaw<AuditLogResponse[]>`
        SELECT
          id, tenant_id as "tenantId", user_id as "userId", action, resource,
          resource_id as "resourceId", request_path as "requestPath",
          request_method as "requestMethod", request_body as "requestBody",
          response_status as "responseStatus", ip_address as "ipAddress",
          user_agent as "userAgent", duration_ms as "durationMs",
          error_message as "errorMessage", metadata, created_at as "createdAt"
        FROM audit_logs
        WHERE id = ${id}::uuid
      `;

      if (result.length === 0) {
        return null;
      }

      return this.mapToResponse(result[0]);
    } catch (error) {
      this.logger.warn(`Failed to find audit log: ${(error as Error).message}`);
      return null;
    }
  }

  /**
   * Gets audit statistics for a given time period.
   *
   * @param tenantId - Optional tenant ID to filter stats
   * @param startDate - Start of the date range
   * @param endDate - End of the date range
   * @returns Aggregated statistics
   */
  async getStats(tenantId?: string, startDate?: Date, endDate?: Date): Promise<AuditStatsResponse> {
    const now = new Date();
    const defaultStart = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000); // 30 days ago

    const start = startDate ?? defaultStart;
    const end = endDate ?? now;

    try {
      const tenantCondition = tenantId
        ? Prisma.sql`AND tenant_id = ${tenantId}::uuid`
        : Prisma.empty;

      const [statsResult] = await this.prisma.$queryRaw<
        Array<{
          totalLogs: bigint;
          errorCount: bigint;
          uniqueUsers: bigint;
          uniqueIps: bigint;
          avgDuration: number | null;
        }>
      >`
        SELECT
          COUNT(*)::bigint as "totalLogs",
          COUNT(CASE WHEN response_status >= 400 THEN 1 END)::bigint as "errorCount",
          COUNT(DISTINCT user_id)::bigint as "uniqueUsers",
          COUNT(DISTINCT ip_address)::bigint as "uniqueIps",
          AVG(duration_ms)::float as "avgDuration"
        FROM audit_logs
        WHERE created_at >= ${start} AND created_at <= ${end}
        ${tenantCondition}
      `;

      const actionCountsResult = await this.prisma.$queryRaw<
        Array<{ action: string; count: bigint }>
      >`
        SELECT action, COUNT(*)::bigint as count
        FROM audit_logs
        WHERE created_at >= ${start} AND created_at <= ${end}
        ${tenantCondition}
        GROUP BY action
      `;

      const resourceCountsResult = await this.prisma.$queryRaw<
        Array<{ resource: string; count: bigint }>
      >`
        SELECT resource, COUNT(*)::bigint as count
        FROM audit_logs
        WHERE created_at >= ${start} AND created_at <= ${end}
        ${tenantCondition}
        GROUP BY resource
      `;

      // Build action counts object
      const actionCounts = Object.values(AuditAction).reduce(
        (acc, action) => {
          acc[action] = 0;
          return acc;
        },
        {} as Record<AuditAction, number>,
      );
      for (const row of actionCountsResult) {
        actionCounts[row.action as AuditAction] = Number(row.count);
      }

      // Build resource counts object
      const resourceCounts = Object.values(AuditResource).reduce(
        (acc, resource) => {
          acc[resource] = 0;
          return acc;
        },
        {} as Record<AuditResource, number>,
      );
      for (const row of resourceCountsResult) {
        resourceCounts[row.resource as AuditResource] = Number(row.count);
      }

      return {
        totalLogs: Number(statsResult?.totalLogs ?? 0),
        actionCounts,
        resourceCounts,
        errorCount: Number(statsResult?.errorCount ?? 0),
        uniqueUsers: Number(statsResult?.uniqueUsers ?? 0),
        uniqueIps: Number(statsResult?.uniqueIps ?? 0),
        averageDurationMs: statsResult?.avgDuration ?? 0,
        dateRange: {
          start,
          end,
        },
      };
    } catch (error) {
      this.logger.warn(`Failed to get audit stats: ${(error as Error).message}`);
      // Return empty stats for graceful degradation
      return {
        totalLogs: 0,
        actionCounts: Object.values(AuditAction).reduce(
          (acc, action) => {
            acc[action] = 0;
            return acc;
          },
          {} as Record<AuditAction, number>,
        ),
        resourceCounts: Object.values(AuditResource).reduce(
          (acc, resource) => {
            acc[resource] = 0;
            return acc;
          },
          {} as Record<AuditResource, number>,
        ),
        errorCount: 0,
        uniqueUsers: 0,
        uniqueIps: 0,
        averageDurationMs: 0,
        dateRange: { start, end },
      };
    }
  }

  /**
   * Deletes audit logs older than the specified retention period.
   * Should be called periodically via a scheduled task.
   *
   * @param retentionDays - Number of days to retain logs (default: 90)
   * @returns Number of deleted records
   */
  async cleanupOldLogs(retentionDays: number = 90): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - retentionDays);

    try {
      const result = await this.prisma.$executeRaw`
        DELETE FROM audit_logs
        WHERE created_at < ${cutoffDate}
      `;

      this.logger.log(`Cleaned up ${result} audit logs older than ${retentionDays} days`);
      return result;
    } catch (error) {
      this.logger.warn(`Failed to cleanup audit logs: ${(error as Error).message}`);
      return 0;
    }
  }

  /**
   * Sanitizes request body by redacting sensitive fields.
   *
   * @param body - The request body to sanitize
   * @returns Sanitized request body with sensitive fields redacted
   */
  private sanitizeRequestBody(body: Record<string, unknown>): Record<string, unknown> {
    const sanitized = { ...body };

    const redactField = (obj: Record<string, unknown>, key: string): void => {
      if (key in obj) {
        obj[key] = '[REDACTED]';
      }
    };

    const processObject = (obj: Record<string, unknown>): void => {
      for (const key of Object.keys(obj)) {
        const lowerKey = key.toLowerCase();

        // Check if key matches any sensitive field
        if (SENSITIVE_FIELDS.some((field) => lowerKey.includes(field.toLowerCase()))) {
          redactField(obj, key);
          continue;
        }

        // Recursively process nested objects
        if (obj[key] && typeof obj[key] === 'object' && !Array.isArray(obj[key])) {
          processObject(obj[key] as Record<string, unknown>);
        }

        // Process arrays of objects
        if (Array.isArray(obj[key])) {
          for (const item of obj[key] as unknown[]) {
            if (item && typeof item === 'object') {
              processObject(item as Record<string, unknown>);
            }
          }
        }
      }
    };

    processObject(sanitized);
    return sanitized;
  }

  /**
   * Maps raw database result to AuditLogResponse interface.
   */
  private mapToResponse(row: AuditLogResponse): AuditLogResponse {
    return {
      id: row.id,
      tenantId: row.tenantId,
      userId: row.userId,
      action: row.action,
      resource: row.resource,
      resourceId: row.resourceId,
      requestPath: row.requestPath,
      requestMethod: row.requestMethod,
      requestBody: row.requestBody,
      responseStatus: row.responseStatus,
      ipAddress: row.ipAddress,
      userAgent: row.userAgent,
      durationMs: row.durationMs,
      errorMessage: row.errorMessage,
      metadata: row.metadata,
      createdAt: row.createdAt,
    };
  }

  /**
   * Flushes the audit buffer to the database.
   */
  private async flushBuffer(): Promise<void> {
    if (this.auditBuffer.length === 0) {
      return;
    }

    const logsToInsert = [...this.auditBuffer];
    this.auditBuffer = [];

    try {
      // Build bulk insert query
      const values = logsToInsert.map((log) => {
        return `(
          gen_random_uuid(),
          ${log.tenantId ? `'${log.tenantId}'::uuid` : 'NULL'},
          ${log.userId ? `'${log.userId}'::uuid` : 'NULL'},
          '${log.action}',
          '${log.resource}',
          ${log.resourceId ? `'${log.resourceId}'::uuid` : 'NULL'},
          '${this.escapeString(log.requestPath)}',
          '${log.requestMethod}',
          ${log.requestBody ? `'${this.escapeString(JSON.stringify(log.requestBody))}'::jsonb` : 'NULL'},
          ${log.responseStatus ?? 'NULL'},
          ${log.ipAddress ? `'${this.escapeString(log.ipAddress)}'` : 'NULL'},
          ${log.userAgent ? `'${this.escapeString(log.userAgent)}'` : 'NULL'},
          ${log.durationMs ?? 'NULL'},
          ${log.errorMessage ? `'${this.escapeString(log.errorMessage)}'` : 'NULL'},
          ${log.metadata ? `'${this.escapeString(JSON.stringify(log.metadata))}'::jsonb` : 'NULL'},
          NOW()
        )`;
      });

      await this.prisma.$executeRawUnsafe(`
        INSERT INTO audit_logs (
          id, tenant_id, user_id, action, resource, resource_id,
          request_path, request_method, request_body, response_status,
          ip_address, user_agent, duration_ms, error_message, metadata, created_at
        ) VALUES ${values.join(', ')}
      `);

      this.logger.debug(`Flushed ${logsToInsert.length} audit logs to database`);
    } catch (error) {
      this.logger.warn(`Failed to flush audit buffer: ${(error as Error).message}`);
      // Log to console as fallback
      this.logger.debug('Buffered audit logs:', logsToInsert);
    }
  }

  /**
   * Escapes a string for safe SQL insertion.
   */
  private escapeString(str: string): string {
    return str.replace(/'/g, "''");
  }

  /**
   * Starts the periodic flush timer.
   */
  private startFlushTimer(): void {
    this.flushTimer = setInterval(async () => {
      await this.flushBuffer();
    }, this.FLUSH_INTERVAL_MS);
  }

  /**
   * Stops the flush timer and flushes remaining logs.
   * Called during module destroy.
   */
  async onModuleDestroy(): Promise<void> {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
      this.flushTimer = null;
    }
    await this.flushBuffer();
  }
}
