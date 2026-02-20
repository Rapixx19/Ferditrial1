/**
 * Storage API endpoints (File uploads)
 */

import apiClient from './client';

export interface StorageObject {
  key: string;
  size: number;
  lastModified: string;
  url?: string;
}

export interface UploadResult {
  url: string;
  key: string;
  size: number;
  mimetype: string;
}

export interface PresignedUrlResult {
  url: string;
  expiresAt: string;
}

export const storageApi = {
  /**
   * Upload file
   */
  upload: (tenantId: string, file: File, folder?: string): Promise<UploadResult> =>
    apiClient.upload(
      `/api/v1/tenants/${tenantId}/storage/upload`,
      file,
      folder ? { folder } : undefined,
    ),

  /**
   * List files
   */
  list: (tenantId: string, prefix?: string): Promise<StorageObject[]> =>
    apiClient.get(`/api/v1/tenants/${tenantId}/storage`, { prefix }),

  /**
   * Get presigned URL for file
   */
  getPresignedUrl: (
    tenantId: string,
    objectKey: string,
    expirySeconds?: number,
  ): Promise<PresignedUrlResult> =>
    apiClient.get(`/api/v1/tenants/${tenantId}/storage/${encodeURIComponent(objectKey)}/url`, {
      expirySeconds,
    }),

  /**
   * Check if file exists
   */
  exists: (tenantId: string, objectKey: string): Promise<{ exists: boolean }> =>
    apiClient.get(`/api/v1/tenants/${tenantId}/storage/${encodeURIComponent(objectKey)}/exists`),

  /**
   * Delete file
   */
  delete: (tenantId: string, objectKey: string): Promise<void> =>
    apiClient.delete(`/api/v1/tenants/${tenantId}/storage/${encodeURIComponent(objectKey)}`),
};

export default storageApi;
