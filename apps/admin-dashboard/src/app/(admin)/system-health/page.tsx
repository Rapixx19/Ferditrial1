'use client';

import { useState } from 'react';
import { Card, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useDetailedHealth, ServiceStatus } from '@/lib/hooks/use-detailed-health';

export default function SystemHealthPage() {
  const [autoRefresh, setAutoRefresh] = useState(false);
  const { health, isLoading, error, refetch, overallStatus, uptimePercentage } = useDetailedHealth(
    autoRefresh,
    30000
  );

  const getStatusColor = (status: ServiceStatus) => {
    const colors: Record<ServiceStatus, string> = {
      healthy: 'bg-green-500',
      degraded: 'bg-yellow-500',
      unhealthy: 'bg-red-500',
      unknown: 'bg-gray-400',
    };
    return colors[status];
  };

  const getStatusBadge = (status: ServiceStatus) => {
    const config: Record<ServiceStatus, { variant: 'success' | 'warning' | 'danger' | 'default'; label: string }> = {
      healthy: { variant: 'success', label: 'Healthy' },
      degraded: { variant: 'warning', label: 'Degraded' },
      unhealthy: { variant: 'danger', label: 'Unhealthy' },
      unknown: { variant: 'default', label: 'Unknown' },
    };
    return <Badge variant={config[status].variant}>{config[status].label}</Badge>;
  };

  const formatBytes = (gb: number) => `${gb.toFixed(1)} GB`;
  const formatMs = (ms: number) => `${Math.round(ms)}ms`;

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">System Health</h1>
          <p className="text-gray-500">Comprehensive system health monitoring</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} className="animate-pulse">
              <div className="h-4 bg-gray-200 rounded w-1/2 mb-2" />
              <div className="h-8 bg-gray-200 rounded w-3/4" />
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">System Health</h1>
          <p className="text-gray-500">Comprehensive system health monitoring</p>
        </div>
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
          {error}
          <button
            onClick={refetch}
            className="ml-4 text-red-800 underline hover:no-underline"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">System Health</h1>
          <p className="text-gray-500">Comprehensive system health monitoring</p>
        </div>
        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2 text-sm text-gray-600">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
              className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
            />
            Auto-refresh (30s)
          </label>
          <button
            onClick={refetch}
            className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700"
          >
            Refresh Now
          </button>
        </div>
      </div>

      {/* Overall Status Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <div className="flex items-center gap-4">
            <div className={`h-12 w-12 ${getStatusColor(overallStatus)} rounded-lg flex items-center justify-center`}>
              <HeartIcon className="h-6 w-6 text-white" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Overall Status</p>
              <div className="mt-1">{getStatusBadge(overallStatus)}</div>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 bg-blue-100 rounded-lg flex items-center justify-center">
              <ClockIcon className="h-6 w-6 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">24h Uptime</p>
              <p className="text-2xl font-bold text-gray-900">{uptimePercentage}%</p>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 bg-purple-100 rounded-lg flex items-center justify-center">
              <ActivityIcon className="h-6 w-6 text-purple-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Requests/min</p>
              <p className="text-2xl font-bold text-gray-900">{health?.api.requestsPerMinute || 0}</p>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 bg-orange-100 rounded-lg flex items-center justify-center">
              <AlertIcon className="h-6 w-6 text-orange-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Error Rate</p>
              <p className="text-2xl font-bold text-gray-900">{health?.api.errorRate || 0}%</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Service Status Grid */}
      <Card>
        <CardTitle>Service Status</CardTitle>
        <CardDescription>Real-time status of all platform services</CardDescription>
        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {health?.services.map((service) => (
            <div
              key={service.name}
              className="p-4 border border-gray-200 rounded-lg hover:border-gray-300 transition-colors"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="font-medium text-gray-900">{service.name}</span>
                <div className={`h-3 w-3 rounded-full ${getStatusColor(service.status)}`} />
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Response Time</span>
                  <span className="text-gray-900">{formatMs(service.responseTime)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Status</span>
                  {getStatusBadge(service.status)}
                </div>
              </div>
              {service.details && typeof (service.details as { message?: string }).message === 'string' && (
                <p className="mt-2 text-xs text-yellow-600">{(service.details as { message: string }).message}</p>
              )}
            </div>
          ))}
        </div>
      </Card>

      {/* Resource Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card>
          <CardTitle>CPU Usage</CardTitle>
          <div className="mt-4">
            <div className="flex items-end justify-between mb-2">
              <span className="text-3xl font-bold text-gray-900">{health?.resources?.cpu?.usage || 0}%</span>
              <span className="text-sm text-gray-500">{health?.resources?.cpu?.cores || 0} cores</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-3">
              <div
                className="bg-indigo-600 h-3 rounded-full transition-all"
                style={{ width: `${health?.resources?.cpu?.usage || 0}%` }}
              />
            </div>
          </div>
        </Card>

        <Card>
          <CardTitle>Memory Usage</CardTitle>
          <div className="mt-4">
            <div className="flex items-end justify-between mb-2">
              <span className="text-3xl font-bold text-gray-900">{health?.resources?.memory?.percentage || 0}%</span>
              <span className="text-sm text-gray-500">
                {formatBytes(health?.resources?.memory?.used || 0)} / {formatBytes(health?.resources?.memory?.total || 0)}
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-3">
              <div
                className="bg-blue-600 h-3 rounded-full transition-all"
                style={{ width: `${health?.resources?.memory?.percentage || 0}%` }}
              />
            </div>
          </div>
        </Card>

        <Card>
          <CardTitle>Disk Usage</CardTitle>
          <div className="mt-4">
            <div className="flex items-end justify-between mb-2">
              <span className="text-3xl font-bold text-gray-900">{health?.resources?.disk?.percentage || 0}%</span>
              <span className="text-sm text-gray-500">
                {health?.resources?.disk?.used || 0} / {health?.resources?.disk?.total || 0} GB
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-3">
              <div
                className="bg-green-600 h-3 rounded-full transition-all"
                style={{ width: `${health?.resources?.disk?.percentage || 0}%` }}
              />
            </div>
          </div>
        </Card>
      </div>

      {/* Database & Cache Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardTitle>Database Metrics</CardTitle>
          <CardDescription>PostgreSQL connection pool and query performance</CardDescription>
          <div className="mt-4 space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-500">Active Connections</span>
              <span className="font-medium text-gray-900">
                {health?.database.activeConnections || 0} / {health?.database.maxConnections || 0}
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className="bg-indigo-600 h-2 rounded-full"
                style={{ width: `${health?.database.poolUtilization || 0}%` }}
              />
            </div>
            <div className="grid grid-cols-2 gap-4 pt-2">
              <div>
                <p className="text-sm text-gray-500">Avg Query Latency</p>
                <p className="text-lg font-semibold text-gray-900">
                  {formatMs(health?.database.avgQueryLatency || 0)}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Slow Queries (24h)</p>
                <p className="text-lg font-semibold text-gray-900">{health?.database.slowQueries || 0}</p>
              </div>
            </div>
          </div>
        </Card>

        <Card>
          <CardTitle>Cache Metrics</CardTitle>
          <CardDescription>Redis cache performance and memory utilization</CardDescription>
          <div className="mt-4 space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-500">Hit Rate</span>
              <span className="font-medium text-green-600">{health?.cache.hitRate || 0}%</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className="bg-green-600 h-2 rounded-full"
                style={{ width: `${health?.cache.hitRate || 0}%` }}
              />
            </div>
            <div className="grid grid-cols-2 gap-4 pt-2">
              <div>
                <p className="text-sm text-gray-500">Memory Used</p>
                <p className="text-lg font-semibold text-gray-900">
                  {health?.cache.memoryUsed || 0} / {health?.cache.memoryTotal || 0} MB
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Total Keys</p>
                <p className="text-lg font-semibold text-gray-900">
                  {(health?.cache.keysCount || 0).toLocaleString()}
                </p>
              </div>
            </div>
          </div>
        </Card>
      </div>

      {/* API Latency Metrics */}
      <Card>
        <CardTitle>API Latency Distribution</CardTitle>
        <CardDescription>Response time percentiles for all API endpoints</CardDescription>
        <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="text-center p-4 bg-gray-50 rounded-lg">
            <p className="text-sm text-gray-500 mb-1">P50 (Median)</p>
            <p className="text-3xl font-bold text-gray-900">{formatMs(health?.api.p50Latency || 0)}</p>
          </div>
          <div className="text-center p-4 bg-gray-50 rounded-lg">
            <p className="text-sm text-gray-500 mb-1">P95</p>
            <p className="text-3xl font-bold text-yellow-600">{formatMs(health?.api.p95Latency || 0)}</p>
          </div>
          <div className="text-center p-4 bg-gray-50 rounded-lg">
            <p className="text-sm text-gray-500 mb-1">P99</p>
            <p className="text-3xl font-bold text-red-600">{formatMs(health?.api.p99Latency || 0)}</p>
          </div>
        </div>
      </Card>

      {/* Uptime History */}
      <Card>
        <CardTitle>24-Hour Uptime History</CardTitle>
        <CardDescription>Service availability over the last 24 hours</CardDescription>
        <div className="mt-4">
          <div className="flex gap-1">
            {health?.uptimeHistory.map((entry, index) => (
              <div
                key={index}
                className={`flex-1 h-8 rounded ${getStatusColor(entry.status)} opacity-80 hover:opacity-100 transition-opacity`}
                title={`${new Date(entry.timestamp).toLocaleTimeString()} - ${entry.status} (${Math.round(entry.responseTime)}ms)`}
              />
            ))}
          </div>
          <div className="flex justify-between mt-2 text-xs text-gray-500">
            <span>24 hours ago</span>
            <span>Now</span>
          </div>
        </div>
      </Card>

      {/* Last Updated */}
      <p className="text-sm text-gray-500 text-center">
        Last updated: {health?.lastUpdated ? new Date(health.lastUpdated).toLocaleString() : 'Never'}
      </p>
    </div>
  );
}

// Icons
function HeartIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
    </svg>
  );
}

function ClockIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}

function ActivityIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
    </svg>
  );
}

function AlertIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
    </svg>
  );
}
