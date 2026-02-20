'use client';

import { useState, useEffect, useCallback } from 'react';
import { apiClient, isDemoMode } from '../api/client';

export type ServiceStatus = 'healthy' | 'degraded' | 'unhealthy' | 'unknown';

export interface ServiceHealth {
  name: string;
  status: ServiceStatus;
  responseTime: number;
  lastCheck: string;
  details?: Record<string, unknown>;
}

export interface ResourceMetrics {
  cpu: {
    usage: number;
    cores: number;
  };
  memory: {
    used: number;
    total: number;
    percentage: number;
  };
  disk: {
    used: number;
    total: number;
    percentage: number;
  };
}

export interface DatabaseMetrics {
  activeConnections: number;
  maxConnections: number;
  poolUtilization: number;
  avgQueryLatency: number;
  slowQueries: number;
}

export interface CacheMetrics {
  hitRate: number;
  missRate: number;
  memoryUsed: number;
  memoryTotal: number;
  keysCount: number;
}

export interface ApiMetrics {
  requestsPerMinute: number;
  errorRate: number;
  p50Latency: number;
  p95Latency: number;
  p99Latency: number;
}

export interface UptimeEntry {
  timestamp: string;
  status: ServiceStatus;
  responseTime: number;
}

export interface DetailedHealthData {
  services: ServiceHealth[];
  resources: ResourceMetrics;
  database: DatabaseMetrics;
  cache: CacheMetrics;
  api: ApiMetrics;
  uptimeHistory: UptimeEntry[];
  lastUpdated: string;
}

// Demo data
const demoHealthData: DetailedHealthData = {
  services: [
    {
      name: 'API Gateway',
      status: 'healthy',
      responseTime: 45,
      lastCheck: new Date().toISOString(),
    },
    {
      name: 'Knowledge Service',
      status: 'healthy',
      responseTime: 120,
      lastCheck: new Date().toISOString(),
    },
    {
      name: 'Context Service',
      status: 'healthy',
      responseTime: 85,
      lastCheck: new Date().toISOString(),
    },
    {
      name: 'Database (PostgreSQL)',
      status: 'healthy',
      responseTime: 15,
      lastCheck: new Date().toISOString(),
    },
    {
      name: 'Redis Cache',
      status: 'healthy',
      responseTime: 3,
      lastCheck: new Date().toISOString(),
    },
    {
      name: 'OpenAI API',
      status: 'healthy',
      responseTime: 450,
      lastCheck: new Date().toISOString(),
    },
    {
      name: 'ElevenLabs API',
      status: 'degraded',
      responseTime: 890,
      lastCheck: new Date().toISOString(),
      details: { message: 'Higher than normal latency detected' },
    },
    {
      name: 'VAPI Service',
      status: 'healthy',
      responseTime: 200,
      lastCheck: new Date().toISOString(),
    },
  ],
  resources: {
    cpu: {
      usage: 42,
      cores: 4,
    },
    memory: {
      used: 3.2,
      total: 8,
      percentage: 40,
    },
    disk: {
      used: 45,
      total: 100,
      percentage: 45,
    },
  },
  database: {
    activeConnections: 25,
    maxConnections: 100,
    poolUtilization: 25,
    avgQueryLatency: 12,
    slowQueries: 3,
  },
  cache: {
    hitRate: 94.5,
    missRate: 5.5,
    memoryUsed: 256,
    memoryTotal: 512,
    keysCount: 15420,
  },
  api: {
    requestsPerMinute: 450,
    errorRate: 0.3,
    p50Latency: 85,
    p95Latency: 250,
    p99Latency: 500,
  },
  uptimeHistory: generateDemoUptimeHistory(),
  lastUpdated: new Date().toISOString(),
};

function generateDemoUptimeHistory(): UptimeEntry[] {
  const history: UptimeEntry[] = [];
  const now = Date.now();

  for (let i = 23; i >= 0; i--) {
    const timestamp = new Date(now - i * 60 * 60 * 1000);
    const isHealthy = Math.random() > 0.05;
    history.push({
      timestamp: timestamp.toISOString(),
      status: isHealthy ? 'healthy' : 'degraded',
      responseTime: isHealthy ? 50 + Math.random() * 100 : 200 + Math.random() * 300,
    });
  }

  return history;
}

export function useDetailedHealth(autoRefresh = false, refreshInterval = 30000) {
  const [health, setHealth] = useState<DetailedHealthData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchHealth = useCallback(async () => {
    if (isDemoMode) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      setHealth({
        ...demoHealthData,
        lastUpdated: new Date().toISOString(),
        uptimeHistory: generateDemoUptimeHistory(),
      });
      setIsLoading(false);
      return;
    }

    try {
      const data = await apiClient.get<DetailedHealthData>('/api/v1/admin/system-health/detailed');
      setHealth(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load health data');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchHealth();
  }, [fetchHealth]);

  useEffect(() => {
    if (!autoRefresh) return;

    const interval = setInterval(fetchHealth, refreshInterval);
    return () => clearInterval(interval);
  }, [autoRefresh, refreshInterval, fetchHealth]);

  const getOverallStatus = (): ServiceStatus => {
    if (!health) return 'unknown';

    const statuses = health.services.map((s) => s.status);
    if (statuses.some((s) => s === 'unhealthy')) return 'unhealthy';
    if (statuses.some((s) => s === 'degraded')) return 'degraded';
    if (statuses.every((s) => s === 'healthy')) return 'healthy';
    return 'unknown';
  };

  const getUptimePercentage = (): number => {
    if (!health || health.uptimeHistory.length === 0) return 100;

    const healthyCount = health.uptimeHistory.filter((h) => h.status === 'healthy').length;
    return Math.round((healthyCount / health.uptimeHistory.length) * 100 * 10) / 10;
  };

  return {
    health,
    isLoading,
    error,
    refetch: fetchHealth,
    overallStatus: getOverallStatus(),
    uptimePercentage: getUptimePercentage(),
  };
}
