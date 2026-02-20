'use client';

import { useState, useEffect, useCallback } from 'react';
import { apiClient, isDemoMode } from '../api/client';

export interface SystemHealth {
  status: 'healthy' | 'degraded' | 'unhealthy';
  api: {
    status: 'healthy' | 'unhealthy';
    responseTime: number;
  };
  database: {
    status: 'healthy' | 'unhealthy';
    latency: number;
  };
  memory: {
    used: number;
    total: number;
    percentage: number;
  };
  uptime: number;
  lastChecked: string;
}

// Demo data
const demoHealth: SystemHealth = {
  status: 'healthy',
  api: {
    status: 'healthy',
    responseTime: 45,
  },
  database: {
    status: 'healthy',
    latency: 12,
  },
  memory: {
    used: 512,
    total: 1024,
    percentage: 50,
  },
  uptime: 1209600, // 14 days in seconds
  lastChecked: new Date().toISOString(),
};

export function useSystemHealth(refreshInterval = 30000) {
  const [health, setHealth] = useState<SystemHealth | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchHealth = useCallback(async () => {
    if (isDemoMode) {
      // Simulate some variation in demo data
      await new Promise((resolve) => setTimeout(resolve, 200));
      setHealth({
        ...demoHealth,
        api: {
          ...demoHealth.api,
          responseTime: 30 + Math.floor(Math.random() * 40),
        },
        database: {
          ...demoHealth.database,
          latency: 8 + Math.floor(Math.random() * 10),
        },
        memory: {
          ...demoHealth.memory,
          percentage: 45 + Math.floor(Math.random() * 15),
        },
        lastChecked: new Date().toISOString(),
      });
      setIsLoading(false);
      return;
    }

    try {
      const startTime = Date.now();
      const response = await apiClient.get<{
        status: string;
        database?: { status: string; latency?: number };
        memory?: { heapUsed?: number; heapTotal?: number };
        uptime?: number;
      }>('/health/ready');
      const responseTime = Date.now() - startTime;

      const memoryUsed = response.memory?.heapUsed || 0;
      const memoryTotal = response.memory?.heapTotal || 1;
      const memoryPercentage = Math.round((memoryUsed / memoryTotal) * 100);

      const isHealthy = response.status === 'ok';
      const dbHealthy = response.database?.status === 'ok';

      setHealth({
        status: isHealthy && dbHealthy ? 'healthy' : isHealthy ? 'degraded' : 'unhealthy',
        api: {
          status: isHealthy ? 'healthy' : 'unhealthy',
          responseTime,
        },
        database: {
          status: dbHealthy ? 'healthy' : 'unhealthy',
          latency: response.database?.latency || 0,
        },
        memory: {
          used: Math.round(memoryUsed / 1024 / 1024), // Convert to MB
          total: Math.round(memoryTotal / 1024 / 1024), // Convert to MB
          percentage: memoryPercentage,
        },
        uptime: response.uptime || 0,
        lastChecked: new Date().toISOString(),
      });
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to check system health');
      setHealth({
        status: 'unhealthy',
        api: { status: 'unhealthy', responseTime: 0 },
        database: { status: 'unhealthy', latency: 0 },
        memory: { used: 0, total: 0, percentage: 0 },
        uptime: 0,
        lastChecked: new Date().toISOString(),
      });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchHealth();
    const interval = setInterval(fetchHealth, refreshInterval);
    return () => clearInterval(interval);
  }, [fetchHealth, refreshInterval]);

  return { health, isLoading, error, refresh: fetchHealth };
}
