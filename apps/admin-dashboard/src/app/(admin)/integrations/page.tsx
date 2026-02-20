'use client';

import { useState } from 'react';
import { Card, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useAdminIntegrations, IntegrationStatus } from '@/lib/hooks/use-admin-integrations';
import { formatDate } from '@/lib/utils';

export default function IntegrationsPage() {
  const { integrations, isLoading, error, refetch, testConnection, overallHealth, healthySummary } =
    useAdminIntegrations();
  const [testingService, setTestingService] = useState<string | null>(null);

  const getStatusBadge = (status: IntegrationStatus) => {
    const config: Record<IntegrationStatus, { variant: 'success' | 'warning' | 'danger' | 'default'; label: string }> = {
      connected: { variant: 'success', label: 'Connected' },
      degraded: { variant: 'warning', label: 'Degraded' },
      disconnected: { variant: 'danger', label: 'Disconnected' },
      unknown: { variant: 'default', label: 'Unknown' },
    };
    return <Badge variant={config[status].variant}>{config[status].label}</Badge>;
  };

  const getStatusDot = (status: IntegrationStatus) => {
    const colors: Record<IntegrationStatus, string> = {
      connected: 'bg-green-500',
      degraded: 'bg-yellow-500',
      disconnected: 'bg-red-500',
      unknown: 'bg-gray-400',
    };
    return <div className={`h-3 w-3 rounded-full ${colors[status]}`} />;
  };

  const handleTestConnection = async (serviceName: string) => {
    setTestingService(serviceName);
    const result = await testConnection(serviceName);
    setTestingService(null);

    if (result.success) {
      alert(`Connection successful! Latency: ${result.latency}ms`);
    } else {
      alert(`Connection failed: ${result.error}`);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Integrations</h1>
          <p className="text-gray-500">Monitor all platform integrations and their status</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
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
          <h1 className="text-2xl font-bold text-gray-900">Integrations</h1>
          <p className="text-gray-500">Monitor all platform integrations and their status</p>
        </div>
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
          {error}
          <button onClick={refetch} className="ml-4 text-red-800 underline hover:no-underline">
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
          <h1 className="text-2xl font-bold text-gray-900">Integrations</h1>
          <p className="text-gray-500">Monitor all platform integrations and their status</p>
        </div>
        <button
          onClick={refetch}
          className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700"
        >
          Refresh All
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <div className="flex items-center gap-4">
            <div
              className={`h-12 w-12 rounded-lg flex items-center justify-center ${
                overallHealth === 'connected'
                  ? 'bg-green-100'
                  : overallHealth === 'degraded'
                  ? 'bg-yellow-100'
                  : 'bg-red-100'
              }`}
            >
              <StatusIcon
                className={`h-6 w-6 ${
                  overallHealth === 'connected'
                    ? 'text-green-600'
                    : overallHealth === 'degraded'
                    ? 'text-yellow-600'
                    : 'text-red-600'
                }`}
              />
            </div>
            <div>
              <p className="text-sm text-gray-500">Overall Status</p>
              <div className="mt-1">{getStatusBadge(overallHealth)}</div>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 bg-blue-100 rounded-lg flex items-center justify-center">
              <PlugIcon className="h-6 w-6 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Healthy Services</p>
              <p className="text-2xl font-bold text-gray-900">
                {healthySummary.healthy}/{healthySummary.total}
              </p>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 bg-purple-100 rounded-lg flex items-center justify-center">
              <ClockIcon className="h-6 w-6 text-purple-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Last Check</p>
              <p className="text-sm font-medium text-gray-900">
                {integrations?.lastUpdated ? formatDate(integrations.lastUpdated) : 'Never'}
              </p>
            </div>
          </div>
        </Card>
      </div>

      {/* Database Section */}
      <Card>
        <CardTitle>Database</CardTitle>
        <CardDescription>PostgreSQL connection status and metrics</CardDescription>
        <div className="mt-4 grid grid-cols-1 md:grid-cols-5 gap-4">
          <div className="flex items-center gap-3">
            {getStatusDot(integrations?.database.status || 'unknown')}
            <div>
              <p className="text-sm text-gray-500">Status</p>
              {getStatusBadge(integrations?.database.status || 'unknown')}
            </div>
          </div>
          <div>
            <p className="text-sm text-gray-500">Latency</p>
            <p className="text-lg font-semibold text-gray-900">{integrations?.database.latency || 0}ms</p>
          </div>
          <div>
            <p className="text-sm text-gray-500">Pool Size</p>
            <p className="text-lg font-semibold text-gray-900">{integrations?.database.connectionPoolSize || 0}</p>
          </div>
          <div>
            <p className="text-sm text-gray-500">Active Connections</p>
            <p className="text-lg font-semibold text-gray-900">{integrations?.database.activeConnections || 0}</p>
          </div>
          <div>
            <p className="text-sm text-gray-500">Version</p>
            <p className="text-sm font-medium text-gray-900">{integrations?.database.version || 'N/A'}</p>
          </div>
        </div>
      </Card>

      {/* VAPI Section */}
      <Card>
        <CardTitle>VAPI</CardTitle>
        <CardDescription>Voice AI platform status and usage</CardDescription>
        <div className="mt-4 grid grid-cols-1 md:grid-cols-5 gap-4">
          <div className="flex items-center gap-3">
            {getStatusDot(integrations?.vapi.status || 'unknown')}
            <div>
              <p className="text-sm text-gray-500">Status</p>
              {getStatusBadge(integrations?.vapi.status || 'unknown')}
            </div>
          </div>
          <div>
            <p className="text-sm text-gray-500">Account Balance</p>
            <p className="text-lg font-semibold text-gray-900">
              ${integrations?.vapi.accountBalance?.toFixed(2) || '0.00'}
            </p>
          </div>
          <div>
            <p className="text-sm text-gray-500">Active Assistants</p>
            <p className="text-lg font-semibold text-gray-900">{integrations?.vapi.activeAssistants || 0}</p>
          </div>
          <div>
            <p className="text-sm text-gray-500">Phone Numbers</p>
            <p className="text-lg font-semibold text-gray-900">{integrations?.vapi.phoneNumbersInUse || 0}</p>
          </div>
          <div>
            <p className="text-sm text-gray-500">Last API Call</p>
            <p className="text-sm font-medium text-gray-900">
              {integrations?.vapi.lastApiCall ? formatDate(integrations.vapi.lastApiCall) : 'N/A'}
            </p>
          </div>
        </div>
      </Card>

      {/* External Services */}
      <Card>
        <CardTitle>External Services</CardTitle>
        <CardDescription>Third-party API integrations</CardDescription>
        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {integrations?.externalServices.map((service) => (
            <div
              key={service.name}
              className="p-4 border border-gray-200 rounded-lg hover:border-gray-300 transition-colors"
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  {getStatusDot(service.status)}
                  <span className="font-medium text-gray-900">{service.name}</span>
                </div>
                <button
                  onClick={() => handleTestConnection(service.name.toLowerCase())}
                  disabled={testingService === service.name.toLowerCase()}
                  className="text-xs text-indigo-600 hover:text-indigo-800 disabled:opacity-50"
                >
                  {testingService === service.name.toLowerCase() ? 'Testing...' : 'Test'}
                </button>
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Latency</span>
                  <span className="text-gray-900">{service.latency}ms</span>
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

      {/* CRM Integrations */}
      <Card>
        <CardTitle>CRM Integrations</CardTitle>
        <CardDescription>Customer relationship management connections per tenant</CardDescription>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Provider</th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Status</th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Connected Tenants</th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Last Sync</th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Sync Errors</th>
              </tr>
            </thead>
            <tbody>
              {integrations?.crmIntegrations.map((crm) => (
                <tr key={crm.provider} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="py-3 px-4">
                    <span className="font-medium text-gray-900 capitalize">{crm.provider}</span>
                  </td>
                  <td className="py-3 px-4">{getStatusBadge(crm.status)}</td>
                  <td className="py-3 px-4 text-sm text-gray-600">{crm.connectedTenants}</td>
                  <td className="py-3 px-4 text-sm text-gray-600">
                    {crm.lastSync ? formatDate(crm.lastSync) : 'Never'}
                  </td>
                  <td className="py-3 px-4">
                    {crm.syncErrors > 0 ? (
                      <Badge variant="danger">{crm.syncErrors} errors</Badge>
                    ) : (
                      <span className="text-sm text-gray-500">None</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Calendar Integrations */}
      <Card>
        <CardTitle>Calendar Integrations</CardTitle>
        <CardDescription>Calendar synchronization connections</CardDescription>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Provider</th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Status</th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Connected Tenants</th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Last Sync</th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Sync Errors</th>
              </tr>
            </thead>
            <tbody>
              {integrations?.calendarIntegrations.map((cal) => (
                <tr key={cal.provider} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="py-3 px-4">
                    <span className="font-medium text-gray-900 capitalize">{cal.provider}</span>
                  </td>
                  <td className="py-3 px-4">{getStatusBadge(cal.status)}</td>
                  <td className="py-3 px-4 text-sm text-gray-600">{cal.connectedTenants}</td>
                  <td className="py-3 px-4 text-sm text-gray-600">
                    {cal.lastSync ? formatDate(cal.lastSync) : 'Never'}
                  </td>
                  <td className="py-3 px-4">
                    {cal.syncErrors > 0 ? (
                      <Badge variant="danger">{cal.syncErrors} errors</Badge>
                    ) : (
                      <span className="text-sm text-gray-500">None</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

// Icons
function StatusIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}

function PlugIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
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
