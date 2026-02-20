/**
 * VECTERAI Widget Hook
 * React hook for managing widget installation settings
 */

import { useState, useCallback, useEffect } from 'react';
import { widgetApi, type WidgetInstallation, type UpdateWidgetInstallationRequest } from '../api';

interface UseWidgetResult {
  /** Current widget installation data */
  installation: WidgetInstallation | null;
  /** Loading state */
  isLoading: boolean;
  /** Saving state */
  isSaving: boolean;
  /** Error message */
  error: string | null;
  /** Refresh installation data */
  refresh: () => Promise<void>;
  /** Update installation settings */
  updateInstallation: (data: UpdateWidgetInstallationRequest) => Promise<boolean>;
  /** Add a domain to allowed list */
  addDomain: (domain: string) => void;
  /** Remove a domain from allowed list */
  removeDomain: (domain: string) => void;
  /** Toggle widget active state */
  toggleActive: () => void;
  /** Set widget theme */
  setTheme: (theme: string) => void;
  /** Local state for editing (unsaved) */
  pendingDomains: string[];
  pendingIsActive: boolean;
  pendingTheme: string;
  /** Check if there are unsaved changes */
  hasChanges: boolean;
}

export function useWidget(): UseWidgetResult {
  const [installation, setInstallation] = useState<WidgetInstallation | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Pending (unsaved) state
  const [pendingDomains, setPendingDomains] = useState<string[]>([]);
  const [pendingIsActive, setPendingIsActive] = useState(true);
  const [pendingTheme, setPendingTheme] = useState('light');

  // Calculate if there are unsaved changes
  const hasChanges =
    installation !== null &&
    (JSON.stringify(pendingDomains) !== JSON.stringify(installation.allowedDomains) ||
      pendingIsActive !== installation.isActive ||
      pendingTheme !== installation.theme);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const data = await widgetApi.getInstallation();
      setInstallation(data);

      // Initialize pending state from fetched data
      if (data) {
        setPendingDomains(data.allowedDomains);
        setPendingIsActive(data.isActive);
        setPendingTheme(data.theme);
      } else {
        // No installation yet - use defaults
        setPendingDomains([]);
        setPendingIsActive(true);
        setPendingTheme('light');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load widget settings';
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const updateInstallation = useCallback(
    async (data: UpdateWidgetInstallationRequest): Promise<boolean> => {
      setIsSaving(true);
      setError(null);

      try {
        const updated = await widgetApi.updateInstallation(data);
        setInstallation(updated);

        // Update pending state to match saved state
        setPendingDomains(updated.allowedDomains);
        setPendingIsActive(updated.isActive);
        setPendingTheme(updated.theme);

        return true;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to save widget settings';
        setError(message);
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [],
  );

  const addDomain = useCallback((domain: string) => {
    const trimmed = domain.trim();
    if (trimmed && !pendingDomains.includes(trimmed)) {
      setPendingDomains((prev) => [...prev, trimmed]);
    }
  }, [pendingDomains]);

  const removeDomain = useCallback((domain: string) => {
    setPendingDomains((prev) => prev.filter((d) => d !== domain));
  }, []);

  const toggleActive = useCallback(() => {
    setPendingIsActive((prev) => !prev);
  }, []);

  const setTheme = useCallback((theme: string) => {
    setPendingTheme(theme);
  }, []);

  return {
    installation,
    isLoading,
    isSaving,
    error,
    refresh,
    updateInstallation,
    addDomain,
    removeDomain,
    toggleActive,
    setTheme,
    pendingDomains,
    pendingIsActive,
    pendingTheme,
    hasChanges,
  };
}
