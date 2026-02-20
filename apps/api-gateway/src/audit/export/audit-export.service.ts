import 'reflect-metadata';
import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditLogResponse } from '../dto/audit.dto.js';
import {
  AuditExportDto,
  AuditExportFormat,
  AuditExportResult,
  AuditExportCsvRow,
  AuditExportJsonEntry,
  AUDIT_EXPORT_CSV_COLUMNS,
  MAX_EXPORT_RECORDS,
  EXPORT_MIME_TYPES,
  EXPORT_FILE_EXTENSIONS,
} from './dto/audit-export.dto.js';

/**
 * Service for exporting audit logs in various formats.
 *
 * Supports:
 * - CSV format export with configurable columns
 * - JSON format export with full metadata
 * - Date range and filter-based exports
 */
@Injectable()
export class AuditExportService {
  private readonly logger = new Logger(AuditExportService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Export audit logs based on provided configuration.
   *
   * @param exportDto - Export configuration including format, filters, and pagination
   * @returns Export result with content or download URL
   */
  async exportAuditLogs(exportDto: AuditExportDto): Promise<AuditExportResult> {
    const {
      format = AuditExportFormat.CSV,
      limit = 10000,
      offset = 0,
      includeMetadata = false,
    } = exportDto;

    // Validate limit
    if (limit > MAX_EXPORT_RECORDS) {
      throw new BadRequestException(`Export limit cannot exceed ${MAX_EXPORT_RECORDS} records`);
    }

    try {
      // Fetch audit logs based on filters
      const auditLogs = await this.fetchAuditLogs(exportDto, limit, offset);

      if (auditLogs.length === 0) {
        return this.createEmptyExportResult(format);
      }

      // Generate export content based on format
      let content: string | Buffer;
      switch (format) {
        case AuditExportFormat.CSV:
          content = this.generateCsvContent(auditLogs);
          break;
        case AuditExportFormat.JSON:
          content = this.generateJsonContent(auditLogs, includeMetadata);
          break;
        case AuditExportFormat.XLSX:
          // XLSX requires additional library - fall back to CSV for now
          this.logger.warn('XLSX export not fully implemented, falling back to CSV');
          content = this.generateCsvContent(auditLogs);
          break;
        default:
          content = this.generateCsvContent(auditLogs);
      }

      const contentBuffer = Buffer.from(content);
      const filename = this.generateFilename(format);
      const mimeType = EXPORT_MIME_TYPES[format] || EXPORT_MIME_TYPES[AuditExportFormat.CSV];

      // Return content inline
      return {
        success: true,
        format,
        totalRecords: auditLogs.length,
        content: content.toString(),
        filename,
        mimeType,
        sizeBytes: contentBuffer.length,
      };
    } catch (error) {
      this.logger.error(
        `Failed to export audit logs: ${(error as Error).message}`,
        (error as Error).stack,
      );

      return {
        success: false,
        format,
        totalRecords: 0,
        filename: this.generateFilename(format),
        mimeType: EXPORT_MIME_TYPES[format],
        error: (error as Error).message,
      };
    }
  }

  /**
   * Build parameterized WHERE clause for audit log queries.
   *
   * SECURITY: This method uses parameterized queries to prevent SQL injection.
   * - Column names are hardcoded constants (never from user input)
   * - All user-provided values are passed as positional parameters
   * - The WHERE clause only contains parameter placeholders ($1, $2, etc.)
   *
   * @returns Object with whereClause string and params array
   */
  private buildWhereClause(exportDto: AuditExportDto): {
    whereClause: string;
    params: (string | number | Date | null)[];
    nextParamIndex: number;
  } {
    // SECURITY: conditions array only contains hardcoded column names and parameter placeholders
    const conditions: string[] = ['1=1'];
    const params: (string | number | Date | null)[] = [];
    let paramIndex = 1;

    // Each filter adds a parameterized condition with hardcoded column name
    if (exportDto.tenantId) {
      conditions.push(`tenant_id = $${paramIndex}::uuid`);
      params.push(exportDto.tenantId);
      paramIndex++;
    }

    if (exportDto.userId) {
      conditions.push(`user_id = $${paramIndex}::uuid`);
      params.push(exportDto.userId);
      paramIndex++;
    }

    if (exportDto.action) {
      conditions.push(`action = $${paramIndex}`);
      params.push(exportDto.action);
      paramIndex++;
    }

    if (exportDto.resource) {
      conditions.push(`resource = $${paramIndex}`);
      params.push(exportDto.resource);
      paramIndex++;
    }

    if (exportDto.startDate) {
      conditions.push(`created_at >= $${paramIndex}::timestamp`);
      params.push(exportDto.startDate);
      paramIndex++;
    }

    if (exportDto.endDate) {
      conditions.push(`created_at <= $${paramIndex}::timestamp`);
      params.push(exportDto.endDate);
      paramIndex++;
    }

    if (exportDto.responseStatus) {
      conditions.push(`response_status = $${paramIndex}`);
      params.push(exportDto.responseStatus);
      paramIndex++;
    }

    return {
      whereClause: conditions.join(' AND '),
      params,
      nextParamIndex: paramIndex,
    };
  }

  /**
   * Fetch audit logs from the database with filters.
   *
   * SECURITY: Uses parameterized queries - see buildWhereClause() for details.
   */
  private async fetchAuditLogs(
    exportDto: AuditExportDto,
    limit: number,
    offset: number,
  ): Promise<AuditLogResponse[]> {
    const { whereClause, params, nextParamIndex } = this.buildWhereClause(exportDto);

    // SECURITY: Query string uses only hardcoded column names and parameter placeholders
    const query = `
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
      LIMIT $${nextParamIndex} OFFSET $${nextParamIndex + 1}
    `;

    // SECURITY: All user values are passed as parameters, not interpolated into query
    const queryParams = [...params, limit, offset];

    try {
      const results = await this.prisma.$queryRawUnsafe<AuditLogResponse[]>(query, ...queryParams);
      return results;
    } catch (error) {
      this.logger.warn(`Failed to fetch audit logs for export: ${(error as Error).message}`);
      return [];
    }
  }

  /**
   * Generate CSV content from audit logs.
   */
  private generateCsvContent(auditLogs: AuditLogResponse[]): string {
    // Create CSV header
    const header = AUDIT_EXPORT_CSV_COLUMNS.join(',');

    // Map audit logs to CSV rows
    const rows = auditLogs.map((log) => {
      const row: AuditExportCsvRow = {
        timestamp: log.createdAt?.toISOString() || new Date().toISOString(),
        action: log.action,
        resource: log.resource,
        resourceId: log.resourceId,
        userId: log.userId,
        userName: this.extractUserName(log),
        tenantId: log.tenantId,
        requestMethod: log.requestMethod,
        requestPath: log.requestPath,
        responseStatus: log.responseStatus,
        ipAddress: log.ipAddress,
        durationMs: log.durationMs,
        errorMessage: log.errorMessage,
      };

      return AUDIT_EXPORT_CSV_COLUMNS.map((col) => {
        const value = row[col as keyof AuditExportCsvRow];
        return this.escapeCsvValue(value);
      }).join(',');
    });

    return [header, ...rows].join('\n');
  }

  /**
   * Generate JSON content from audit logs.
   */
  private generateJsonContent(auditLogs: AuditLogResponse[], includeMetadata: boolean): string {
    const entries: AuditExportJsonEntry[] = auditLogs.map((log) => {
      const entry: AuditExportJsonEntry = {
        ...log,
        userName: this.extractUserName(log),
      };

      // Remove metadata if not requested
      if (!includeMetadata) {
        delete (entry as unknown as Record<string, unknown>).metadata;
        delete (entry as unknown as Record<string, unknown>).requestBody;
        delete (entry as unknown as Record<string, unknown>).userAgent;
      }

      return entry;
    });

    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        totalRecords: entries.length,
        data: entries,
      },
      null,
      2,
    );
  }

  /**
   * Extract user name from audit log metadata if available.
   */
  private extractUserName(log: AuditLogResponse): string | null {
    if (log.metadata && typeof log.metadata === 'object') {
      const metadata = log.metadata as Record<string, unknown>;
      if (typeof metadata.userName === 'string') {
        return metadata.userName;
      }
      if (typeof metadata.userEmail === 'string') {
        return metadata.userEmail;
      }
    }
    return null;
  }

  /**
   * Escape a value for safe CSV inclusion.
   */
  private escapeCsvValue(value: string | number | null | undefined): string {
    if (value === null || value === undefined) {
      return '';
    }

    const stringValue = String(value);

    // Check if the value needs quoting
    if (
      stringValue.includes(',') ||
      stringValue.includes('"') ||
      stringValue.includes('\n') ||
      stringValue.includes('\r')
    ) {
      // Escape double quotes by doubling them
      const escaped = stringValue.replace(/"/g, '""');
      return `"${escaped}"`;
    }

    return stringValue;
  }

  /**
   * Generate a filename for the export.
   */
  private generateFilename(format: AuditExportFormat): string {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const extension = EXPORT_FILE_EXTENSIONS[format] || 'csv';
    return `audit-export-${timestamp}.${extension}`;
  }

  /**
   * Create an empty export result.
   */
  private createEmptyExportResult(format: AuditExportFormat): AuditExportResult {
    const filename = this.generateFilename(format);
    const mimeType = EXPORT_MIME_TYPES[format];

    if (format === AuditExportFormat.JSON) {
      return {
        success: true,
        format,
        totalRecords: 0,
        content: JSON.stringify(
          { exportedAt: new Date().toISOString(), totalRecords: 0, data: [] },
          null,
          2,
        ),
        filename,
        mimeType,
        sizeBytes: 0,
      };
    }

    return {
      success: true,
      format,
      totalRecords: 0,
      content: AUDIT_EXPORT_CSV_COLUMNS.join(','),
      filename,
      mimeType,
      sizeBytes: 0,
    };
  }

  /**
   * Get export count estimate for a given filter set.
   * Useful for UI to show expected export size before initiating export.
   *
   * SECURITY: Uses parameterized queries - see buildWhereClause() for details.
   */
  async getExportCountEstimate(exportDto: AuditExportDto): Promise<number> {
    const { whereClause, params } = this.buildWhereClause(exportDto);

    // SECURITY: Query string uses only hardcoded column names and parameter placeholders
    const countQuery = `SELECT COUNT(*)::int as count FROM audit_logs WHERE ${whereClause}`;

    try {
      // SECURITY: All user values are passed as parameters, not interpolated into query
      const result = await this.prisma.$queryRawUnsafe<[{ count: number }]>(countQuery, ...params);
      return result[0]?.count ?? 0;
    } catch (error) {
      this.logger.warn(`Failed to get export count estimate: ${(error as Error).message}`);
      return 0;
    }
  }
}
