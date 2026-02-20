'use client';

import { Card, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useSystemHealth } from '@/lib/hooks/use-system-health';
import { formatRelativeTime } from '@/lib/utils';

function formatUptime(seconds: number): string {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);

  if (days > 0) {
    return `${days}d ${hours}h`;
  }
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
}

export function SystemHealthPanel() {
  const { health, isLoading, error, refresh } = useSystemHealth();

  if (isLoading && !health) {
    return (
      <Card>
        <div className="flex items-center justify-between mb-4">
          <div>
            <CardTitle>System Health</CardTitle>
            <CardDescription>Real-time system status</CardDescription>
          </div>
        </div>
        <div className="space-y-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="animate-pulse">
              <div className="h-4 bg-gray-200 rounded w-1/3 mb-2" />
              <div className="h-3 bg-gray-200 rounded w-1/2" />
            </div>
          ))}
        </div>
      </Card>
    );
  }

  const getStatusBadge = (status: 'healthy' | 'degraded' | 'unhealthy') => {
    const variants = {
      healthy: { variant: 'success' as const, label: 'Healthy' },
      degraded: { variant: 'warning' as const, label: 'Degraded' },
      unhealthy: { variant: 'danger' as const, label: 'Unhealthy' },
    };
    return variants[status];
  };

  const getMemoryColor = (percentage: number): string => {
    if (percentage < 60) return 'bg-green-500';
    if (percentage < 80) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  const statusConfig = health ? getStatusBadge(health.status) : getStatusBadge('unhealthy');

  return (
    <Card>
      <div className="flex items-center justify-between mb-4">
        <div>
          <CardTitle>System Health</CardTitle>
          <CardDescription>Real-time system status</CardDescription>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={statusConfig.variant}>{statusConfig.label}</Badge>
          <button
            onClick={refresh}
            className="p-1 text-gray-400 hover:text-gray-600 transition-colors"
            title="Refresh"
          >
            <RefreshIcon className="h-4 w-4" />
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="space-y-4">
        {/* API Status */}
        <div className="flex items-center justify-between py-2 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div
              className={`h-2.5 w-2.5 rounded-full ${
                health?.api.status === 'healthy' ? 'bg-green-500' : 'bg-red-500'
              }`}
            />
            <span className="text-sm font-medium text-gray-700">API Status</span>
          </div>
          <div className="text-sm text-gray-500">
            {health?.api.responseTime || 0}ms response
          </div>
        </div>

        {/* Database Status */}
        <div className="flex items-center justify-between py-2 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div
              className={`h-2.5 w-2.5 rounded-full ${
                health?.database.status === 'healthy' ? 'bg-green-500' : 'bg-red-500'
              }`}
            />
            <span className="text-sm font-medium text-gray-700">Database</span>
          </div>
          <div className="text-sm text-gray-500">
            {health?.database.latency || 0}ms latency
          </div>
        </div>

        {/* Memory Usage */}
        <div className="py-2 border-b border-gray-100">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-gray-700">Memory Usage</span>
            <span className="text-sm text-gray-500">
              {health?.memory.used || 0}MB / {health?.memory.total || 0}MB
            </span>
          </div>
          <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${getMemoryColor(
                health?.memory.percentage || 0
              )}`}
              style={{ width: `${health?.memory.percentage || 0}%` }}
            />
          </div>
          <p className="mt-1 text-xs text-gray-500 text-right">
            {health?.memory.percentage || 0}% used
          </p>
        </div>

        {/* Uptime */}
        <div className="flex items-center justify-between py-2">
          <span className="text-sm font-medium text-gray-700">System Uptime</span>
          <span className="text-sm text-gray-500">
            {health ? formatUptime(health.uptime) : '—'}
          </span>
        </div>
      </div>

      {health && (
        <p className="mt-4 text-xs text-gray-400">
          Last checked: {formatRelativeTime(health.lastChecked)}
        </p>
      )}
    </Card>
  );
}

function RefreshIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
      />
    </svg>
  );
}
