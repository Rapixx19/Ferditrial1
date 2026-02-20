'use client';

import { useState, useCallback } from 'react';
import {
  getAiConfig,
  updateAiConfig,
  type AiConfig,
  type UpdateAiConfigPayload,
} from '../api/tenant-ai-config';

export function useTenantAiConfig(tenantId: string) {
  const [config, setConfig] = useState<AiConfig | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchConfig = useCallback(async (): Promise<AiConfig | undefined> => {
    if (!tenantId) return undefined;
    setIsLoading(true);
    setError(null);
    try {
      const data = await getAiConfig(tenantId);
      setConfig(data);
      return data;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load AI config');
      return undefined;
    } finally {
      setIsLoading(false);
    }
  }, [tenantId]);

  const saveConfig = useCallback(
    async (payload: UpdateAiConfigPayload) => {
      if (!tenantId) return;
      setIsSaving(true);
      setError(null);
      try {
        const result = await updateAiConfig(tenantId, payload);
        return result;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to update AI config';
        setError(msg);
        throw err;
      } finally {
        setIsSaving(false);
      }
    },
    [tenantId],
  );

  return { config, isLoading, isSaving, error, fetchConfig, saveConfig };
}
