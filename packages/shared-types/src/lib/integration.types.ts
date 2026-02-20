// =============================================================================
// INTEGRATIONS
// =============================================================================

export type CrmProvider = 'hubspot' | 'salesforce' | 'zoho' | 'pipedrive';

export interface CrmIntegration {
  id: string;
  tenantId: string;
  provider: CrmProvider;
  active: boolean;
  credentials: Record<string, unknown>;
  fieldMappings: Record<string, string>;
  lastSyncAt: string | null;
  syncStatus: 'idle' | 'syncing' | 'error' | null;
  syncError: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface WebhookConfig {
  id: string;
  tenantId: string;
  url: string;
  events: string[];
  hasSecret: boolean;
  active: boolean;
  retryCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CalendarIntegration {
  id: string;
  tenantId: string;
  provider: 'google';
  email: string | null;
  calendarId: string | null;
  syncEnabled: boolean;
  autoSync: boolean;
  lastSyncAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateWebhookInput {
  url: string;
  events: string[];
  secret?: string;
  active?: boolean;
  retryCount?: number;
}

export interface UpdateWebhookInput extends Partial<CreateWebhookInput> {}
