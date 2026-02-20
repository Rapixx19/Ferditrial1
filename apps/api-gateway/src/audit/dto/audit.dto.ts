import 'reflect-metadata';
import {
  IsString,
  IsOptional,
  IsUUID,
  IsEnum,
  IsDateString,
  IsInt,
  Min,
  Max,
  IsObject,
} from 'class-validator';
import { Type } from 'class-transformer';

/**
 * Enum representing the type of action performed.
 * Maps to HTTP methods and custom actions.
 */
export enum AuditAction {
  CREATE = 'create',
  READ = 'read',
  UPDATE = 'update',
  DELETE = 'delete',
  LOGIN = 'login',
  LOGOUT = 'logout',
  REGISTER = 'register',
  PASSWORD_RESET = 'password_reset',
  SYNC = 'sync',
  EXPORT = 'export',
  IMPORT = 'import',
  BULK_CREATE = 'bulk_create',
  BULK_UPDATE = 'bulk_update',
  BULK_DELETE = 'bulk_delete',
}

/**
 * Enum representing the resource type being accessed.
 */
export enum AuditResource {
  USER = 'user',
  TENANT = 'tenant',
  CUSTOMER = 'customer',
  APPOINTMENT = 'appointment',
  SERVICE = 'service',
  STAFF = 'staff',
  LOCATION = 'location',
  CALL = 'call',
  MESSAGE = 'message',
  INTERACTION = 'interaction',
  WEBHOOK = 'webhook',
  CRM_INTEGRATION = 'crm_integration',
  KNOWLEDGE_DOCUMENT = 'knowledge_document',
  INDUSTRY_KNOWLEDGE = 'industry_knowledge',
  AUTH = 'auth',
  ANALYTICS = 'analytics',
  TOKEN_GOVERNANCE = 'token_governance',
  WIDGET = 'widget',
  UNKNOWN = 'unknown',
}

/**
 * DTO for creating an audit log entry.
 * Used internally by the audit service.
 */
export class CreateAuditLogDto {
  @IsOptional()
  @IsUUID()
  tenantId?: string;

  @IsOptional()
  @IsUUID()
  userId?: string;

  @IsEnum(AuditAction)
  action!: AuditAction;

  @IsEnum(AuditResource)
  resource!: AuditResource;

  @IsOptional()
  @IsUUID()
  resourceId?: string;

  @IsString()
  requestPath!: string;

  @IsString()
  requestMethod!: string;

  @IsOptional()
  @IsObject()
  requestBody?: Record<string, unknown>;

  @IsOptional()
  @IsInt()
  responseStatus?: number;

  @IsOptional()
  @IsString()
  ipAddress?: string;

  @IsOptional()
  @IsString()
  userAgent?: string;

  @IsOptional()
  @IsInt()
  durationMs?: number;

  @IsOptional()
  @IsString()
  errorMessage?: string;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}

/**
 * DTO for querying audit logs with filters.
 */
export class QueryAuditLogsDto {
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
  @IsUUID()
  resourceId?: string;

  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'page must be an integer' })
  @Min(1, { message: 'page must be at least 1' })
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'limit must be an integer' })
  @Min(1, { message: 'limit must be at least 1' })
  @Max(100, { message: 'limit must not exceed 100' })
  limit: number = 50;

  @IsOptional()
  @IsString()
  ipAddress?: string;

  @IsOptional()
  @IsInt()
  @Min(100)
  @Max(599)
  responseStatus?: number;
}

/**
 * Response interface for a single audit log entry.
 */
export interface AuditLogResponse {
  id: string;
  tenantId: string | null;
  userId: string | null;
  action: AuditAction;
  resource: AuditResource;
  resourceId: string | null;
  requestPath: string;
  requestMethod: string;
  requestBody: Record<string, unknown> | null;
  responseStatus: number | null;
  ipAddress: string | null;
  userAgent: string | null;
  durationMs: number | null;
  errorMessage: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
}

/**
 * Response interface for paginated audit log list.
 */
export interface AuditLogListResponse {
  data: AuditLogResponse[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/**
 * Audit statistics response for analytics.
 */
export interface AuditStatsResponse {
  totalLogs: number;
  actionCounts: Record<AuditAction, number>;
  resourceCounts: Record<AuditResource, number>;
  errorCount: number;
  uniqueUsers: number;
  uniqueIps: number;
  averageDurationMs: number;
  dateRange: {
    start: Date;
    end: Date;
  };
}

/**
 * List of sensitive fields that should be redacted from request bodies.
 */
export const SENSITIVE_FIELDS = [
  'password',
  'passwordHash',
  'password_hash',
  'newPassword',
  'new_password',
  'oldPassword',
  'old_password',
  'currentPassword',
  'current_password',
  'confirmPassword',
  'confirm_password',
  'token',
  'accessToken',
  'access_token',
  'refreshToken',
  'refresh_token',
  'apiKey',
  'api_key',
  'secret',
  'secretKey',
  'secret_key',
  'credentialsEncrypted',
  'credentials_encrypted',
  'authorization',
  'cookie',
] as const;

/**
 * Helper function to map HTTP method to audit action.
 * @param method - HTTP method string
 * @returns Corresponding AuditAction enum value
 */
export function httpMethodToAction(method: string): AuditAction {
  const methodUpper = method.toUpperCase();
  switch (methodUpper) {
    case 'GET':
      return AuditAction.READ;
    case 'POST':
      return AuditAction.CREATE;
    case 'PUT':
    case 'PATCH':
      return AuditAction.UPDATE;
    case 'DELETE':
      return AuditAction.DELETE;
    default:
      return AuditAction.READ;
  }
}

/**
 * Helper function to extract resource type from request path.
 * @param path - Request path string
 * @returns Corresponding AuditResource enum value
 */
export function pathToResource(path: string): AuditResource {
  const pathLower = path.toLowerCase();

  // Map common path patterns to resources
  if (pathLower.includes('/auth')) return AuditResource.AUTH;
  if (pathLower.includes('/users')) return AuditResource.USER;
  if (pathLower.includes('/tenants')) return AuditResource.TENANT;
  if (pathLower.includes('/customers')) return AuditResource.CUSTOMER;
  if (pathLower.includes('/appointments')) return AuditResource.APPOINTMENT;
  if (pathLower.includes('/services')) return AuditResource.SERVICE;
  if (pathLower.includes('/staff')) return AuditResource.STAFF;
  if (pathLower.includes('/locations')) return AuditResource.LOCATION;
  if (pathLower.includes('/calls')) return AuditResource.CALL;
  if (pathLower.includes('/messages')) return AuditResource.MESSAGE;
  if (pathLower.includes('/interactions')) return AuditResource.INTERACTION;
  if (pathLower.includes('/webhook')) return AuditResource.WEBHOOK;
  if (pathLower.includes('/crm')) return AuditResource.CRM_INTEGRATION;
  if (pathLower.includes('/knowledge-documents')) return AuditResource.KNOWLEDGE_DOCUMENT;
  if (pathLower.includes('/industry-knowledge')) return AuditResource.INDUSTRY_KNOWLEDGE;
  if (pathLower.includes('/analytics')) return AuditResource.ANALYTICS;
  if (pathLower.includes('/token-governance')) return AuditResource.TOKEN_GOVERNANCE;
  if (pathLower.includes('/widget')) return AuditResource.WIDGET;

  return AuditResource.UNKNOWN;
}
