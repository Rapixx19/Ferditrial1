import { Global, Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { AuditService } from './audit.service.js';
import { AuditController } from './audit.controller.js';
import { AuditInterceptor } from './audit.interceptor.js';
import { AuditExportService } from './export/audit-export.service.js';

/**
 * Global module for audit logging functionality.
 *
 * This module provides:
 * - AuditService: Core service for creating and querying audit logs
 * - AuditController: REST API endpoints for audit log management
 * - AuditInterceptor: Automatic request logging interceptor (registered globally)
 *
 * The module is marked as @Global so the AuditService can be injected
 * into any other module without explicit imports.
 *
 * @example
 * // The AuditService is automatically available throughout the app
 * @Injectable()
 * export class MyService {
 *   constructor(private readonly auditService: AuditService) {}
 *
 *   async performAction() {
 *     // Custom audit logging for specific business events
 *     await this.auditService.createImmediate({
 *       action: AuditAction.SYNC,
 *       resource: AuditResource.CRM_INTEGRATION,
 *       tenantId: '...',
 *       userId: '...',
 *       requestPath: '/crm/sync',
 *       requestMethod: 'POST',
 *       metadata: { syncType: 'full', recordCount: 100 },
 *     });
 *   }
 * }
 */
@Global()
@Module({
  imports: [],
  controllers: [AuditController],
  providers: [
    AuditService,
    AuditExportService,
    // Register the interceptor globally using NestJS's dependency injection
    {
      provide: APP_INTERCEPTOR,
      useFactory: (auditService: AuditService) => {
        return new AuditInterceptor(auditService, {
          // Configure excluded paths
          excludePaths: [
            /^\/health/i,
            /^\/metrics/i,
            /^\/favicon\.ico/i,
            /^\/api-docs/i,
            /^\/swagger/i,
            /^\/audit/i, // Don't log audit endpoint access to prevent recursion
          ],
          // Configure excluded methods
          excludeMethods: ['OPTIONS', 'HEAD'],
          // Log request bodies (sensitive data is automatically sanitized)
          logRequestBody: true,
          // Limit request body size to log (10KB)
          maxBodySize: 10240,
        });
      },
      inject: [AuditService],
    },
  ],
  exports: [AuditService, AuditExportService],
})
export class AuditModule {}

// Re-export commonly used types for convenience
export { AuditService } from './audit.service.js';
export { AuditExportService } from './export/audit-export.service.js';
export { AuditInterceptor } from './audit.interceptor.js';
export type { AuditInterceptorOptions } from './audit.interceptor.js';
export {
  AuditAction,
  AuditResource,
  CreateAuditLogDto,
  QueryAuditLogsDto,
  SENSITIVE_FIELDS,
  httpMethodToAction,
  pathToResource,
} from './dto/audit.dto.js';
export type {
  AuditLogResponse,
  AuditLogListResponse,
  AuditStatsResponse,
} from './dto/audit.dto.js';

// Re-export export types
export {
  AuditExportFormat,
  AuditExportDto,
  AuditExportFilterDto,
  AUDIT_EXPORT_CSV_COLUMNS,
  LARGE_EXPORT_THRESHOLD,
  MAX_EXPORT_RECORDS,
  EXPORT_MIME_TYPES,
  EXPORT_FILE_EXTENSIONS,
} from './export/dto/audit-export.dto.js';
export type {
  AuditExportCsvColumn,
  AuditExportCsvRow,
  AuditExportJsonEntry,
  AuditExportResult,
} from './export/dto/audit-export.dto.js';
