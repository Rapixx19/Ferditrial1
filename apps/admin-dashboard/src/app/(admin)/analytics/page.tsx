'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Card, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { usePlatformAnalytics, TimeSeriesPoint } from '@/lib/hooks/use-platform-analytics';
import { formatNumber } from '@/lib/utils';

export default function AnalyticsPage() {
  const [days, setDays] = useState(30);
  const { overview, details, isLoading, error, refresh } = usePlatformAnalytics(days);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Platform Analytics</h1>
          <p className="text-gray-500">Cross-tenant analytics and insights</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} className="animate-pulse">
              <div className="h-4 bg-gray-200 rounded w-1/2 mb-2" />
              <div className="h-8 bg-gray-200 rounded w-3/4 mb-4" />
              <div className="h-24 bg-gray-200 rounded" />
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
          <h1 className="text-2xl font-bold text-gray-900">Platform Analytics</h1>
          <p className="text-gray-500">Cross-tenant analytics and insights</p>
        </div>
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
          {error}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Platform Analytics</h1>
          <p className="text-gray-500">Cross-tenant analytics and insights</p>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value={7}>Last 7 days</option>
            <option value={14}>Last 14 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>
          <button
            onClick={refresh}
            className="p-2 text-gray-400 hover:text-gray-600 transition-colors border border-gray-200 rounded-lg"
            title="Refresh"
          >
            <RefreshIcon className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Overview Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <MetricCard
          title="Call Volume"
          total={overview?.callVolume.total || 0}
          trend={overview?.callVolume.trend || []}
          changePercent={overview?.callVolume.changePercent || 0}
          color="purple"
          icon={<PhoneIcon className="h-5 w-5" />}
        />
        <MetricCard
          title="Appointments"
          total={overview?.appointments.total || 0}
          trend={overview?.appointments.trend || []}
          changePercent={overview?.appointments.changePercent || 0}
          color="teal"
          icon={<CalendarIcon className="h-5 w-5" />}
        />
        <MetricCard
          title="New Customers"
          total={overview?.customers.total || 0}
          trend={overview?.customers.trend || []}
          changePercent={overview?.customers.changePercent || 0}
          color="blue"
          icon={<UsersIcon className="h-5 w-5" />}
        />
        <MetricCard
          title="Messages"
          total={overview?.messages.total || 0}
          trend={overview?.messages.trend || []}
          changePercent={overview?.messages.changePercent || 0}
          color="orange"
          icon={<ChatIcon className="h-5 w-5" />}
        />
      </div>

      {/* Top Tenants Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <TopTenantsCard
          title="Top by Call Volume"
          tenants={details?.topTenantsByCallVolume || []}
          metricLabel="calls"
        />
        <TopTenantsCard
          title="Top by Appointments"
          tenants={details?.topTenantsByAppointments || []}
          metricLabel="appointments"
        />
        <TopTenantsCard
          title="Top by Customers"
          tenants={details?.topTenantsByCustomers || []}
          metricLabel="customers"
        />
      </div>

      {/* Tenant Growth & Industry Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Tenant Growth */}
        <Card>
          <CardTitle>Tenant Growth</CardTitle>
          <CardDescription>New tenant signups over time</CardDescription>
          <div className="mt-4 h-48">
            <SimpleBarChart data={details?.tenantGrowth || []} color="indigo" />
          </div>
        </Card>

        {/* Industry Distribution */}
        <Card>
          <CardTitle>Industry Distribution</CardTitle>
          <CardDescription>Active tenants by industry</CardDescription>
          <div className="mt-4 space-y-3">
            {details?.industryDistribution.slice(0, 7).map((item, index) => {
              const maxCount = Math.max(...(details?.industryDistribution.map((i) => i.count) || [1]));
              const percentage = Math.round((item.count / maxCount) * 100);
              return (
                <div key={item.industry} className="flex items-center gap-3">
                  <span className="text-sm text-gray-600 w-24 truncate">{item.industry}</span>
                  <div className="flex-1 h-6 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${getBarColor(index)}`}
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                  <span className="text-sm font-medium text-gray-900 w-8 text-right">
                    {item.count}
                  </span>
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
}

// Metric Card Component
interface MetricCardProps {
  title: string;
  total: number;
  trend: TimeSeriesPoint[];
  changePercent: number;
  color: 'purple' | 'teal' | 'blue' | 'orange';
  icon: React.ReactNode;
}

function MetricCard({ title, total, trend, changePercent, color, icon }: MetricCardProps) {
  const colorStyles = {
    purple: { bg: 'bg-purple-100', text: 'text-purple-600', chart: '#9333ea' },
    teal: { bg: 'bg-teal-100', text: 'text-teal-600', chart: '#14b8a6' },
    blue: { bg: 'bg-blue-100', text: 'text-blue-600', chart: '#3b82f6' },
    orange: { bg: 'bg-orange-100', text: 'text-orange-600', chart: '#f97316' },
  };

  const styles = colorStyles[color];
  const isPositive = changePercent >= 0;

  return (
    <Card>
      <div className="flex items-center justify-between mb-3">
        <div className={`h-10 w-10 ${styles.bg} rounded-lg flex items-center justify-center ${styles.text}`}>
          {icon}
        </div>
        <Badge variant={isPositive ? 'success' : 'danger'}>
          {isPositive ? '+' : ''}{changePercent}%
        </Badge>
      </div>
      <p className="text-sm text-gray-500">{title}</p>
      <p className="text-2xl font-bold text-gray-900">{formatNumber(total)}</p>
      <div className="mt-3 h-12">
        <SparklineChart data={trend} color={styles.chart} />
      </div>
    </Card>
  );
}

// Top Tenants Card Component
interface TopTenantsCardProps {
  title: string;
  tenants: { tenantId: string; tenantName: string; metric: number; industry?: string }[];
  metricLabel: string;
}

function TopTenantsCard({ title, tenants, metricLabel }: TopTenantsCardProps) {
  return (
    <Card>
      <CardTitle>{title}</CardTitle>
      <div className="mt-4 space-y-3">
        {tenants.length === 0 ? (
          <p className="text-gray-500 text-sm py-4 text-center">No data available</p>
        ) : (
          tenants.slice(0, 5).map((tenant, index) => (
            <div key={tenant.tenantId} className="flex items-center gap-3">
              <span className="text-sm font-medium text-gray-400 w-5">{index + 1}.</span>
              <div className="flex-1 min-w-0">
                <Link
                  href={`/tenants/${tenant.tenantId}`}
                  className="text-sm font-medium text-gray-900 hover:text-indigo-600 truncate block"
                >
                  {tenant.tenantName}
                </Link>
                {tenant.industry && (
                  <span className="text-xs text-gray-500">{tenant.industry}</span>
                )}
              </div>
              <span className="text-sm text-gray-600">
                {formatNumber(tenant.metric)} {metricLabel}
              </span>
            </div>
          ))
        )}
      </div>
    </Card>
  );
}

// Simple Sparkline Chart Component
function SparklineChart({ data, color }: { data: TimeSeriesPoint[]; color: string }) {
  if (data.length === 0) return null;

  const values = data.map((d) => d.value);
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const range = max - min || 1;

  const width = 100;
  const height = 100;
  const padding = 2;
  const chartWidth = width - padding * 2;
  const chartHeight = height - padding * 2;

  const points = data
    .map((d, i) => {
      const x = padding + (i / (data.length - 1)) * chartWidth;
      const y = padding + chartHeight - ((d.value - min) / range) * chartHeight;
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full" preserveAspectRatio="none">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2"
        points={points}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// Simple Bar Chart Component
function SimpleBarChart({ data, color }: { data: TimeSeriesPoint[]; color: string }) {
  if (data.length === 0) return null;

  const max = Math.max(...data.map((d) => d.value), 1);

  return (
    <div className="flex items-end gap-0.5 h-full">
      {data.map((d, i) => {
        const height = (d.value / max) * 100;
        return (
          <div
            key={i}
            className={`flex-1 bg-${color}-500 rounded-t hover:bg-${color}-600 transition-colors`}
            style={{
              height: `${Math.max(height, 2)}%`,
              backgroundColor: color === 'indigo' ? '#6366f1' : undefined,
            }}
            title={`${d.date}: ${d.value}`}
          />
        );
      })}
    </div>
  );
}

function getBarColor(index: number): string {
  const colors = [
    'bg-indigo-500',
    'bg-purple-500',
    'bg-blue-500',
    'bg-teal-500',
    'bg-green-500',
    'bg-orange-500',
    'bg-pink-500',
  ];
  return colors[index % colors.length];
}

// Icons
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

function PhoneIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"
      />
    </svg>
  );
}

function CalendarIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
      />
    </svg>
  );
}

function UsersIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z"
      />
    </svg>
  );
}

function ChatIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
      />
    </svg>
  );
}
