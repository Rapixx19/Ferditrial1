'use client';

import { useState } from 'react';
import { Card, CardTitle } from '@/components/ui/card';
import { useTenantTokenConfig, useTenantTokenUsage, useTokenTiers } from '@/lib/hooks/use-token-governance';
import { tokenGovernanceApi } from '@/lib/api/token-governance';

function formatNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

export function TokenUsageTab({ tenantId }: { tenantId: string }) {
  const { config, loading: configLoading, refetch: refetchConfig } = useTenantTokenConfig(tenantId);
  const { usage, trends, loading: usageLoading } = useTenantTokenUsage(tenantId);
  const { tiers } = useTokenTiers();
  const [assigning, setAssigning] = useState(false);
  const [selectedTierId, setSelectedTierId] = useState('');
  const [bonusAmount, setBonusAmount] = useState('');
  const [pauseReason, setPauseReason] = useState('');

  const loading = configLoading || usageLoading;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-32">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
      </div>
    );
  }

  const handleAssignTier = async () => {
    if (!selectedTierId) return;
    setAssigning(true);
    try {
      await tokenGovernanceApi.assignTier(tenantId, { tokenTierId: selectedTierId });
      refetchConfig();
      setSelectedTierId('');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to assign tier');
    } finally {
      setAssigning(false);
    }
  };

  const handlePause = async () => {
    if (!pauseReason) return;
    try {
      await tokenGovernanceApi.pauseAi(tenantId, pauseReason);
      refetchConfig();
      setPauseReason('');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to pause AI');
    }
  };

  const handleResume = async () => {
    try {
      await tokenGovernanceApi.resumeAi(tenantId);
      refetchConfig();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to resume AI');
    }
  };

  const handleAddBonus = async () => {
    const amount = parseInt(bonusAmount);
    if (!amount || amount <= 0) return;
    try {
      await tokenGovernanceApi.addBonusTokens(tenantId, amount);
      refetchConfig();
      setBonusAmount('');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to add bonus tokens');
    }
  };

  return (
    <div className="space-y-6">
      {/* Config Summary */}
      {config ? (
        <Card>
          <CardTitle>Token Configuration</CardTitle>
          <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <p className="text-sm text-gray-500">Tier</p>
              <p className="font-medium">{config.tierName}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Monthly Limit</p>
              <p className="font-medium">
                {config.effectiveMonthlyLimit === -1 ? 'Unlimited' : formatNumber(config.effectiveMonthlyLimit)}
              </p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Per-Interaction Cap</p>
              <p className="font-medium">{formatNumber(config.effectivePerInteractionCap)}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Bonus Tokens</p>
              <p className="font-medium">{formatNumber(config.bonusTokens)}</p>
            </div>
          </div>
          <div className="mt-4 flex items-center gap-3">
            <span className="text-sm text-gray-500">AI Status:</span>
            {config.aiPaused ? (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700">
                Paused{config.pauseReason ? ` - ${config.pauseReason}` : ''}
              </span>
            ) : (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700">
                Active
              </span>
            )}
          </div>
        </Card>
      ) : (
        <Card>
          <CardTitle>No Token Config</CardTitle>
          <p className="mt-2 text-sm text-gray-500">This tenant has no token tier assigned. Assign a tier to enable token governance.</p>
          <div className="mt-4 flex gap-3 items-end">
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 mb-1">Select Tier</label>
              <select
                value={selectedTierId}
                onChange={(e) => setSelectedTierId(e.target.value)}
                className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
              >
                <option value="">Choose a tier...</option>
                {tiers.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>
            <button
              onClick={handleAssignTier}
              disabled={!selectedTierId || assigning}
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
            >
              {assigning ? 'Assigning...' : 'Assign Tier'}
            </button>
          </div>
        </Card>
      )}

      {/* Usage Stats */}
      {usage && (
        <Card>
          <CardTitle>Current Usage</CardTitle>
          <div className="mt-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-gray-600">
                {formatNumber(usage.currentUsage)} / {usage.effectiveLimit === -1 ? 'Unlimited' : formatNumber(usage.effectiveLimit)}
              </span>
              <span className="text-sm font-medium text-gray-900">{usage.percentUsed.toFixed(1)}%</span>
            </div>
            {usage.effectiveLimit !== -1 && (
              <div className="w-full h-3 bg-gray-200 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    usage.percentUsed > 90 ? 'bg-red-500' : usage.percentUsed > 70 ? 'bg-yellow-500' : 'bg-green-500'
                  }`}
                  style={{ width: `${Math.min(usage.percentUsed, 100)}%` }}
                />
              </div>
            )}
          </div>

          {/* Usage by Operation */}
          {Object.keys(usage.usageByOperation).length > 0 && (
            <div className="mt-6">
              <h4 className="text-sm font-medium text-gray-700 mb-3">By Operation</h4>
              <div className="space-y-2">
                {Object.entries(usage.usageByOperation).map(([op, tokens]) => (
                  <div key={op} className="flex items-center justify-between text-sm">
                    <span className="text-gray-600">{op}</span>
                    <span className="font-medium">{formatNumber(tokens)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      )}

      {/* Usage Trends */}
      {trends.length > 0 && (
        <Card>
          <CardTitle>Daily Usage (Last 30 Days)</CardTitle>
          <div className="mt-4 overflow-x-auto">
            <div className="flex gap-1 items-end h-32 min-w-[600px]">
              {trends.map((day) => {
                const maxTokens = Math.max(...trends.map((t) => t.tokensUsed));
                const height = maxTokens > 0 ? (day.tokensUsed / maxTokens) * 100 : 0;
                return (
                  <div key={day.date} className="flex-1 flex flex-col items-center gap-1">
                    <div
                      className="w-full bg-indigo-500 rounded-t min-h-[2px]"
                      style={{ height: `${height}%` }}
                      title={`${day.date}: ${formatNumber(day.tokensUsed)} tokens`}
                    />
                  </div>
                );
              })}
            </div>
            <div className="flex justify-between text-xs text-gray-400 mt-1 min-w-[600px]">
              <span>{trends[0]?.date}</span>
              <span>{trends[trends.length - 1]?.date}</span>
            </div>
          </div>
        </Card>
      )}

      {/* Admin Controls */}
      {config && (
        <Card>
          <CardTitle>Admin Controls</CardTitle>
          <div className="mt-4 space-y-4">
            {/* Pause / Resume */}
            <div>
              <h4 className="text-sm font-medium text-gray-700 mb-2">AI Control</h4>
              {config.aiPaused ? (
                <button
                  onClick={handleResume}
                  className="px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700"
                >
                  Resume AI
                </button>
              ) : (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={pauseReason}
                    onChange={(e) => setPauseReason(e.target.value)}
                    placeholder="Reason for pausing..."
                    className="flex-1 rounded-md border border-gray-300 px-3 py-2 text-sm"
                  />
                  <button
                    onClick={handlePause}
                    disabled={!pauseReason}
                    className="px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 disabled:opacity-50"
                  >
                    Pause AI
                  </button>
                </div>
              )}
            </div>

            {/* Bonus Tokens */}
            <div>
              <h4 className="text-sm font-medium text-gray-700 mb-2">Add Bonus Tokens</h4>
              <div className="flex gap-2">
                <input
                  type="number"
                  value={bonusAmount}
                  onChange={(e) => setBonusAmount(e.target.value)}
                  placeholder="Amount"
                  min={1}
                  className="w-40 rounded-md border border-gray-300 px-3 py-2 text-sm"
                />
                <button
                  onClick={handleAddBonus}
                  disabled={!bonusAmount || parseInt(bonusAmount) <= 0}
                  className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
                >
                  Add Bonus
                </button>
              </div>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
