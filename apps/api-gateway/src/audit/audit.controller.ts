import 'reflect-metadata';
import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
  ParseUUIDPipe,
  NotFoundException,
  HttpStatus,
  Res,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { AuditService } from './audit.service.js';
import { AuditExportService } from './export/audit-export.service.js';
import {
  QueryAuditLogsDto,
  AuditLogResponse,
  AuditLogListResponse,
  AuditStatsResponse,
} from './dto/audit.dto.js';
import {
  AuditExportDto,
  AuditExportFormat,
  AuditExportResult,
  EXPORT_MIME_TYPES,
} from './export/dto/audit-export.dto.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Roles, UserRoles } from '../common/decorators/roles.decorator.js';

/**
 * Controller for querying and managing audit logs.
 *
 * Provides endpoints for:
 * - Listing audit logs with filters
 * - Getting individual audit log details
 * - Retrieving audit statistics
 *
 * All endpoints require authentication and appropriate role permissions.
 * Platform admins can view all logs, while business owners/staff can only
 * view logs for their tenant.
 */
@ApiTags('Audit')
@Controller('audit')
@UseGuards(JwtAuthGuard)
export class AuditController {
  constructor(
    private readonly auditService: AuditService,
    private readonly auditExportService: AuditExportService,
  ) {}

  /**
   * Lists audit logs with optional filters and pagination.
   *
   * @param query - Query parameters for filtering and pagination
   * @returns Paginated list of audit logs
   *
   * @example
   * GET /audit?page=1&limit=50&action=create&resource=customer
   * GET /audit?tenantId=xxx&startDate=2024-01-01&endDate=2024-01-31
   */
  @Get()
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER)
  async findAll(@Query() query: QueryAuditLogsDto): Promise<AuditLogListResponse> {
    return this.auditService.findAll(query);
  }

  /**
   * Lists audit logs for a specific tenant.
   *
   * @param tenantId - The tenant ID to filter by
   * @param query - Additional query parameters for filtering and pagination
   * @returns Paginated list of audit logs for the tenant
   *
   * @example
   * GET /audit/tenant/xxx-xxx-xxx?page=1&limit=50
   */
  @Get('tenant/:tenantId')
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async findByTenant(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Query() query: QueryAuditLogsDto,
  ): Promise<AuditLogListResponse> {
    return this.auditService.findAll({ ...query, tenantId });
  }

  /**
   * Gets audit statistics for analytics.
   *
   * @param tenantId - Optional tenant ID to filter stats
   * @param startDate - Start of the date range (ISO 8601 string)
   * @param endDate - End of the date range (ISO 8601 string)
   * @returns Aggregated audit statistics
   *
   * @example
   * GET /audit/stats?startDate=2024-01-01&endDate=2024-01-31
   * GET /audit/stats?tenantId=xxx-xxx-xxx
   */
  @Get('stats')
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER)
  async getStats(
    @Query('tenantId') tenantId?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ): Promise<AuditStatsResponse> {
    return this.auditService.getStats(
      tenantId,
      startDate ? new Date(startDate) : undefined,
      endDate ? new Date(endDate) : undefined,
    );
  }

  /**
   * Gets audit statistics for a specific tenant.
   *
   * @param tenantId - The tenant ID to filter stats
   * @param startDate - Start of the date range (ISO 8601 string)
   * @param endDate - End of the date range (ISO 8601 string)
   * @returns Aggregated audit statistics for the tenant
   *
   * @example
   * GET /audit/tenant/xxx-xxx-xxx/stats?startDate=2024-01-01
   */
  @Get('tenant/:tenantId/stats')
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async getStatsByTenant(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ): Promise<AuditStatsResponse> {
    return this.auditService.getStats(
      tenantId,
      startDate ? new Date(startDate) : undefined,
      endDate ? new Date(endDate) : undefined,
    );
  }

  /**
   * Exports audit logs in the specified format (CSV or JSON).
   *
   * Returns content inline in the response.
   *
   * @param query - Export configuration including format, date range, and filters
   * @param res - Express response object for setting headers
   * @returns Export result with content
   *
   * @example
   * GET /audit/export?format=csv&startDate=2024-01-01&endDate=2024-01-31
   * GET /audit/export?format=json&tenantId=xxx&action=create&resource=customer
   * GET /audit/export?format=csv&userId=xxx&limit=5000
   */
  @Get('export')
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER)
  async exportAuditLogs(
    @Query() query: AuditExportDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuditExportResult | void> {
    const result = await this.auditExportService.exportAuditLogs(query);

    // If export has a download URL (large export), return JSON response
    if (result.downloadUrl) {
      return result;
    }

    // If export failed, return error response
    if (!result.success) {
      res.status(HttpStatus.INTERNAL_SERVER_ERROR);
      return result;
    }

    // For inline content, check if client wants file download or JSON response
    const acceptHeader = res.req?.headers?.accept || '';
    const wantsJson = acceptHeader.includes('application/json');

    if (wantsJson) {
      // Return JSON response with export metadata
      return result;
    }

    // Return file content directly with appropriate headers
    const mimeType = EXPORT_MIME_TYPES[query.format || AuditExportFormat.CSV];
    res.setHeader('Content-Type', mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
    res.setHeader('Content-Length', result.sizeBytes || 0);
    res.send(result.content);
  }

  /**
   * Gets an estimate of how many records would be exported with given filters.
   * Useful for UI to show expected export size before initiating export.
   *
   * @param query - Export filter configuration
   * @returns Count of records that would be exported
   *
   * @example
   * GET /audit/export/count?startDate=2024-01-01&endDate=2024-01-31
   */
  @Get('export/count')
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER)
  async getExportCount(@Query() query: AuditExportDto): Promise<{ count: number }> {
    const count = await this.auditExportService.getExportCountEstimate(query);
    return { count };
  }

  /**
   * Exports audit logs for a specific tenant.
   *
   * @param tenantId - The tenant ID to filter by
   * @param query - Export configuration including format, date range, and filters
   * @param res - Express response object for setting headers
   * @returns Export result with content or download URL
   *
   * @example
   * GET /audit/tenant/xxx-xxx-xxx/export?format=csv&startDate=2024-01-01
   */
  @Get('tenant/:tenantId/export')
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async exportTenantAuditLogs(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Query() query: AuditExportDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuditExportResult | void> {
    const exportDto: AuditExportDto = { ...query, tenantId };
    const result = await this.auditExportService.exportAuditLogs(exportDto);

    // If export has a download URL (large export), return JSON response
    if (result.downloadUrl) {
      return result;
    }

    // If export failed, return error response
    if (!result.success) {
      res.status(HttpStatus.INTERNAL_SERVER_ERROR);
      return result;
    }

    // For inline content, check if client wants file download or JSON response
    const acceptHeader = res.req?.headers?.accept || '';
    const wantsJson = acceptHeader.includes('application/json');

    if (wantsJson) {
      // Return JSON response with export metadata
      return result;
    }

    // Return file content directly with appropriate headers
    const mimeType = EXPORT_MIME_TYPES[query.format || AuditExportFormat.CSV];
    res.setHeader('Content-Type', mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
    res.setHeader('Content-Length', result.sizeBytes || 0);
    res.send(result.content);
  }

  /**
   * Gets a specific audit log entry by ID.
   *
   * @param id - The audit log ID
   * @returns The audit log entry
   * @throws NotFoundException if the audit log is not found
   *
   * @example
   * GET /audit/xxx-xxx-xxx
   */
  @Get(':id')
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER)
  async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<AuditLogResponse> {
    const auditLog = await this.auditService.findOne(id);

    if (!auditLog) {
      throw new NotFoundException({
        statusCode: HttpStatus.NOT_FOUND,
        message: 'Audit log not found',
        error: 'Not Found',
      });
    }

    return auditLog;
  }

  /**
   * Lists audit logs for a specific user.
   *
   * @param userId - The user ID to filter by
   * @param query - Additional query parameters for filtering and pagination
   * @returns Paginated list of audit logs for the user
   *
   * @example
   * GET /audit/user/xxx-xxx-xxx?page=1&limit=50
   */
  @Get('user/:userId')
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER)
  async findByUser(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Query() query: QueryAuditLogsDto,
  ): Promise<AuditLogListResponse> {
    return this.auditService.findAll({ ...query, userId });
  }

  /**
   * Lists audit logs for a specific resource.
   *
   * @param resourceId - The resource ID to filter by
   * @param query - Additional query parameters for filtering and pagination
   * @returns Paginated list of audit logs for the resource
   *
   * @example
   * GET /audit/resource/xxx-xxx-xxx?page=1&limit=50
   */
  @Get('resource/:resourceId')
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async findByResource(
    @Param('resourceId', ParseUUIDPipe) resourceId: string,
    @Query() query: QueryAuditLogsDto,
  ): Promise<AuditLogListResponse> {
    return this.auditService.findAll({ ...query, resourceId });
  }
}
