import { apiClient, isDemoMode } from './client';

// =============================================================================
// Types
// =============================================================================

export interface CreateTenantShellPayload {
  businessName: string;
  ownerEmail: string;
  ownerName: string;
  industryId?: string;
  subscriptionTier?: string;
  phoneNumber?: string;
}

export interface ConfigureTenantPayload {
  businessHours?: Record<string, { open: string; close: string }>;
  timezone?: string;
  language?: string;
  tone?: string;
  greeting?: string;
  transferNumber?: string;
  escalationRules?: Record<string, unknown>;
  toolToggles?: Record<string, boolean>;
  website?: string;
  address?: string;
}

export interface TenantShellResponse {
  id: string;
  name: string;
  subdomain: string | null;
  ownerEmail: string;
  ownerName: string;
  deploymentStatus: string;
  createdAt: string;
}

export interface DeploymentStatusResponse {
  tenantId: string;
  tenantName: string;
  deploymentStatus: string;
  checklist: {
    tenantCreated: boolean;
    ownerAssigned: boolean;
    settingsConfigured: boolean;
    aiProvisioned: boolean;
    phoneAssigned: boolean;
    knowledgeSeeded: boolean;
    qaCompleted: boolean;
    previewGenerated: boolean;
  };
  vapiAssistantId: string | null;
  phoneNumber: string | null;
  lastUpdated: string;
}

export interface ProvisionAiResponse {
  success: boolean;
  assistantId: string | null;
  message: string;
}

export interface PreviewTokenResponse {
  token: string;
  expiresAt: string;
  previewUrl: string;
}

// =============================================================================
// Demo Data
// =============================================================================

const demoDeploymentStatus: DeploymentStatusResponse = {
  tenantId: 'demo-1',
  tenantName: 'Demo Business',
  deploymentStatus: 'draft',
  checklist: {
    tenantCreated: true,
    ownerAssigned: true,
    settingsConfigured: false,
    aiProvisioned: false,
    phoneAssigned: false,
    knowledgeSeeded: false,
    qaCompleted: false,
    previewGenerated: false,
  },
  vapiAssistantId: null,
  phoneNumber: null,
  lastUpdated: new Date().toISOString(),
};

// =============================================================================
// API Functions
// =============================================================================

const BASE = '/api/v1/admin/onboarding';

export async function createTenantShell(
  payload: CreateTenantShellPayload,
): Promise<TenantShellResponse> {
  if (isDemoMode) {
    await new Promise((r) => setTimeout(r, 500));
    return {
      id: `demo-${Date.now()}`,
      name: payload.businessName,
      subdomain: payload.businessName.toLowerCase().replace(/\s+/g, '-'),
      ownerEmail: payload.ownerEmail,
      ownerName: payload.ownerName,
      deploymentStatus: 'draft',
      createdAt: new Date().toISOString(),
    };
  }
  return apiClient.post<TenantShellResponse>(`${BASE}/tenants`, payload);
}

export async function configureTenant(
  tenantId: string,
  payload: ConfigureTenantPayload,
): Promise<{ success: boolean; message: string }> {
  if (isDemoMode) {
    await new Promise((r) => setTimeout(r, 300));
    return { success: true, message: 'Configuration updated (demo)' };
  }
  return apiClient.patch(`${BASE}/tenants/${tenantId}/configure`, payload);
}

export async function provisionAiAssistant(tenantId: string): Promise<ProvisionAiResponse> {
  if (isDemoMode) {
    await new Promise((r) => setTimeout(r, 1000));
    return {
      success: true,
      assistantId: `demo-assistant-${Date.now()}`,
      message: 'AI provisioned (demo)',
    };
  }
  return apiClient.post(`${BASE}/tenants/${tenantId}/provision-ai`);
}

export async function updateAiConfig(
  tenantId: string,
  payload: {
    systemPromptOverride?: string;
    voiceId?: string;
    voiceSettings?: Record<string, unknown>;
    toolsEnabled?: string[];
  },
): Promise<{ success: boolean; message: string }> {
  if (isDemoMode) {
    await new Promise((r) => setTimeout(r, 300));
    return { success: true, message: 'AI config updated (demo)' };
  }
  return apiClient.patch(`${BASE}/tenants/${tenantId}/ai-config`, payload);
}

export async function generatePreviewToken(tenantId: string): Promise<PreviewTokenResponse> {
  if (isDemoMode) {
    await new Promise((r) => setTimeout(r, 300));
    return {
      token: 'demo-preview-token',
      expiresAt: new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString(),
      previewUrl: `http://localhost:3002/preview?token=demo-preview-token`,
    };
  }
  return apiClient.post(`${BASE}/tenants/${tenantId}/preview-token`);
}

export async function activateTenant(
  tenantId: string,
): Promise<{ success: boolean; message: string }> {
  if (isDemoMode) {
    await new Promise((r) => setTimeout(r, 500));
    return { success: true, message: 'Tenant activated (demo)' };
  }
  return apiClient.post(`${BASE}/tenants/${tenantId}/activate`);
}

export async function getDeploymentStatus(tenantId: string): Promise<DeploymentStatusResponse> {
  if (isDemoMode) {
    await new Promise((r) => setTimeout(r, 200));
    return { ...demoDeploymentStatus, tenantId };
  }
  return apiClient.get(`${BASE}/tenants/${tenantId}/status`);
}
