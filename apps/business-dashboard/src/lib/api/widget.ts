/**
 * VECTERAI Widget API
 * API client for widget installation management
 */

import { apiClient } from './client';

/**
 * Widget installation data from API
 */
export interface WidgetInstallation {
  id: string;
  tenantId: string;
  allowedDomains: string[];
  isActive: boolean;
  theme: string;
  settings: Record<string, unknown>;
  embedScript: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Request payload for updating widget installation
 */
export interface UpdateWidgetInstallationRequest {
  allowedDomains?: string[];
  isActive?: boolean;
  theme?: string;
}

/**
 * Widget API endpoints
 */
export const widgetApi = {
  /**
   * Get widget installation for current tenant
   */
  getInstallation: async (): Promise<WidgetInstallation | null> => {
    return apiClient.get<WidgetInstallation | null>('/api/v1/widget/installation');
  },

  /**
   * Update widget installation
   */
  updateInstallation: async (
    data: UpdateWidgetInstallationRequest,
  ): Promise<WidgetInstallation> => {
    return apiClient.patch<WidgetInstallation>('/api/v1/widget/installation', data);
  },
};
