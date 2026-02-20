'use client';

import Link from 'next/link';
import { useTokenGovernanceOverview, useAllTenantsUsage, useTierDistribution } from '@/lib/hooks/use-token-governance';

function formatNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

export default function TokenGovernancePage() {
  const { overview, loading: overviewLoading } = useTokenGovernanceOverview();
  const { data: tenantsUsage } = useAllTenantsUsage(1, 10);
  const { distribution } = useTierDistribution();

  if (overviewLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Token Governance</h1>
          <p className="text-sm text-gray-500 mt-1">Manage AI token usage limits and tiers</p>
        </div>
        <Link
          href="/token-governance/tiers"
          className="inline-flex items-center px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 transition-colors"
        >
          Manage Tiers
        </Link>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        <SummaryCard label="Total Tenants" value={overview?.totalTenants ?? 0} />
        <SummaryCard label="Configured" value={overview?.tenantsWithConfig ?? 0} />
        <SummaryCard label="Tokens This Month" value={formatNumber(overview?.totalTokensUsedThisMonth ?? 0)} />
        <SummaryCard label="Paused" value={overview?.pausedTenants ?? 0} variant={overview?.pausedTenants ? 'warning' : 'default'} />
        <SummaryCard label="Near Limit" value={overview?.tenantsNearLimit ?? 0} variant={overview?.tenantsNearLimit ? 'danger' : 'default'} />
      </div>

      {/* Tier Distribution */}
      {distribution.length > 0 && (
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Tier Distribution</h2>
          <div className="flex gap-4 flex-wrap">
            {distribution.map((d) => (
              <div key={d.tierName} className="flex items-center gap-2 bg-gray-50 px-4 py-2 rounded-lg">
                <span className="text-sm font-medium text-gray-700">{d.tierName}</span>
                <span className="bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded text-xs font-medium">{d.count}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Top Consumers */}
      <div className="bg-white rounded-lg border border-gray-200">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">Top Token Consumers</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Tenant</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Tokens Used</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Usage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {(overview?.topConsumers ?? []).map((consumer) => (
                <tr key={consumer.tenantId} className="hover:bg-gray-50">
                  <td className="px-6 py-4 text-sm font-medium text-gray-900">{consumer.tenantName}</td>
                  <td className="px-6 py-4 text-sm text-gray-600">{formatNumber(consumer.tokensUsed)}</td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <div className="w-24 h-2 bg-gray-200 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${consumer.percentUsed > 90 ? 'bg-red-500' : consumer.percentUsed > 70 ? 'bg-yellow-500' : 'bg-green-500'}`}
                          style={{ width: `${Math.min(consumer.percentUsed, 100)}%` }}
                        />
                      </div>
                      <span className="text-xs text-gray-500">{consumer.percentUsed.toFixed(1)}%</span>
                    </div>
                  </td>
                </tr>
              ))}
              {(!overview?.topConsumers || overview.topConsumers.length === 0) && (
                <tr>
                  <td colSpan={3} className="px-6 py-8 text-center text-sm text-gray-500">No usage data yet</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* All Tenants Usage */}
      <div className="bg-white rounded-lg border border-gray-200">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">All Tenants Usage</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Tenant</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Tier</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Usage</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Limit</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {(tenantsUsage?.data ?? []).map((tenant) => (
                <tr key={tenant.tenantId} className="hover:bg-gray-50">
                  <td className="px-6 py-4 text-sm font-medium text-gray-900">{tenant.tenantName}</td>
                  <td className="px-6 py-4 text-sm text-gray-600">{tenant.tierName}</td>
                  <td className="px-6 py-4 text-sm text-gray-600">{formatNumber(tenant.currentUsage)}</td>
                  <td className="px-6 py-4 text-sm text-gray-600">{tenant.effectiveLimit === -1 ? 'Unlimited' : formatNumber(tenant.effectiveLimit)}</td>
                  <td className="px-6 py-4">
                    {tenant.aiPaused ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-red-100 text-red-700">Paused</span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-700">Active</span>
                    )}
                  </td>
                </tr>
              ))}
              {(!tenantsUsage?.data || tenantsUsage.data.length === 0) && (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-sm text-gray-500">No tenants found</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function SummaryCard({ label, value, variant = 'default' }: { label: string; value: string | number; variant?: 'default' | 'warning' | 'danger' }) {
  const colors = {
    default: 'bg-white',
    warning: 'bg-yellow-50 border-yellow-200',
    danger: 'bg-red-50 border-red-200',
  };

  return (
    <div className={`rounded-lg border border-gray-200 p-4 ${colors[variant]}`}>
      <p className="text-sm text-gray-500">{label}</p>
      <p className="text-2xl font-bold text-gray-900 mt-1">{value}</p>
    </div>
  );
}
