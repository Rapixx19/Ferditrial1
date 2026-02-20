/**
 * Security API Client
 * Provides methods for managing sessions and API keys
 */

import { apiClient } from './client';

// =============================================================================
// TYPES - Sessions
// =============================================================================

export interface Session {
  id: string;
  deviceInfo: string;
  ipAddress: string;
  location?: string;
  createdAt: string;
  lastActivityAt: string;
  isCurrent: boolean;
}

export interface SessionsResponse {
  sessions: Session[];
  total: number;
}

export interface RevokeResponse {
  revokedCount: number;
}

// =============================================================================
// TYPES - API Keys
// =============================================================================

export interface ApiKey {
  id: string;
  tenantId: string;
  userId: string;
  name: string;
  keyPrefix: string;
  permissions: string[];
  scopes: string[];
  expiresAt: string | null;
  lastUsedAt: string | null;
  usageCount: number;
  rateLimit: number | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ApiKeyCreated extends ApiKey {
  key: string; // Full key - only returned on creation!
}

export interface ApiKeysListResponse {
  data: ApiKey[];
  total: number;
}

export interface CreateApiKeyPayload {
  name: string;
  permissions?: string[];
  scopes?: string[];
  expiresAt?: string;
  rateLimit?: number;
}

export interface UpdateApiKeyPayload {
  name?: string;
  permissions?: string[];
  scopes?: string[];
  rateLimit?: number;
}

// Available scopes for API keys
export const API_SCOPES = [
  'read:customers',
  'write:customers',
  'read:appointments',
  'write:appointments',
  'read:orders',
  'write:orders',
  'read:messages',
  'write:messages',
  'read:analytics',
  'admin:settings',
  'admin:users',
] as const;

export type ApiScope = (typeof API_SCOPES)[number];

// Available permissions for API keys
export const API_PERMISSIONS = [
  'api:read',
  'api:write',
  'api:delete',
  'webhooks:manage',
  'integrations:manage',
] as const;

export type ApiPermission = (typeof API_PERMISSIONS)[number];

// =============================================================================
// SESSIONS API
// =============================================================================

/**
 * Get all active sessions for the current user
 */
export async function getSessions(): Promise<SessionsResponse> {
  return apiClient.get<SessionsResponse>('/api/v1/sessions');
}

/**
 * Revoke a specific session
 */
export async function revokeSession(sessionId: string): Promise<void> {
  return apiClient.delete<void>(`/api/sessions/${sessionId}`);
}

/**
 * Revoke all sessions except the current one
 */
export async function revokeOtherSessions(): Promise<RevokeResponse> {
  return apiClient.post<RevokeResponse>('/api/v1/sessions/revoke-others');
}

/**
 * Revoke all sessions (logout everywhere)
 */
export async function revokeAllSessions(): Promise<RevokeResponse> {
  return apiClient.post<RevokeResponse>('/api/v1/sessions/revoke-all');
}

// =============================================================================
// API KEYS API
// =============================================================================

/**
 * List all API keys for the current tenant
 */
export async function listApiKeys(): Promise<ApiKeysListResponse> {
  return apiClient.get<ApiKeysListResponse>('/api/v1/api-keys');
}

/**
 * Get a specific API key
 */
export async function getApiKey(keyId: string): Promise<ApiKey> {
  return apiClient.get<ApiKey>(`/api/api-keys/${keyId}`);
}

/**
 * Create a new API key
 * Returns the full key only once - make sure to save it!
 */
export async function createApiKey(payload: CreateApiKeyPayload): Promise<ApiKeyCreated> {
  return apiClient.post<ApiKeyCreated>('/api/v1/api-keys', payload);
}

/**
 * Update an API key
 */
export async function updateApiKey(keyId: string, payload: UpdateApiKeyPayload): Promise<ApiKey> {
  return apiClient.patch<ApiKey>(`/api/api-keys/${keyId}`, payload);
}

/**
 * Revoke an API key (soft delete)
 */
export async function revokeApiKey(keyId: string): Promise<void> {
  return apiClient.post<void>(`/api/api-keys/${keyId}/revoke`);
}

/**
 * Delete an API key permanently
 */
export async function deleteApiKey(keyId: string): Promise<void> {
  return apiClient.delete<void>(`/api/api-keys/${keyId}`);
}

// =============================================================================
// EXPORT
// =============================================================================

export const sessionsApi = {
  getSessions,
  revokeSession,
  revokeOtherSessions,
  revokeAllSessions,
};

export const apiKeysApi = {
  list: listApiKeys,
  get: getApiKey,
  create: createApiKey,
  update: updateApiKey,
  revoke: revokeApiKey,
  delete: deleteApiKey,
};

export const securityApi = {
  sessions: sessionsApi,
  apiKeys: apiKeysApi,
};

export default securityApi;
