import 'reflect-metadata';
import {
  IsEnum,
  IsOptional,
  IsUUID,
  IsDateString,
  IsInt,
  Min,
  Max,
  IsBoolean,
} from 'class-validator';
import { Type } from 'class-transformer';
import { AuditAction, AuditResource, AuditLogResponse } from '../../dto/audit.dto.js';

/**
 * Supported export formats for audit logs.
 */
export enum AuditExportFormat {
  CSV = 'csv',
  JSON = 'json',
  XLSX = 'xlsx',
}

/**
 * DTO for filtering audit logs during export.
 */
export class AuditExportFilterDto {
  @IsOptional()
  @IsUUID()
  tenantId?: string;

  @IsOptional()
  @IsUUID()
  userId?: string;

  @IsOptional()
  @IsEnum(AuditAction)
  action?: AuditAction;

  @IsOptional()
  @IsEnum(AuditResource)
  resource?: AuditResource;

  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;

  @IsOptional()
  @IsInt()
  @Min(100)
  @Max(599)
  responseStatus?: number;
}

/**
 * DTO for configuring audit log export.
 */
export class AuditExportDto extends AuditExportFilterDto {
  @IsOptional()
  @IsEnum(AuditExportFormat)
  format: AuditExportFormat = AuditExportFormat.CSV;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100000)
  limit: number = 10000;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset: number = 0;

  @IsOptional()
  @IsBoolean()
  @Type(() => Boolean)
  includeMetadata: boolean = false;
}

/**
 * CSV column configuration for audit log exports.
 */
export const AUDIT_EXPORT_CSV_COLUMNS = [
  'timestamp',
  'action',
  'resource',
  'resourceId',
  'userId',
  'userName',
  'tenantId',
  'requestMethod',
  'requestPath',
  'responseStatus',
  'ipAddress',
  'durationMs',
  'errorMessage',
] as const;

/**
 * Type for CSV column names.
 */
export type AuditExportCsvColumn = (typeof AUDIT_EXPORT_CSV_COLUMNS)[number];

/**
 * Interface for a single audit log row in CSV export.
 */
export interface AuditExportCsvRow {
  timestamp: string;
  action: string;
  resource: string;
  resourceId: string | null;
  userId: string | null;
  userName: string | null;
  tenantId: string | null;
  requestMethod: string;
  requestPath: string;
  responseStatus: number | null;
  ipAddress: string | null;
  durationMs: number | null;
  errorMessage: string | null;
}

/**
 * Interface for JSON export entry (includes full metadata).
 */
export interface AuditExportJsonEntry extends AuditLogResponse {
  userName?: string | null;
}

/**
 * Result of an audit log export operation.
 */
export interface AuditExportResult {
  /**
   * Whether the export was successful.
   */
  success: boolean;

  /**
   * The export format used.
   */
  format: AuditExportFormat;

  /**
   * Total number of records exported.
   */
  totalRecords: number;

  /**
   * For inline exports (small datasets), the actual content.
   */
  content?: string;

  /**
   * Download URL (reserved for future use).
   */
  downloadUrl?: string;

  /**
   * Expiration time for the download URL (reserved for future use).
   */
  downloadUrlExpiresAt?: Date;

  /**
   * Size of the export in bytes.
   */
  sizeBytes?: number;

  /**
   * The filename for the export.
   */
  filename: string;

  /**
   * MIME type of the export.
   */
  mimeType: string;

  /**
   * Error message if the export failed.
   */
  error?: string;
}

/**
 * Threshold for large exports (reserved for future use).
 */
export const LARGE_EXPORT_THRESHOLD = 1000;

/**
 * Maximum records allowed in a single export.
 */
export const MAX_EXPORT_RECORDS = 100000;

/**
 * MIME types for export formats.
 */
export const EXPORT_MIME_TYPES: Record<AuditExportFormat, string> = {
  [AuditExportFormat.CSV]: 'text/csv',
  [AuditExportFormat.JSON]: 'application/json',
  [AuditExportFormat.XLSX]: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

/**
 * File extensions for export formats.
 */
export const EXPORT_FILE_EXTENSIONS: Record<AuditExportFormat, string> = {
  [AuditExportFormat.CSV]: 'csv',
  [AuditExportFormat.JSON]: 'json',
  [AuditExportFormat.XLSX]: 'xlsx',
};
