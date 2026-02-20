'use client';

import Link from 'next/link';
import { Card, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useAdminDashboard } from '@/lib/hooks/use-admin-dashboard';
import { formatCurrency, formatDate, formatNumber } from '@/lib/utils';
import { SystemHealthPanel } from '@/components/dashboard/system-health-panel';
import { AlertsPanel } from '@/components/dashboard/alerts-panel';
import { ActivityFeed } from '@/components/dashboard/activity-feed';

export default function DashboardPage() {
  const { stats, overviewStats, isLoading, error } = useAdminDashboard();

  if (isLoading) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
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
      <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-500">Platform overview and key metrics</p>
      </div>

      {/* Primary Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 bg-indigo-100 rounded-lg flex items-center justify-center">
              <BuildingIcon className="h-6 w-6 text-indigo-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Total Tenants</p>
              <p className="text-2xl font-bold text-gray-900">{formatNumber(stats?.totalTenants || 0)}</p>
              <p className="text-xs text-green-600">{stats?.activeTenants || 0} active</p>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 bg-blue-100 rounded-lg flex items-center justify-center">
              <UsersIcon className="h-6 w-6 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Total Users</p>
              <p className="text-2xl font-bold text-gray-900">{formatNumber(stats?.totalUsers || 0)}</p>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 bg-green-100 rounded-lg flex items-center justify-center">
              <CreditCardIcon className="h-6 w-6 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Active Subscriptions</p>
              <p className="text-2xl font-bold text-gray-900">{formatNumber(stats?.activeSubscriptions || 0)}</p>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 bg-yellow-100 rounded-lg flex items-center justify-center">
              <DollarIcon className="h-6 w-6 text-yellow-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Monthly Revenue</p>
              <p className="text-2xl font-bold text-gray-900">{formatCurrency(stats?.monthlyRevenue || 0)}</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Enhanced Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 bg-purple-100 rounded-lg flex items-center justify-center">
              <PhoneIcon className="h-6 w-6 text-purple-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Calls Today</p>
              <p className="text-2xl font-bold text-gray-900">{formatNumber(stats?.callsToday || 0)}</p>
              <p className="text-xs text-gray-500">{formatNumber(stats?.callsThisWeek || 0)} this week</p>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 bg-teal-100 rounded-lg flex items-center justify-center">
              <CalendarIcon className="h-6 w-6 text-teal-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Appointments Today</p>
              <p className="text-2xl font-bold text-gray-900">{formatNumber(stats?.appointmentsToday || 0)}</p>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 bg-red-100 rounded-lg flex items-center justify-center">
              <PauseIcon className="h-6 w-6 text-red-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Suspended AI</p>
              <p className="text-2xl font-bold text-gray-900">{formatNumber(stats?.suspendedAiTenants || 0)}</p>
              <p className="text-xs text-gray-500">tenants</p>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 bg-orange-100 rounded-lg flex items-center justify-center">
              <WarningIcon className="h-6 w-6 text-orange-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Near Usage Limit</p>
              <p className="text-2xl font-bold text-gray-900">{formatNumber(stats?.tenantsNearUsageLimit || 0)}</p>
              <p className="text-xs text-gray-500">tenants &gt;80%</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Quick Access Section Cards */}
      <div>
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Quick Access</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <Link href="/vapi-numbers">
            <Card className="hover:shadow-md transition-shadow cursor-pointer h-full">
              <div className="flex items-center gap-4 mb-4">
                <div className="h-10 w-10 bg-purple-100 rounded-lg flex items-center justify-center">
                  <PhoneIcon className="h-5 w-5 text-purple-600" />
                </div>
                <div>
                  <h3 className="font-medium text-gray-900">VAPI Numbers</h3>
                  <p className="text-xs text-gray-500">Manage phone numbers</p>
                </div>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Available / Assigned</span>
                <span className="font-medium text-gray-900">
                  {overviewStats?.vapiNumbers.available || 0} / {overviewStats?.vapiNumbers.assigned || 0}
                </span>
              </div>
            </Card>
          </Link>

          <Link href="/leads">
            <Card className="hover:shadow-md transition-shadow cursor-pointer h-full">
              <div className="flex items-center gap-4 mb-4">
                <div className="h-10 w-10 bg-blue-100 rounded-lg flex items-center justify-center">
                  <UserPlusIcon className="h-5 w-5 text-blue-600" />
                </div>
                <div>
                  <h3 className="font-medium text-gray-900">Platform Leads</h3>
                  <p className="text-xs text-gray-500">View all leads</p>
                </div>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">New this week</span>
                <span className="font-medium text-green-600">+{overviewStats?.leads.newThisWeek || 0}</span>
              </div>
            </Card>
          </Link>

          <Link href="/industry-brains">
            <Card className="hover:shadow-md transition-shadow cursor-pointer h-full">
              <div className="flex items-center gap-4 mb-4">
                <div className="h-10 w-10 bg-yellow-100 rounded-lg flex items-center justify-center">
                  <BrainIcon className="h-5 w-5 text-yellow-600" />
                </div>
                <div>
                  <h3 className="font-medium text-gray-900">Industry Brains</h3>
                  <p className="text-xs text-gray-500">AI knowledge bases</p>
                </div>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Total Brains / Documents</span>
                <span className="font-medium text-gray-900">
                  {overviewStats?.industryBrains.total || 0} / {overviewStats?.industryBrains.documentsTotal || 0}
                </span>
              </div>
            </Card>
          </Link>

          <Link href="/integrations">
            <Card className="hover:shadow-md transition-shadow cursor-pointer h-full">
              <div className="flex items-center gap-4 mb-4">
                <div className="h-10 w-10 bg-indigo-100 rounded-lg flex items-center justify-center">
                  <PlugIcon className="h-5 w-5 text-indigo-600" />
                </div>
                <div>
                  <h3 className="font-medium text-gray-900">Integrations</h3>
                  <p className="text-xs text-gray-500">Service connections</p>
                </div>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Healthy Services</span>
                <span className="font-medium text-green-600">
                  {overviewStats?.integrations.healthyCount || 0} / {overviewStats?.integrations.totalCount || 0}
                </span>
              </div>
            </Card>
          </Link>

          <Link href="/system-health">
            <Card className="hover:shadow-md transition-shadow cursor-pointer h-full">
              <div className="flex items-center gap-4 mb-4">
                <div className={`h-10 w-10 rounded-lg flex items-center justify-center ${
                  overviewStats?.systemHealth.status === 'healthy'
                    ? 'bg-green-100'
                    : overviewStats?.systemHealth.status === 'degraded'
                    ? 'bg-yellow-100'
                    : 'bg-red-100'
                }`}>
                  <HeartIcon className={`h-5 w-5 ${
                    overviewStats?.systemHealth.status === 'healthy'
                      ? 'text-green-600'
                      : overviewStats?.systemHealth.status === 'degraded'
                      ? 'text-yellow-600'
                      : 'text-red-600'
                  }`} />
                </div>
                <div>
                  <h3 className="font-medium text-gray-900">System Health</h3>
                  <p className="text-xs text-gray-500">Platform status</p>
                </div>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">24h Uptime</span>
                <span className={`font-medium ${
                  (overviewStats?.systemHealth.uptimePercentage || 0) >= 99
                    ? 'text-green-600'
                    : 'text-yellow-600'
                }`}>
                  {overviewStats?.systemHealth.uptimePercentage || 0}%
                </span>
              </div>
            </Card>
          </Link>

          <Link href="/tenants">
            <Card className="hover:shadow-md transition-shadow cursor-pointer h-full">
              <div className="flex items-center gap-4 mb-4">
                <div className="h-10 w-10 bg-gray-100 rounded-lg flex items-center justify-center">
                  <BuildingIcon className="h-5 w-5 text-gray-600" />
                </div>
                <div>
                  <h3 className="font-medium text-gray-900">Tenants</h3>
                  <p className="text-xs text-gray-500">Manage businesses</p>
                </div>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Active / Total</span>
                <span className="font-medium text-gray-900">
                  {stats?.activeTenants || 0} / {stats?.totalTenants || 0}
                </span>
              </div>
            </Card>
          </Link>
        </div>
      </div>

      {/* System Health & Alerts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* System Health Panel */}
        <SystemHealthPanel />

        {/* Alerts Panel */}
        <AlertsPanel />
      </div>

      {/* Activity Feed & Recent Signups Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Activity Feed */}
        <ActivityFeed />

        {/* Recent Signups */}
        <Card>
          <CardTitle>Recent Signups</CardTitle>
          <CardDescription>Latest businesses that joined the platform</CardDescription>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Business</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Industry</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Plan</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Joined</th>
                </tr>
              </thead>
              <tbody>
                {stats?.recentSignups?.map((tenant) => (
                  <tr key={tenant.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-3 px-4">
                      <div>
                        <p className="font-medium text-gray-900">{tenant.name}</p>
                        <p className="text-sm text-gray-500">{tenant.subdomain}</p>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-600">
                      {tenant.industryId || 'Not specified'}
                    </td>
                    <td className="py-3 px-4">
                      <Badge variant={tenant.subscriptionTier === 'professional' ? 'primary' : 'default'}>
                        {tenant.subscriptionTier || 'Free'}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-600">
                      {formatDate(tenant.createdAt)}
                    </td>
                  </tr>
                ))}
                {(!stats?.recentSignups || stats.recentSignups.length === 0) && (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-gray-500">
                      No recent signups
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}

// Icons
function BuildingIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
    </svg>
  );
}

function UsersIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z" />
    </svg>
  );
}

function CreditCardIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
    </svg>
  );
}

function DollarIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}

function PhoneIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
    </svg>
  );
}

function CalendarIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
    </svg>
  );
}

function PauseIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 9v6m4-6v6m7-3a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}

function WarningIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
    </svg>
  );
}

function UserPlusIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
    </svg>
  );
}

function BrainIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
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

function HeartIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
    </svg>
  );
}
