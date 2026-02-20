'use client';

import { useState, useCallback } from 'react';
import {
  createTenantShell,
  configureTenant,
  provisionAiAssistant,
  activateTenant,
  generatePreviewToken,
  getDeploymentStatus,
  type CreateTenantShellPayload,
  type ConfigureTenantPayload,
  type TenantShellResponse,
  type DeploymentStatusResponse,
  type ProvisionAiResponse,
  type PreviewTokenResponse,
} from '../api/admin-onboarding';

export function useCreateTenant() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TenantShellResponse | null>(null);

  const execute = useCallback(async (payload: CreateTenantShellPayload) => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await createTenantShell(payload);
      setResult(data);
      return data;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to create tenant';
      setError(msg);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  return { execute, isLoading, error, result };
}

export function useConfigureTenant() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const execute = useCallback(async (tenantId: string, payload: ConfigureTenantPayload) => {
    setIsLoading(true);
    setError(null);
    try {
      return await configureTenant(tenantId, payload);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to configure tenant';
      setError(msg);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  return { execute, isLoading, error };
}

export function useProvisionAi() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ProvisionAiResponse | null>(null);

  const execute = useCallback(async (tenantId: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await provisionAiAssistant(tenantId);
      setResult(data);
      return data;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to provision AI';
      setError(msg);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  return { execute, isLoading, error, result };
}

export function useActivateTenant() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const execute = useCallback(async (tenantId: string) => {
    setIsLoading(true);
    setError(null);
    try {
      return await activateTenant(tenantId);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to activate tenant';
      setError(msg);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  return { execute, isLoading, error };
}

export function useGeneratePreviewToken() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PreviewTokenResponse | null>(null);

  const execute = useCallback(async (tenantId: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await generatePreviewToken(tenantId);
      setResult(data);
      return data;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to generate preview token';
      setError(msg);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  return { execute, isLoading, error, result };
}

export function useDeploymentStatus(tenantId: string) {
  const [status, setStatus] = useState<DeploymentStatusResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetch = useCallback(async (): Promise<DeploymentStatusResponse | undefined> => {
    if (!tenantId) return undefined;
    setIsLoading(true);
    setError(null);
    try {
      const data = await getDeploymentStatus(tenantId);
      setStatus(data);
      return data;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load deployment status';
      setError(msg);
      return undefined;
    } finally {
      setIsLoading(false);
    }
  }, [tenantId]);

  return { status, isLoading, error, refetch: fetch };
}
