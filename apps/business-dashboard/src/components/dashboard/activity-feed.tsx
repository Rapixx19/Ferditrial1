'use client';

import { cn } from '@/lib/utils';
import { ActivityFeedSkeleton } from '@/components/ui/skeleton';
import { NoDataEmptyState } from '@/components/ui/empty-state';

export type ActivityType = 'call' | 'appointment' | 'message' | 'lead' | 'customer';

export interface Activity {
  id: string;
  type: ActivityType;
  title: string;
  description?: string;
  timestamp: string;
  status?: 'success' | 'warning' | 'error' | 'info';
  user?: {
    name: string;
    avatar?: string;
  };
  link?: string;
}

interface ActivityFeedProps {
  activities: Activity[];
  isLoading?: boolean;
  maxItems?: number;
  onViewAll?: () => void;
  title?: string;
  className?: string;
}

const activityIcons: Record<ActivityType, React.ReactNode> = {
  call: (
    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.5}
        d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"
      />
    </svg>
  ),
  appointment: (
    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.5}
        d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
      />
    </svg>
  ),
  message: (
    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.5}
        d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
      />
    </svg>
  ),
  lead: (
    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.5}
        d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"
      />
    </svg>
  ),
  customer: (
    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.5}
        d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
      />
    </svg>
  ),
};

const activityColors: Record<ActivityType, string> = {
  call: 'bg-primary/10 text-primary',
  appointment: 'bg-green-100 text-green-600',
  message: 'bg-blue-100 text-blue-600',
  lead: 'bg-yellow-100 text-yellow-600',
  customer: 'bg-purple-100 text-purple-600',
};

const statusDotColors: Record<string, string> = {
  success: 'bg-green-500',
  warning: 'bg-yellow-500',
  error: 'bg-red-500',
  info: 'bg-blue-500',
};

function formatRelativeTime(timestamp: string): string {
  const now = new Date();
  const then = new Date(timestamp);
  const diffInSeconds = Math.floor((now.getTime() - then.getTime()) / 1000);

  if (diffInSeconds < 60) {
    return 'Just now';
  }
  if (diffInSeconds < 3600) {
    const mins = Math.floor(diffInSeconds / 60);
    return `${mins} min${mins > 1 ? 's' : ''} ago`;
  }
  if (diffInSeconds < 86400) {
    const hours = Math.floor(diffInSeconds / 3600);
    return `${hours} hour${hours > 1 ? 's' : ''} ago`;
  }
  if (diffInSeconds < 604800) {
    const days = Math.floor(diffInSeconds / 86400);
    return `${days} day${days > 1 ? 's' : ''} ago`;
  }
  return then.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

function ActivityItem({ activity }: { activity: Activity }) {
  const Component = activity.link ? 'a' : 'div';

  return (
    <Component
      href={activity.link}
      className={cn(
        'flex items-start gap-3 group',
        activity.link && 'cursor-pointer'
      )}
    >
      <div className="relative flex-shrink-0">
        <div
          className={cn(
            'flex items-center justify-center h-8 w-8 rounded-full',
            activityColors[activity.type]
          )}
        >
          {activityIcons[activity.type]}
        </div>
        {activity.status && (
          <div
            className={cn(
              'absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white',
              statusDotColors[activity.status]
            )}
          />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p
          className={cn(
            'text-sm text-gray-900 truncate',
            activity.link && 'group-hover:text-primary'
          )}
        >
          {activity.title}
        </p>
        {activity.description && (
          <p className="text-xs text-gray-500 truncate mt-0.5">
            {activity.description}
          </p>
        )}
        <p className="text-xs text-gray-400 mt-1">
          {formatRelativeTime(activity.timestamp)}
        </p>
      </div>
    </Component>
  );
}

export function ActivityFeed({
  activities,
  isLoading = false,
  maxItems = 10,
  onViewAll,
  title = 'Recent Activity',
  className,
}: ActivityFeedProps) {
  if (isLoading) {
    return (
      <div
        className={cn(
          'bg-white rounded-xl p-6 shadow-soft-sm border border-gray-100',
          className
        )}
      >
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
        </div>
        <ActivityFeedSkeleton items={maxItems} />
      </div>
    );
  }

  const displayActivities = activities.slice(0, maxItems);

  return (
    <div
      className={cn(
        'bg-white rounded-xl p-6 shadow-soft-sm border border-gray-100 animate-fade-in',
        className
      )}
    >
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
        {onViewAll && activities.length > 0 && (
          <button
            onClick={onViewAll}
            className="text-sm text-primary hover:text-primary/80 font-medium"
          >
            View all
          </button>
        )}
      </div>

      {displayActivities.length === 0 ? (
        <NoDataEmptyState
          title="No recent activity"
          description="Activity will appear here as you use the platform."
          variant="compact"
        />
      ) : (
        <div className="space-y-4">
          {displayActivities.map((activity, index) => (
            <div key={activity.id} className="relative">
              {index < displayActivities.length - 1 && (
                <div className="absolute left-4 top-10 bottom-0 w-px bg-gray-100 -mb-4" />
              )}
              <ActivityItem activity={activity} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
