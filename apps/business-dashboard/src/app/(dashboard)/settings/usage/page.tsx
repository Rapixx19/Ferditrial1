'use client';

import Link from 'next/link';
import { PageWrapper } from '@/components/layout';
import { useUsage } from '@/lib/hooks/use-usage';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

// Helper function to format date
function formatDate(dateString: string | null): string {
  if (!dateString) return 'N/A';
  return new Date(dateString).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

// Skeleton components
function UsageCardSkeleton() {
  return (
    <Card>
      <CardHeader>
        <Skeleton className="h-6 w-48 mb-2" />
        <Skeleton className="h-4 w-64" />
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <Skeleton className="h-8 w-32" />
            <Skeleton className="h-6 w-20" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function UsageBarsSkeleton() {
  return (
    <Card>
      <CardHeader>
        <Skeleton className="h-6 w-32 mb-2" />
        <Skeleton className="h-4 w-48" />
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="space-y-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-2 w-full rounded-full" />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export default function UsagePage() {
  const { isLoading, usage, plan, limits, formattedPlan, formattedUsage } = useUsage();

  const getUsagePercentage = (used: number, limit: number) => {
    if (limit <= 0) return 0; // Unlimited or invalid
    return Math.min((used / limit) * 100, 100);
  };

  const getUsageColor = (percentage: number) => {
    if (percentage >= 90) return 'bg-red-500';
    if (percentage >= 75) return 'bg-yellow-500';
    return 'bg-primary';
  };

  const formatLimit = (limit: number): string => {
    if (limit === -1) return 'Unlimited';
    return limit.toLocaleString();
  };

  return (
    <PageWrapper>
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-sm text-gray-500 mb-2">
            <Link href="/settings" className="hover:text-primary">
              Settings
            </Link>
            <span>/</span>
            <span>Usage</span>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Plan Usage</h1>
          <p className="text-gray-500 mt-1">Monitor your usage and plan limits</p>
        </div>
      </div>

      {/* Current Plan */}
      {isLoading ? (
        <UsageCardSkeleton />
      ) : (
        <Card>
          <CardHeader>
            <div className="flex items-start justify-between">
              <div>
                <CardTitle>Current Plan</CardTitle>
                <CardDescription>Your subscription tier and billing period</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {plan && formattedPlan ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center">
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        fill="none"
                        viewBox="0 0 24 24"
                        strokeWidth={1.5}
                        stroke="currentColor"
                        className="w-6 h-6 text-primary"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456zM16.894 20.567L16.5 21.75l-.394-1.183a2.25 2.25 0 00-1.423-1.423L13.5 18.75l1.183-.394a2.25 2.25 0 001.423-1.423l.394-1.183.394 1.183a2.25 2.25 0 001.423 1.423l1.183.394-1.183.394a2.25 2.25 0 00-1.423 1.423z"
                        />
                      </svg>
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-gray-900">{formattedPlan.name}</h3>
                      <p className="text-gray-500">${formattedPlan.price.toLocaleString()}/month</p>
                    </div>
                  </div>
                  <Badge variant={plan.status === 'active' ? 'success' : 'warning'}>
                    {plan.status === 'active' ? 'Active' : plan.status}
                  </Badge>
                </div>

                <div className="grid grid-cols-2 gap-4 pt-4 border-t border-gray-200">
                  <div>
                    <p className="text-sm text-gray-500">Current billing period</p>
                    <p className="font-medium text-gray-900">
                      {formatDate(plan.currentPeriodStart)} - {formatDate(plan.currentPeriodEnd)}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-500">Billing</p>
                    <p className="font-medium text-gray-900">Managed by administrator</p>
                  </div>
                </div>

                {/* Plan Features */}
                <div className="pt-4 border-t border-gray-200">
                  <p className="text-sm font-medium text-gray-700 mb-2">Plan includes:</p>
                  <ul className="grid grid-cols-2 gap-2">
                    {formattedPlan.features.slice(0, 8).map((feature, index) => (
                      <li key={index} className="flex items-center gap-2 text-sm text-gray-600">
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          fill="none"
                          viewBox="0 0 24 24"
                          strokeWidth={1.5}
                          stroke="currentColor"
                          className="w-4 h-4 text-green-500 flex-shrink-0"
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                        </svg>
                        {feature}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : (
              <div className="text-center py-8">
                <p className="text-gray-500">No active subscription</p>
                <p className="text-sm text-gray-400 mt-2">Contact your administrator to set up a plan</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Usage Metrics */}
      {isLoading ? (
        <UsageBarsSkeleton />
      ) : usage && formattedUsage ? (
        <Card>
          <CardHeader>
            <CardTitle>Current Usage</CardTitle>
            <CardDescription>Track your usage across different features this billing period</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* AI Call Minutes */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-gray-700">AI Call Minutes</span>
                  <span className="text-xs text-gray-500">
                    {formattedUsage.aiCalls.used.toLocaleString()} /{' '}
                    {formatLimit(formattedUsage.aiCalls.limit)} {formattedUsage.aiCalls.unit}
                  </span>
                </div>
                <div className="w-full h-3 bg-gray-200 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${getUsageColor(
                      getUsagePercentage(formattedUsage.aiCalls.used, formattedUsage.aiCalls.limit)
                    )} transition-all duration-300`}
                    style={{
                      width: `${getUsagePercentage(formattedUsage.aiCalls.used, formattedUsage.aiCalls.limit)}%`,
                    }}
                  />
                </div>
                {limits && (
                  <p className="text-xs text-gray-500 mt-1">
                    {Math.round(limits.percentMinutesUsed)}% used &middot; {limits.minutesRemaining.toLocaleString()}{' '}
                    remaining
                  </p>
                )}
              </div>

              {/* SMS/WhatsApp Messages */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-gray-700">SMS/WhatsApp Messages</span>
                  <span className="text-xs text-gray-500">
                    {formattedUsage.messages.used.toLocaleString()} /{' '}
                    {formatLimit(formattedUsage.messages.limit)} {formattedUsage.messages.unit}
                  </span>
                </div>
                <div className="w-full h-3 bg-gray-200 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${getUsageColor(
                      getUsagePercentage(formattedUsage.messages.used, formattedUsage.messages.limit)
                    )} transition-all duration-300`}
                    style={{
                      width: `${getUsagePercentage(formattedUsage.messages.used, formattedUsage.messages.limit)}%`,
                    }}
                  />
                </div>
                {limits && (
                  <p className="text-xs text-gray-500 mt-1">
                    {Math.round(limits.percentMessagesUsed)}% used &middot; {limits.messagesRemaining.toLocaleString()}{' '}
                    remaining
                  </p>
                )}
              </div>
            </div>

            {/* Usage Warning */}
            {limits && !limits.withinLimits && (
              <div className="mt-6 bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                <div className="flex items-start gap-2">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={1.5}
                    stroke="currentColor"
                    className="w-5 h-5 text-yellow-600 mt-0.5"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"
                    />
                  </svg>
                  <div>
                    <p className="text-sm font-medium text-yellow-800">Plan Limits Exceeded</p>
                    <p className="text-sm text-yellow-700">
                      You have exceeded your plan limits. Contact your administrator to upgrade your plan or to discuss
                      overage charges.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}

      {/* Plan Limits Overview */}
      {plan && formattedPlan && (
        <Card>
          <CardHeader>
            <CardTitle>Plan Limits</CardTitle>
            <CardDescription>Resource limits included in your {formattedPlan.name} plan</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <div className="p-3 bg-gray-50 rounded-lg">
                <p className="text-xs text-gray-500 uppercase tracking-wider">Phone Numbers</p>
                <p className="text-lg font-semibold text-gray-900">
                  {formatLimit(formattedPlan.limits.phoneNumbers)}
                </p>
              </div>
              <div className="p-3 bg-gray-50 rounded-lg">
                <p className="text-xs text-gray-500 uppercase tracking-wider">Team Members</p>
                <p className="text-lg font-semibold text-gray-900">
                  {formatLimit(formattedPlan.limits.staffMembers)}
                </p>
              </div>
              <div className="p-3 bg-gray-50 rounded-lg">
                <p className="text-xs text-gray-500 uppercase tracking-wider">Locations</p>
                <p className="text-lg font-semibold text-gray-900">
                  {formatLimit(formattedPlan.limits.locations)}
                </p>
              </div>
              <div className="p-3 bg-gray-50 rounded-lg">
                <p className="text-xs text-gray-500 uppercase tracking-wider">Knowledge Docs</p>
                <p className="text-lg font-semibold text-gray-900">
                  {formatLimit(formattedPlan.limits.knowledgeDocuments)}
                </p>
              </div>
              <div className="p-3 bg-gray-50 rounded-lg">
                <p className="text-xs text-gray-500 uppercase tracking-wider">AI Minutes</p>
                <p className="text-lg font-semibold text-gray-900">
                  {formatLimit(formattedPlan.limits.aiCallMinutes)}/mo
                </p>
              </div>
              <div className="p-3 bg-gray-50 rounded-lg">
                <p className="text-xs text-gray-500 uppercase tracking-wider">Messages</p>
                <p className="text-lg font-semibold text-gray-900">
                  {formatLimit(formattedPlan.limits.smsMessages)}/mo
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Contact Info */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center gap-3 text-sm text-gray-600">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={1.5}
              stroke="currentColor"
              className="w-5 h-5 text-gray-400"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z"
              />
            </svg>
            <span>
              To upgrade your plan or manage billing, please contact your administrator or reach out to{' '}
              <a href="mailto:support@vecterai.com" className="text-primary hover:underline">
                support@vecterai.com
              </a>
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
    </PageWrapper>
  );
}
