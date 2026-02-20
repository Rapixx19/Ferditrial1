import apiClient from './client';

const BASE = '/api/v1/admin/token-governance';

export const tokenGovernanceApi = {
  // Tiers
  listTiers: () => apiClient.get<TokenTierResponse[]>(`${BASE}/tiers`),
  createTier: (data: CreateTokenTierRequest) =>
    apiClient.post<TokenTierResponse>(`${BASE}/tiers`, data),
  getTier: (id: string) => apiClient.get<TokenTierResponse>(`${BASE}/tiers/${id}`),
  updateTier: (id: string, data: Partial<CreateTokenTierRequest>) =>
    apiClient.put<TokenTierResponse>(`${BASE}/tiers/${id}`, data),
  deleteTier: (id: string) => apiClient.delete(`${BASE}/tiers/${id}`),

  // Overview
  getOverview: () => apiClient.get<TokenGovernanceOverview>(`${BASE}/overview`),
  getAllTenantsUsage: (params?: Record<string, string | number>) =>
    apiClient.get<TenantsUsageResponse>(
      `${BASE}/usage`,
      params as Record<string, string | number | undefined>,
    ),
  getTierDistribution: () => apiClient.get<TierDistribution[]>(`${BASE}/tier-distribution`),

  // Tenant config
  getTenantConfig: (tenantId: string) =>
    apiClient.get<TenantTokenConfig>(`${BASE}/tenants/${tenantId}`),
  assignTier: (
    tenantId: string,
    data: {
      tokenTierId: string;
      monthlyTokenOverride?: number;
      perInteractionOverride?: number;
      allowedModelsOverride?: string[];
    },
  ) => apiClient.post<TenantTokenConfig>(`${BASE}/tenants/${tenantId}/assign`, data),
  updateTenantConfig: (
    tenantId: string,
    data: Partial<{
      tokenTierId: string;
      monthlyTokenOverride: number | null;
      perInteractionOverride: number | null;
      allowedModelsOverride: string[] | null;
    }>,
  ) => apiClient.put<TenantTokenConfig>(`${BASE}/tenants/${tenantId}`, data),
  pauseAi: (tenantId: string, reason: string) =>
    apiClient.post(`${BASE}/tenants/${tenantId}/pause`, { reason }),
  resumeAi: (tenantId: string) => apiClient.post(`${BASE}/tenants/${tenantId}/resume`),
  addBonusTokens: (tenantId: string, amount: number) =>
    apiClient.post(`${BASE}/tenants/${tenantId}/bonus`, { amount }),
  getTenantUsage: (tenantId: string, params?: { periodStart?: string; periodEnd?: string }) =>
    apiClient.get<TenantTokenUsage>(
      `${BASE}/tenants/${tenantId}/usage`,
      params as Record<string, string | undefined>,
    ),
  getTenantTrends: (tenantId: string, days?: number) =>
    apiClient.get<UsageTrend[]>(
      `${BASE}/tenants/${tenantId}/trends`,
      days ? ({ days } as Record<string, number>) : undefined,
    ),
};

// Types used by the API
export interface TokenTierResponse {
  id: string;
  name: string;
  description: string | null;
  monthlyTokenLimit: number;
  perInteractionCap: number;
  allowedModels: string[];
  enforcementMode: 'hard' | 'soft';
  alertThresholds: number[];
  active: boolean;
  tenantCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTokenTierRequest {
  name: string;
  description?: string;
  monthlyTokenLimit: number;
  perInteractionCap: number;
  allowedModels: string[];
  enforcementMode: 'hard' | 'soft';
  alertThresholds: number[];
  active?: boolean;
}

export interface TenantTokenConfig {
  id: string;
  tenantId: string;
  tokenTierId: string;
  tierName: string;
  monthlyTokenOverride: number | null;
  perInteractionOverride: number | null;
  allowedModelsOverride: string[] | null;
  aiPaused: boolean;
  pausedAt: string | null;
  pausedBy: string | null;
  pauseReason: string | null;
  bonusTokens: number;
  effectiveMonthlyLimit: number;
  effectivePerInteractionCap: number;
  effectiveAllowedModels: string[];
  createdAt: string;
  updatedAt: string;
}

export interface TenantTokenUsage {
  tenantId: string;
  tenantName: string;
  tierName: string;
  currentUsage: number;
  effectiveLimit: number;
  bonusTokens: number;
  percentUsed: number;
  aiPaused: boolean;
  usageByOperation: Record<string, number>;
  usageByModel: Record<string, number>;
}

export interface UsageTrend {
  date: string;
  tokensUsed: number;
  operationBreakdown: Record<string, number>;
}

export interface TokenGovernanceOverview {
  totalTenants: number;
  tenantsWithConfig: number;
  totalTokensUsedThisMonth: number;
  averageUsagePercent: number;
  pausedTenants: number;
  tenantsNearLimit: number;
  topConsumers: Array<{
    tenantId: string;
    tenantName: string;
    tokensUsed: number;
    percentUsed: number;
  }>;
  recentAlerts: Array<{
    tenantId: string;
    tenantName: string;
    threshold: number;
    timestamp: string;
  }>;
}

export interface TierDistribution {
  tierName: string;
  count: number;
}

export interface TenantsUsageResponse {
  data: TenantTokenUsage[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
