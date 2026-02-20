'use client';

import { use, useState, useCallback } from 'react';
import Link from 'next/link';
import { Card, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { useTenant } from '@/lib/hooks/use-tenants';
import { formatDate, formatNumber } from '@/lib/utils';
import { ConfigTab } from '@/components/tenants/config-tab';
import { AiAssistantTab } from '@/components/tenants/ai-assistant-tab';
import { KnowledgeTab } from '@/components/tenants/knowledge-tab';
import { QaTestingTab } from '@/components/tenants/qa-testing-tab';
import { LaunchTab } from '@/components/tenants/launch-tab';
import { TokenUsageTab } from '@/components/tenants/token-usage-tab';
import type { DeploymentStatus } from '@/types';

const TABS = ['overview', 'configuration', 'ai-assistant', 'knowledge', 'qa-testing', 'token-usage', 'launch'] as const;
type Tab = typeof TABS[number];

const TAB_LABELS: Record<Tab, string> = {
  overview: 'Overview',
  configuration: 'Configuration',
  'ai-assistant': 'AI Assistant',
  knowledge: 'Knowledge',
  'qa-testing': 'QA Testing',
  'token-usage': 'Token Usage',
  launch: 'Preview & Launch',
};

const DEPLOYMENT_STATUS_STYLES: Record<string, { label: string; variant: string }> = {
  draft: { label: 'Draft', variant: 'default' },
  qa_ready: { label: 'QA Ready', variant: 'warning' },
  preview: { label: 'Preview', variant: 'primary' },
  live: { label: 'Live', variant: 'success' },
};

export default function TenantDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { tenant, isLoading, error, refetch } = useTenant(id);
  const [activeTab, setActiveTab] = useState<Tab>('overview');

  const handleUpdated = useCallback(() => {
    refetch?.();
  }, [refetch]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/4 mb-2" />
          <div className="h-4 bg-gray-200 rounded w-1/3" />
        </div>
        <Card className="animate-pulse">
          <div className="space-y-4">
            <div className="h-4 bg-gray-200 rounded w-1/2" />
            <div className="h-4 bg-gray-200 rounded w-3/4" />
            <div className="h-4 bg-gray-200 rounded w-2/3" />
          </div>
        </Card>
      </div>
    );
  }

  if (error || !tenant) {
    return (
      <div className="space-y-6">
        <Link href="/tenants" className="text-indigo-600 hover:text-indigo-500 text-sm">
          &larr; Back to Tenants
        </Link>
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
          {error || 'Tenant not found'}
        </div>
      </div>
    );
  }

  const deploymentStatus = (tenant.settings as Record<string, unknown>)?.deploymentStatus as DeploymentStatus | undefined;
  const statusInfo = deploymentStatus ? DEPLOYMENT_STATUS_STYLES[deploymentStatus] : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <Link href="/tenants" className="text-indigo-600 hover:text-indigo-500 text-sm">
            &larr; Back to Tenants
          </Link>
          <h1 className="text-2xl font-bold text-gray-900 mt-2">{tenant.name}</h1>
          <p className="text-gray-500">{tenant.subdomain}.vecterai.com</p>
        </div>
        <div className="flex gap-2">
          {statusInfo && (
            <Badge variant={statusInfo.variant as 'default' | 'primary' | 'success' | 'warning'}>
              {statusInfo.label}
            </Badge>
          )}
          <StatusBadge status={tenant.active ? (tenant.subscriptionStatus || 'active') : 'suspended'} />
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <nav className="flex gap-0 -mb-px">
          {TABS.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                activeTab === tab
                  ? 'border-indigo-600 text-indigo-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              {TAB_LABELS[tab]}
            </button>
          ))}
        </nav>
      </div>

      {/* Tab Content */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <Card>
              <CardTitle>Business Information</CardTitle>
              <div className="mt-4 grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-500">Industry</p>
                  <p className="font-medium">{tenant.industryId || 'Not specified'}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Phone Number</p>
                  <p className="font-medium">{tenant.phoneNumber || 'Not set'}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">WhatsApp</p>
                  <p className="font-medium">{tenant.whatsappNumber || 'Not set'}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Created</p>
                  <p className="font-medium">{formatDate(tenant.createdAt)}</p>
                </div>
              </div>
            </Card>

            <Card>
              <CardTitle>Usage Statistics</CardTitle>
              <div className="mt-4 grid grid-cols-3 gap-4">
                <div className="text-center p-4 bg-gray-50 rounded-lg">
                  <p className="text-2xl font-bold text-gray-900">{formatNumber(tenant._count?.users || 0)}</p>
                  <p className="text-sm text-gray-500">Users</p>
                </div>
                <div className="text-center p-4 bg-gray-50 rounded-lg">
                  <p className="text-2xl font-bold text-gray-900">{formatNumber(tenant._count?.customers || 0)}</p>
                  <p className="text-sm text-gray-500">Customers</p>
                </div>
                <div className="text-center p-4 bg-gray-50 rounded-lg">
                  <p className="text-2xl font-bold text-gray-900">{formatNumber(tenant._count?.appointments || 0)}</p>
                  <p className="text-sm text-gray-500">Appointments</p>
                </div>
              </div>
            </Card>
          </div>

          <div className="space-y-6">
            <Card>
              <CardTitle>Subscription</CardTitle>
              <div className="mt-4 space-y-3">
                <div>
                  <p className="text-sm text-gray-500">Plan</p>
                  <Badge variant={tenant.subscriptionTier === 'professional' ? 'primary' : 'default'} className="mt-1">
                    {tenant.subscriptionTier || 'Free'}
                  </Badge>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Status</p>
                  <StatusBadge status={tenant.subscriptionStatus || 'active'} />
                </div>
                {tenant.stripeCustomerId && (
                  <div>
                    <p className="text-sm text-gray-500">Stripe Customer</p>
                    <p className="font-mono text-xs text-gray-600">{tenant.stripeCustomerId}</p>
                  </div>
                )}
              </div>
            </Card>

            <Card>
              <CardTitle>Actions</CardTitle>
              <div className="mt-4 space-y-2">
                <Button variant="outline" className="w-full" disabled>
                  View Billing History
                </Button>
                <Button variant="outline" className="w-full" disabled>
                  Impersonate User
                </Button>
                {tenant.active ? (
                  <Button variant="danger" className="w-full">
                    Suspend Tenant
                  </Button>
                ) : (
                  <Button variant="primary" className="w-full">
                    Activate Tenant
                  </Button>
                )}
              </div>
            </Card>
          </div>
        </div>
      )}

      {activeTab === 'configuration' && (
        <ConfigTab tenant={tenant} onUpdated={handleUpdated} />
      )}

      {activeTab === 'ai-assistant' && (
        <AiAssistantTab tenant={tenant} onUpdated={handleUpdated} />
      )}

      {activeTab === 'knowledge' && (
        <KnowledgeTab tenantId={tenant.id} />
      )}

      {activeTab === 'qa-testing' && (
        <QaTestingTab tenantId={tenant.id} />
      )}

      {activeTab === 'token-usage' && (
        <TokenUsageTab tenantId={tenant.id} />
      )}

      {activeTab === 'launch' && (
        <LaunchTab tenantId={tenant.id} onUpdated={handleUpdated} />
      )}
    </div>
  );
}
