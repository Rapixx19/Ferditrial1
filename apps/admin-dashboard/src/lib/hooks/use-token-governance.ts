'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  tokenGovernanceApi,
  TokenTierResponse,
  TokenGovernanceOverview,
  TenantTokenConfig,
  TenantTokenUsage,
  UsageTrend,
  TierDistribution,
  TenantsUsageResponse,
  CreateTokenTierRequest,
} from '../api/token-governance';

export function useTokenTiers() {
  const [tiers, setTiers] = useState<TokenTierResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchTiers = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await tokenGovernanceApi.listTiers();
      setTiers(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch tiers');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchTiers(); }, [fetchTiers]);

  const createTier = async (data: CreateTokenTierRequest) => {
    const tier = await tokenGovernanceApi.createTier(data);
    await fetchTiers();
    return tier;
  };

  const updateTier = async (id: string, data: Partial<CreateTokenTierRequest>) => {
    const tier = await tokenGovernanceApi.updateTier(id, data);
    await fetchTiers();
    return tier;
  };

  const deleteTier = async (id: string) => {
    await tokenGovernanceApi.deleteTier(id);
    await fetchTiers();
  };

  return { tiers, loading, error, refetch: fetchTiers, createTier, updateTier, deleteTier };
}

export function useTokenGovernanceOverview() {
  const [overview, setOverview] = useState<TokenGovernanceOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchOverview = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await tokenGovernanceApi.getOverview();
      setOverview(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch overview');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchOverview(); }, [fetchOverview]);

  return { overview, loading, error, refetch: fetchOverview };
}

export function useTenantTokenConfig(tenantId: string | null) {
  const [config, setConfig] = useState<TenantTokenConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchConfig = useCallback(async () => {
    if (!tenantId) return;
    try {
      setLoading(true);
      setError(null);
      const data = await tokenGovernanceApi.getTenantConfig(tenantId);
      setConfig('id' in data ? data : null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch config');
    } finally {
      setLoading(false);
    }
  }, [tenantId]);

  useEffect(() => { fetchConfig(); }, [fetchConfig]);

  return { config, loading, error, refetch: fetchConfig };
}

export function useTenantTokenUsage(tenantId: string | null) {
  const [usage, setUsage] = useState<TenantTokenUsage | null>(null);
  const [trends, setTrends] = useState<UsageTrend[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchUsage = useCallback(async () => {
    if (!tenantId) return;
    try {
      setLoading(true);
      setError(null);
      const [usageData, trendsData] = await Promise.all([
        tokenGovernanceApi.getTenantUsage(tenantId),
        tokenGovernanceApi.getTenantTrends(tenantId, 30),
      ]);
      setUsage(usageData);
      setTrends(trendsData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch usage');
    } finally {
      setLoading(false);
    }
  }, [tenantId]);

  useEffect(() => { fetchUsage(); }, [fetchUsage]);

  return { usage, trends, loading, error, refetch: fetchUsage };
}

export function useAllTenantsUsage(page: number = 1, limit: number = 20, search?: string) {
  const [data, setData] = useState<TenantsUsageResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const params: Record<string, string | number> = { page, limit };
      if (search) params.search = search;
      const result = await tokenGovernanceApi.getAllTenantsUsage(params);
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch tenants usage');
    } finally {
      setLoading(false);
    }
  }, [page, limit, search]);

  useEffect(() => { fetchData(); }, [fetchData]);

  return { data, loading, error, refetch: fetchData };
}

export function useTierDistribution() {
  const [distribution, setDistribution] = useState<TierDistribution[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchDistribution = useCallback(async () => {
    try {
      setLoading(true);
      const data = await tokenGovernanceApi.getTierDistribution();
      setDistribution(data);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchDistribution(); }, [fetchDistribution]);

  return { distribution, loading, refetch: fetchDistribution };
}
