import { apiClient, isDemoMode } from './client';

// =============================================================================
// Types
// =============================================================================

export interface AiConfig {
  vapiAssistantId: string | null;
  systemPromptOverride?: string;
  voiceId?: string;
  voiceSettings?: Record<string, unknown>;
  toolsEnabled?: string[];
}

export interface UpdateAiConfigPayload {
  systemPromptOverride?: string;
  voiceId?: string;
  voiceSettings?: Record<string, unknown>;
  toolsEnabled?: string[];
}

// =============================================================================
// Demo Data
// =============================================================================

const demoAiConfig: AiConfig = {
  vapiAssistantId: 'demo-assistant-123',
  systemPromptOverride: '',
  voiceId: 'alloy',
  toolsEnabled: ['booking', 'cancellation', 'rescheduling', 'info'],
};

// =============================================================================
// API Functions
// =============================================================================

const BASE = '/api/v1/admin/onboarding';

export async function getAiConfig(tenantId: string): Promise<AiConfig> {
  if (isDemoMode) {
    await new Promise((r) => setTimeout(r, 200));
    return demoAiConfig;
  }
  // AI config is derived from tenant data + VAPI
  const status = await apiClient.get<{
    vapiAssistantId: string | null;
    checklist: Record<string, boolean>;
  }>(`${BASE}/tenants/${tenantId}/status`);
  return {
    vapiAssistantId: status.vapiAssistantId,
  };
}

export async function updateAiConfig(
  tenantId: string,
  payload: UpdateAiConfigPayload,
): Promise<{ success: boolean; message: string }> {
  if (isDemoMode) {
    await new Promise((r) => setTimeout(r, 300));
    return { success: true, message: 'AI config updated (demo)' };
  }
  return apiClient.patch(`${BASE}/tenants/${tenantId}/ai-config`, payload);
}
