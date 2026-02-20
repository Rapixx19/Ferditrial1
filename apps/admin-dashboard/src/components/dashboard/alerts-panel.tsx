'use client';

import Link from 'next/link';
import { Card, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useAdminAlerts, AlertItem } from '@/lib/hooks/use-admin-alerts';
import { formatRelativeTime } from '@/lib/utils';

const alertTypeConfig: Record<AlertItem['type'], { icon: React.FC<{ className?: string }>; color: string }> = {
  usage_limit: { icon: ChartIcon, color: 'text-orange-500' },
  suspended_ai: { icon: PauseCircleIcon, color: 'text-red-500' },
  api_error: { icon: ExclamationIcon, color: 'text-red-500' },
  past_due: { icon: CreditCardIcon, color: 'text-yellow-500' },
};

export function AlertsPanel() {
  const { data, isLoading, error, refresh } = useAdminAlerts();

  if (isLoading && !data) {
    return (
      <Card>
        <div className="flex items-center justify-between mb-4">
          <div>
            <CardTitle>Alerts & Warnings</CardTitle>
            <CardDescription>Issues requiring attention</CardDescription>
          </div>
        </div>
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="animate-pulse p-3 border border-gray-100 rounded-lg">
              <div className="h-4 bg-gray-200 rounded w-2/3 mb-2" />
              <div className="h-3 bg-gray-200 rounded w-1/2" />
            </div>
          ))}
        </div>
      </Card>
    );
  }

  const alerts = data?.alerts || [];
  const summary = data?.summary || { total: 0, warnings: 0, errors: 0 };

  return (
    <Card>
      <div className="flex items-center justify-between mb-4">
        <div>
          <CardTitle>Alerts & Warnings</CardTitle>
          <CardDescription>Issues requiring attention</CardDescription>
        </div>
        <div className="flex items-center gap-2">
          {summary.errors > 0 && (
            <Badge variant="danger">{summary.errors} errors</Badge>
          )}
          {summary.warnings > 0 && (
            <Badge variant="warning">{summary.warnings} warnings</Badge>
          )}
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

      {alerts.length === 0 ? (
        <div className="py-8 text-center">
          <CheckCircleIcon className="h-12 w-12 text-green-500 mx-auto mb-3" />
          <p className="text-gray-500">No alerts at this time</p>
          <p className="text-sm text-gray-400 mt-1">All systems operating normally</p>
        </div>
      ) : (
        <div className="space-y-3 max-h-80 overflow-y-auto">
          {alerts.map((alert) => {
            const config = alertTypeConfig[alert.type];
            const IconComponent = config.icon;
            return (
              <div
                key={alert.id}
                className={`p-3 border rounded-lg ${
                  alert.severity === 'error'
                    ? 'border-red-200 bg-red-50'
                    : 'border-yellow-200 bg-yellow-50'
                }`}
              >
                <div className="flex items-start gap-3">
                  <IconComponent className={`h-5 w-5 mt-0.5 ${config.color}`} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-medium text-gray-900 truncate">{alert.title}</p>
                      <span className="text-xs text-gray-500 whitespace-nowrap">
                        {formatRelativeTime(alert.createdAt)}
                      </span>
                    </div>
                    <p className="text-sm text-gray-600 mt-0.5">{alert.description}</p>
                    {alert.tenantName && (
                      <Link
                        href={`/tenants/${alert.tenantId}`}
                        className="text-sm text-indigo-600 hover:text-indigo-700 mt-1 inline-block"
                      >
                        {alert.tenantName}
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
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

function ChartIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
      />
    </svg>
  );
}

function PauseCircleIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M10 9v6m4-6v6m7-3a9 9 0 11-18 0 9 9 0 0118 0z"
      />
    </svg>
  );
}

function ExclamationIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
      />
    </svg>
  );
}

function CreditCardIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"
      />
    </svg>
  );
}

function CheckCircleIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
      />
    </svg>
  );
}
