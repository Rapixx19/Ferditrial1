/**
 * Integrations API endpoints (CRM, Calendar, Webhooks)
 */

import apiClient from './client';
import type {
  CrmIntegration,
  CrmProvider,
  WebhookConfig,
  CalendarIntegration,
  PaginatedResponse,
  CreateWebhookInput,
  UpdateWebhookInput,
} from '@/types';

export const integrationsApi = {
  // CRM Integrations
  crm: {
    /**
     * List CRM integrations
     */
    list: (tenantId: string): Promise<PaginatedResponse<CrmIntegration>> =>
      apiClient.get(`/api/v1/tenants/${tenantId}/crm-integrations`),

    /**
     * Get CRM integration by ID
     */
    get: (tenantId: string, integrationId: string): Promise<CrmIntegration> =>
      apiClient.get(`/api/v1/tenants/${tenantId}/crm-integrations/${integrationId}`),

    /**
     * Create CRM integration
     */
    create: (
      tenantId: string,
      data: {
        provider: CrmProvider;
        credentials: Record<string, unknown>;
        fieldMappings?: Record<string, string>;
      },
    ): Promise<CrmIntegration> =>
      apiClient.post(`/api/v1/tenants/${tenantId}/crm-integrations`, data),

    /**
     * Update CRM integration
     */
    update: (
      tenantId: string,
      integrationId: string,
      data: Partial<{
        credentials: Record<string, unknown>;
        fieldMappings: Record<string, string>;
        active: boolean;
      }>,
    ): Promise<CrmIntegration> =>
      apiClient.put(`/api/v1/tenants/${tenantId}/crm-integrations/${integrationId}`, data),

    /**
     * Test CRM connection
     */
    test: (
      tenantId: string,
      integrationId: string,
    ): Promise<{ success: boolean; message: string }> =>
      apiClient.post(`/api/v1/tenants/${tenantId}/crm-integrations/${integrationId}/test`),

    /**
     * Trigger CRM sync
     */
    sync: (tenantId: string, integrationId: string): Promise<{ status: string; message: string }> =>
      apiClient.post(`/api/v1/tenants/${tenantId}/crm-integrations/${integrationId}/sync`),

    /**
     * Delete CRM integration
     */
    delete: (tenantId: string, integrationId: string): Promise<void> =>
      apiClient.delete(`/api/v1/tenants/${tenantId}/crm-integrations/${integrationId}`),
  },

  // Webhook Configurations
  webhooks: {
    /**
     * List webhook configs
     */
    list: (tenantId: string, activeOnly?: boolean): Promise<PaginatedResponse<WebhookConfig>> =>
      apiClient.get(`/api/v1/tenants/${tenantId}/webhooks`, { activeOnly }),

    /**
     * Get webhook config by ID
     */
    get: (tenantId: string, webhookId: string): Promise<WebhookConfig> =>
      apiClient.get(`/api/v1/tenants/${tenantId}/webhooks/${webhookId}`),

    /**
     * Get available webhook events
     */
    getEvents: (tenantId: string): Promise<string[]> =>
      apiClient.get(`/api/v1/tenants/${tenantId}/webhooks/events`),

    /**
     * Create webhook config
     */
    create: (tenantId: string, data: CreateWebhookInput): Promise<WebhookConfig> =>
      apiClient.post(`/api/v1/tenants/${tenantId}/webhooks`, data),

    /**
     * Update webhook config
     */
    update: (
      tenantId: string,
      webhookId: string,
      data: UpdateWebhookInput,
    ): Promise<WebhookConfig> =>
      apiClient.put(`/api/v1/tenants/${tenantId}/webhooks/${webhookId}`, data),

    /**
     * Regenerate webhook secret
     */
    regenerateSecret: (tenantId: string, webhookId: string): Promise<{ secret: string }> =>
      apiClient.post(`/api/v1/tenants/${tenantId}/webhooks/${webhookId}/regenerate-secret`),

    /**
     * Test webhook
     */
    test: (
      tenantId: string,
      webhookId: string,
    ): Promise<{ success: boolean; statusCode?: number; error?: string }> =>
      apiClient.post(`/api/v1/tenants/${tenantId}/webhooks/${webhookId}/test`),

    /**
     * Delete webhook config
     */
    delete: (tenantId: string, webhookId: string): Promise<void> =>
      apiClient.delete(`/api/v1/tenants/${tenantId}/webhooks/${webhookId}`),
  },

  // Calendar Sync (Google Calendar)
  calendar: {
    /**
     * Get OAuth URL for Google Calendar
     */
    getOAuthUrl: (tenantId: string, redirectUri: string): Promise<{ url: string }> =>
      apiClient.get(`/api/v1/tenants/${tenantId}/calendar-sync/oauth/google`, { redirectUri }),

    /**
     * Disconnect Google Calendar
     */
    disconnect: (tenantId: string): Promise<void> =>
      apiClient.delete(`/api/v1/tenants/${tenantId}/calendar-sync/google/disconnect`),

    /**
     * Get calendar connection status
     */
    getStatus: (
      tenantId: string,
    ): Promise<{
      connected: boolean;
      email: string | null;
      lastSync: string | null;
    }> => apiClient.get(`/api/v1/tenants/${tenantId}/calendar-sync/status`),

    /**
     * List available Google Calendars
     */
    listCalendars: (
      tenantId: string,
    ): Promise<{
      calendars: Array<{ id: string; name: string; primary: boolean }>;
    }> => apiClient.get(`/api/v1/tenants/${tenantId}/calendar-sync/calendars`),

    /**
     * Select calendar to sync
     */
    selectCalendar: (tenantId: string, calendarId: string): Promise<CalendarIntegration> =>
      apiClient.post(`/api/v1/tenants/${tenantId}/calendar-sync/calendars/select`, { calendarId }),

    /**
     * Get sync settings
     */
    getSettings: (
      tenantId: string,
    ): Promise<{
      syncEnabled: boolean;
      calendarId: string | null;
      autoSync: boolean;
    }> => apiClient.get(`/api/v1/tenants/${tenantId}/calendar-sync/settings`),

    /**
     * Update sync settings
     */
    updateSettings: (
      tenantId: string,
      settings: { syncEnabled?: boolean; autoSync?: boolean },
    ): Promise<CalendarIntegration> =>
      apiClient.put(`/api/v1/tenants/${tenantId}/calendar-sync/settings`, settings),

    /**
     * Trigger manual sync
     */
    sync: (
      tenantId: string,
    ): Promise<{
      syncedCount: number;
      createdCount: number;
      updatedCount: number;
    }> => apiClient.post(`/api/v1/tenants/${tenantId}/calendar-sync/sync`),

    /**
     * Enable sync
     */
    enable: (tenantId: string): Promise<CalendarIntegration> =>
      apiClient.post(`/api/v1/tenants/${tenantId}/calendar-sync/enable`),

    /**
     * Disable sync
     */
    disable: (tenantId: string): Promise<CalendarIntegration> =>
      apiClient.post(`/api/v1/tenants/${tenantId}/calendar-sync/disable`),
  },
};

export default integrationsApi;
