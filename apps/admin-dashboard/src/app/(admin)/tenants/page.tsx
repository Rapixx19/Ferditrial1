'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { useTenants, type DeploymentStatusFilter } from '@/lib/hooks/use-tenants';
import { formatDate, formatNumber } from '@/lib/utils';
import type { DeploymentStatus } from '@/types';

const DEPLOYMENT_STATUS_STYLES: Record<DeploymentStatus, { label: string; variant: 'default' | 'warning' | 'primary' | 'success' }> = {
  draft: { label: 'Draft', variant: 'default' },
  qa_ready: { label: 'QA Ready', variant: 'warning' },
  preview: { label: 'Preview', variant: 'primary' },
  live: { label: 'Live', variant: 'success' },
};

export default function TenantsPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [deploymentStatus, setDeploymentStatus] = useState<DeploymentStatusFilter>('');
  const [page, setPage] = useState(1);

  const { tenants, meta, isLoading, suspendTenant, activateTenant } = useTenants({
    page,
    limit: 10,
    search,
    status,
    deploymentStatus,
  });

  const handleSuspend = async (id: string) => {
    if (confirm('Are you sure you want to suspend this tenant?')) {
      await suspendTenant(id);
    }
  };

  const handleActivate = async (id: string) => {
    await activateTenant(id);
  };

  const getDeploymentBadge = (settings: Record<string, unknown>) => {
    const ds = settings?.deploymentStatus as DeploymentStatus | undefined;
    if (!ds) return null;
    const style = DEPLOYMENT_STATUS_STYLES[ds];
    if (!style) return null;
    return <Badge variant={style.variant}>{style.label}</Badge>;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Tenants</h1>
          <p className="text-gray-500">Manage all businesses on the platform</p>
        </div>
        <Link href="/tenants/new">
          <Button variant="primary">New Tenant</Button>
        </Link>
      </div>

      {/* Filters */}
      <Card>
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1">
            <Input
              placeholder="Search by name or subdomain..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <Select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            options={[
              { value: '', label: 'All Status' },
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Suspended' },
            ]}
          />
          <Select
            value={deploymentStatus}
            onChange={(e) => {
              setDeploymentStatus(e.target.value as DeploymentStatusFilter);
              setPage(1);
            }}
            options={[
              { value: '', label: 'All Deployment' },
              { value: 'draft', label: 'Draft' },
              { value: 'qa_ready', label: 'QA Ready' },
              { value: 'preview', label: 'Preview' },
              { value: 'live', label: 'Live' },
            ]}
          />
        </div>
      </Card>

      {/* Tenants Table */}
      <Card padding="none">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50">
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Business</th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Plan</th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Status</th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Deployment</th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Users</th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Customers</th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Created</th>
                <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center">
                    <div className="flex justify-center">
                      <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-indigo-600" />
                    </div>
                  </td>
                </tr>
              ) : tenants.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-gray-500">
                    No tenants found
                  </td>
                </tr>
              ) : (
                tenants.map((tenant) => (
                  <tr key={tenant.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-3 px-4">
                      <Link href={`/tenants/${tenant.id}`} className="hover:text-indigo-600">
                        <p className="font-medium text-gray-900">{tenant.name}</p>
                        <p className="text-sm text-gray-500">{tenant.subdomain}</p>
                      </Link>
                    </td>
                    <td className="py-3 px-4">
                      <Badge variant={tenant.subscriptionTier === 'professional' ? 'primary' : 'default'}>
                        {tenant.subscriptionTier || 'Free'}
                      </Badge>
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={tenant.active ? (tenant.subscriptionStatus || 'active') : 'suspended'} />
                    </td>
                    <td className="py-3 px-4">
                      {getDeploymentBadge(tenant.settings as Record<string, unknown>)}
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-600">
                      {formatNumber(tenant._count?.users || 0)}
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-600">
                      {formatNumber(tenant._count?.customers || 0)}
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-600">
                      {formatDate(tenant.createdAt)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex justify-end gap-2">
                        <Link href={`/tenants/${tenant.id}`}>
                          <Button variant="ghost" size="sm">View</Button>
                        </Link>
                        {tenant.active ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-red-600 hover:text-red-700 hover:bg-red-50"
                            onClick={() => handleSuspend(tenant.id)}
                          >
                            Suspend
                          </Button>
                        ) : (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-green-600 hover:text-green-700 hover:bg-green-50"
                            onClick={() => handleActivate(tenant.id)}
                          >
                            Activate
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {meta.totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200">
            <p className="text-sm text-gray-500">
              Showing {(page - 1) * meta.limit + 1} to {Math.min(page * meta.limit, meta.total)} of {meta.total}
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
                disabled={page === meta.totalPages}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
