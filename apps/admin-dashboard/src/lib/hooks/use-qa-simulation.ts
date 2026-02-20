'use client';

import { useState, useCallback } from 'react';
import {
  runQaSimulation,
  getAvailableScenarios,
  type QaSimulationResult,
  type QaScenario,
} from '../api/qa-simulation';

export function useQaSimulation() {
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<QaSimulationResult | null>(null);
  const [scenarios, setScenarios] = useState<QaScenario[]>([]);

  const loadScenarios = useCallback(async (): Promise<QaScenario[] | undefined> => {
    try {
      const data = await getAvailableScenarios();
      setScenarios(data);
      return data;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load scenarios');
      return undefined;
    }
  }, []);

  const runSimulation = useCallback(
    async (tenantId: string, scenarioIds?: string[], accuracyThreshold?: number) => {
      setIsRunning(true);
      setError(null);
      try {
        const data = await runQaSimulation(tenantId, scenarioIds, accuracyThreshold);
        setResult(data);
        return data;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to run simulation';
        setError(msg);
        throw err;
      } finally {
        setIsRunning(false);
      }
    },
    [],
  );

  return { runSimulation, loadScenarios, isRunning, error, result, scenarios };
}
