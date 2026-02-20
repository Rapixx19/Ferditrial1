/**
 * Audit Log API endpoints
 */

import apiClient from './client';

export interface AuditLogEntry {
  id: string;
  tenantId: string;
  userId?: string;
  userEmail?: string;
  action: string;
  resource: string;
  resourceId?: string;
  details?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
  createdAt: string;
}

export interface AuditLogFilters {
  page?: number;
  limit?: number;
  userId?: string;
  action?: string;
  resource?: string;
  resourceId?: string;
  startDate?: string;
  endDate?: string;
}

export interface PaginatedAuditLogs {
  data: AuditLogEntry[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export const auditApi = {
  /**
   * List audit logs with filters
   */
  list: (tenantId: string, filters?: AuditLogFilters): Promise<PaginatedAuditLogs> =>
    apiClient.get(
      `/api/v1/tenants/${tenantId}/audit-logs`,
      filters as Record<string, string | number | boolean>,
    ),

  /**
   * Get single audit log entry
   */
  get: (tenantId: string, logId: string): Promise<AuditLogEntry> =>
    apiClient.get(`/api/v1/tenants/${tenantId}/audit-logs/${logId}`),
};

export default auditApi;
