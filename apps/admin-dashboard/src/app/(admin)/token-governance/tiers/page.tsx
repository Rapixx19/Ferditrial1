'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useTokenTiers } from '@/lib/hooks/use-token-governance';
import type { CreateTokenTierRequest } from '@/lib/api/token-governance';

export default function TiersPage() {
  const { tiers, loading, createTier, updateTier, deleteTier } = useTokenTiers();
  const [showForm, setShowForm] = useState(false);
  const [editingTier, setEditingTier] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [formData, setFormData] = useState<CreateTokenTierRequest>({
    name: '',
    description: '',
    monthlyTokenLimit: 500000,
    perInteractionCap: 10000,
    allowedModels: [],
    enforcementMode: 'hard',
    alertThresholds: [80, 90, 95],
    active: true,
  });

  const resetForm = () => {
    setFormData({
      name: '',
      description: '',
      monthlyTokenLimit: 500000,
      perInteractionCap: 10000,
      allowedModels: [],
      enforcementMode: 'hard',
      alertThresholds: [80, 90, 95],
      active: true,
    });
    setEditingTier(null);
    setShowForm(false);
    setFormError(null);
  };

  const handleEdit = (tier: typeof tiers[0]) => {
    setFormData({
      name: tier.name,
      description: tier.description || '',
      monthlyTokenLimit: tier.monthlyTokenLimit,
      perInteractionCap: tier.perInteractionCap,
      allowedModels: tier.allowedModels,
      enforcementMode: tier.enforcementMode,
      alertThresholds: tier.alertThresholds,
      active: tier.active,
    });
    setEditingTier(tier.id);
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    try {
      if (editingTier) {
        await updateTier(editingTier, formData);
      } else {
        await createTier(formData);
      }
      resetForm();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save tier');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this tier?')) return;
    try {
      await deleteTier(id);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to delete tier');
    }
  };

  if (loading) {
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
          <div className="flex items-center gap-2 text-sm text-gray-500 mb-1">
            <Link href="/token-governance" className="hover:text-indigo-600">Token Governance</Link>
            <span>/</span>
            <span>Tiers</span>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Token Tiers</h1>
        </div>
        <button
          onClick={() => { resetForm(); setShowForm(true); }}
          className="inline-flex items-center px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700"
        >
          Create Tier
        </button>
      </div>

      {/* Tier Form Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto">
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <h2 className="text-lg font-semibold">{editingTier ? 'Edit Tier' : 'Create Tier'}</h2>
              {formError && <p className="text-sm text-red-600 bg-red-50 p-2 rounded">{formError}</p>}
              <div>
                <label className="block text-sm font-medium text-gray-700">Name</label>
                <input type="text" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} required className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Description</label>
                <input type="text" value={formData.description || ''} onChange={(e) => setFormData({ ...formData, description: e.target.value })} className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">Monthly Token Limit</label>
                  <input type="number" value={formData.monthlyTokenLimit} onChange={(e) => setFormData({ ...formData, monthlyTokenLimit: parseInt(e.target.value) })} className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
                  <p className="text-xs text-gray-400 mt-1">Use -1 for unlimited</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Per-Interaction Cap</label>
                  <input type="number" value={formData.perInteractionCap} onChange={(e) => setFormData({ ...formData, perInteractionCap: parseInt(e.target.value) })} min={1} className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Enforcement Mode</label>
                <select value={formData.enforcementMode} onChange={(e) => setFormData({ ...formData, enforcementMode: e.target.value as 'hard' | 'soft' })} className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm">
                  <option value="hard">Hard (block when exceeded)</option>
                  <option value="soft">Soft (warn but allow)</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Alert Thresholds (%)</label>
                <input type="text" value={formData.alertThresholds.join(', ')} onChange={(e) => setFormData({ ...formData, alertThresholds: e.target.value.split(',').map(s => parseInt(s.trim())).filter(n => !isNaN(n)) })} className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm" placeholder="80, 90, 95" />
              </div>
              <div className="flex items-center gap-2">
                <input type="checkbox" id="active" checked={formData.active} onChange={(e) => setFormData({ ...formData, active: e.target.checked })} className="rounded border-gray-300" />
                <label htmlFor="active" className="text-sm text-gray-700">Active</label>
              </div>
              <div className="flex gap-3 pt-2">
                <button type="submit" className="flex-1 bg-indigo-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-indigo-700">
                  {editingTier ? 'Update' : 'Create'}
                </button>
                <button type="button" onClick={resetForm} className="flex-1 bg-gray-100 text-gray-700 py-2 rounded-lg text-sm font-medium hover:bg-gray-200">
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Tiers Table */}
      <div className="bg-white rounded-lg border border-gray-200">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Name</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Monthly Limit</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Per-Interaction</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Mode</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Tenants</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {tiers.map((tier) => (
                <tr key={tier.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4">
                    <div className="text-sm font-medium text-gray-900">{tier.name}</div>
                    {tier.description && <div className="text-xs text-gray-500">{tier.description}</div>}
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-600">{tier.monthlyTokenLimit === -1 ? 'Unlimited' : tier.monthlyTokenLimit.toLocaleString()}</td>
                  <td className="px-6 py-4 text-sm text-gray-600">{tier.perInteractionCap.toLocaleString()}</td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${tier.enforcementMode === 'hard' ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700'}`}>
                      {tier.enforcementMode}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-600">{tier.tenantCount ?? 0}</td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${tier.active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                      {tier.active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex gap-2">
                      <button onClick={() => handleEdit(tier)} className="text-sm text-indigo-600 hover:text-indigo-800">Edit</button>
                      <button onClick={() => handleDelete(tier.id)} className="text-sm text-red-600 hover:text-red-800">Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
              {tiers.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center text-sm text-gray-500">No tiers created yet</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
