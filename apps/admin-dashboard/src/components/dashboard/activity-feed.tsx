'use client';

import Link from 'next/link';
import { Card, CardTitle, CardDescription } from '@/components/ui/card';
import { useActivityFeed, ActivityItem } from '@/lib/hooks/use-activity-feed';
import { formatRelativeTime } from '@/lib/utils';

const activityTypeConfig: Record<ActivityItem['type'], { icon: React.FC<{ className?: string }>; bgColor: string; textColor: string }> = {
  call: { icon: PhoneIcon, bgColor: 'bg-purple-100', textColor: 'text-purple-600' },
  appointment: { icon: CalendarIcon, bgColor: 'bg-teal-100', textColor: 'text-teal-600' },
  order: { icon: ShoppingBagIcon, bgColor: 'bg-orange-100', textColor: 'text-orange-600' },
  signup: { icon: SparklesIcon, bgColor: 'bg-indigo-100', textColor: 'text-indigo-600' },
};

export function ActivityFeed() {
  const { data, isLoading, error, refresh } = useActivityFeed();

  if (isLoading && !data) {
    return (
      <Card>
        <div className="flex items-center justify-between mb-4">
          <div>
            <CardTitle>Recent Activity</CardTitle>
            <CardDescription>Platform-wide activity stream</CardDescription>
          </div>
        </div>
        <div className="space-y-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="flex items-start gap-3 animate-pulse">
              <div className="h-8 w-8 bg-gray-200 rounded-full" />
              <div className="flex-1">
                <div className="h-4 bg-gray-200 rounded w-1/2 mb-2" />
                <div className="h-3 bg-gray-200 rounded w-2/3" />
              </div>
            </div>
          ))}
        </div>
      </Card>
    );
  }

  const activities = data?.activities || [];

  return (
    <Card>
      <div className="flex items-center justify-between mb-4">
        <div>
          <CardTitle>Recent Activity</CardTitle>
          <CardDescription>Platform-wide activity stream</CardDescription>
        </div>
        <button
          onClick={refresh}
          className="p-1 text-gray-400 hover:text-gray-600 transition-colors"
          title="Refresh"
        >
          <RefreshIcon className="h-4 w-4" />
        </button>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      {activities.length === 0 ? (
        <div className="py-8 text-center">
          <ClockIcon className="h-12 w-12 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500">No recent activity</p>
        </div>
      ) : (
        <div className="space-y-1 max-h-96 overflow-y-auto">
          {activities.map((activity, index) => {
            const config = activityTypeConfig[activity.type];
            const IconComponent = config.icon;
            const isLast = index === activities.length - 1;

            return (
              <div key={activity.id} className="relative">
                {/* Timeline line */}
                {!isLast && (
                  <div className="absolute left-4 top-10 bottom-0 w-px bg-gray-200" />
                )}

                <div className="flex items-start gap-3 py-2.5">
                  {/* Icon */}
                  <div className={`h-8 w-8 rounded-full ${config.bgColor} flex items-center justify-center flex-shrink-0 z-10`}>
                    <IconComponent className={`h-4 w-4 ${config.textColor}`} />
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-gray-900 truncate">
                        {activity.title}
                      </p>
                      <span className="text-xs text-gray-400 whitespace-nowrap">
                        {formatRelativeTime(activity.createdAt)}
                      </span>
                    </div>
                    <p className="text-sm text-gray-600 truncate">{activity.description}</p>
                    {activity.tenantName && (
                      <Link
                        href={`/tenants/${activity.tenantId}`}
                        className="text-xs text-indigo-600 hover:text-indigo-700"
                      >
                        {activity.tenantName}
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {data?.hasMore && (
        <div className="mt-4 pt-4 border-t border-gray-100 text-center">
          <button className="text-sm text-indigo-600 hover:text-indigo-700 font-medium">
            View all activity
          </button>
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

function ShoppingBagIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z"
      />
    </svg>
  );
}

function SparklesIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z"
      />
    </svg>
  );
}

function ClockIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
      />
    </svg>
  );
}
