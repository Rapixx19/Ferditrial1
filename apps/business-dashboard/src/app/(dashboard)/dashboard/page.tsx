'use client';

import Link from 'next/link';
import { PageWrapper } from '@/components/layout';
import { QuickActions } from '@/components/dashboard';
import { SmartSuggestions } from '@/components/dashboard/smart-suggestions';
import { RestaurantOverview } from '@/components/dashboard/restaurant-widgets';
import useDashboard from '@/lib/hooks/use-dashboard';
import { useRestaurantDashboard } from '@/lib/hooks/use-restaurant-dashboard';
import { useAuth } from '@/lib/hooks/use-auth';

function getTimeBasedGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function getFirstName(name: string | undefined | null): string {
  if (!name) return 'there';
  return name.split(' ')[0];
}

type UserRole = 'business_owner' | 'admin' | 'staff' | 'manager' | 'super_admin';

const roleLabels: Record<string, string> = {
  business_owner: 'Business Owner',
  admin: 'Admin',
  staff: 'Staff',
  manager: 'Manager',
  super_admin: 'Super Admin',
};

const roleBadgeStyles: Record<string, string> = {
  business_owner: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400',
  admin: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  staff: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  manager: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
  super_admin: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
};

interface DailyTip {
  text: string;
  link?: string;
  linkText?: string;
}

function getDailyTips(role: UserRole): DailyTip[] {
  const dayOfWeek = new Date().getDay();

  const ownerTips: DailyTip[] = [
    {
      text: 'Review your analytics to spot trends.',
      link: '/analytics',
      linkText: 'View Analytics',
    },
    {
      text: 'Check lead conversion rates to optimize your pipeline.',
      link: '/leads',
      linkText: 'View Leads',
    },
    {
      text: 'Keep your service catalog up-to-date.',
      link: '/services',
      linkText: 'Manage Services',
    },
    { text: 'Review staff performance and appointments.', link: '/staff', linkText: 'View Staff' },
    {
      text: 'Engage with new customers to build loyalty.',
      link: '/customers',
      linkText: 'View Customers',
    },
    {
      text: 'Optimize your integrations for efficiency.',
      link: '/integrations',
      linkText: 'Manage Integrations',
    },
    { text: 'Review your AI assistant settings.', link: '/brain', linkText: 'Configure AI' },
  ];

  const adminTips: DailyTip[] = [
    {
      text: 'Review pending appointments that need confirmation.',
      link: '/appointments',
      linkText: 'View Appointments',
    },
    {
      text: 'Check for any security alerts in settings.',
      link: '/settings/security',
      linkText: 'Security Settings',
    },
    { text: 'Monitor API usage and manage keys.', link: '/settings/usage', linkText: 'View Usage' },
    {
      text: 'Ensure webhook configurations are active.',
      link: '/integrations/webhooks',
      linkText: 'View Webhooks',
    },
    { text: 'Review recent customer messages.', link: '/messages', linkText: 'View Messages' },
    {
      text: 'Update location information if needed.',
      link: '/locations',
      linkText: 'Manage Locations',
    },
    { text: 'Check calendar sync status.', link: '/integrations', linkText: 'View Integrations' },
  ];

  const staffTips: DailyTip[] = [
    {
      text: 'Check your upcoming appointments for today.',
      link: '/appointments',
      linkText: 'View Appointments',
    },
    {
      text: 'Review recent customer interactions.',
      link: '/customers',
      linkText: 'View Customers',
    },
    { text: 'Log any missed calls or follow-ups.', link: '/calls', linkText: 'View Calls' },
    {
      text: 'Update customer notes after appointments.',
      link: '/customers',
      linkText: 'View Customers',
    },
    { text: 'Check messages that need responses.', link: '/messages', linkText: 'View Messages' },
    {
      text: 'Review your schedule for the week.',
      link: '/appointments',
      linkText: 'View Schedule',
    },
    { text: 'Follow up with recent leads.', link: '/leads', linkText: 'View Leads' },
  ];

  const tips =
    role === 'business_owner'
      ? ownerTips
      : role === 'admin' || role === 'super_admin' || role === 'manager'
        ? adminTips
        : staffTips;
  return [tips[dayOfWeek % tips.length]];
}

function RoleBadge({ role }: { role: string }) {
  const label = roleLabels[role] || role;
  const style =
    roleBadgeStyles[role] || 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300';

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${style}`}
    >
      {label}
    </span>
  );
}

function ActivitySummary({
  callsCount,
  appointmentsCount,
}: {
  callsCount: number;
  appointmentsCount: number;
}) {
  const parts: string[] = [];

  if (callsCount > 0) {
    parts.push(`${callsCount} call${callsCount === 1 ? '' : 's'}`);
  }
  if (appointmentsCount > 0) {
    parts.push(`${appointmentsCount} appointment${appointmentsCount === 1 ? '' : 's'}`);
  }

  if (parts.length === 0) return null;

  return (
    <span className="text-gray-500 dark:text-gray-400"> · You had {parts.join(', ')} recently</span>
  );
}

type DateRangeOption = '7d' | '30d' | '90d' | '12m';

const dateRangeOptions: { value: DateRangeOption; label: string }[] = [
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
  { value: '90d', label: '90 days' },
  { value: '12m', label: '12 months' },
];

function formatTime(isoString: string): string {
  const date = new Date(isoString);
  const now = new Date();
  const isToday =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const isTomorrow =
    date.getDate() === tomorrow.getDate() &&
    date.getMonth() === tomorrow.getMonth() &&
    date.getFullYear() === tomorrow.getFullYear();

  const timeStr = date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

  if (isToday) return `Today at ${timeStr}`;
  if (isTomorrow) return `Tomorrow at ${timeStr}`;

  return `${date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })} at ${timeStr}`;
}

function formatRelativeTime(isoString: string): string {
  const date = new Date(isoString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function getActivityIcon(type: string): { bg: string; icon: string } {
  switch (type) {
    case 'call':
      return { bg: 'bg-blue-100', icon: 'text-blue-600' };
    case 'appointment':
      return { bg: 'bg-green-100', icon: 'text-green-600' };
    case 'message':
      return { bg: 'bg-purple-100', icon: 'text-purple-600' };
    case 'lead':
      return { bg: 'bg-amber-100', icon: 'text-amber-600' };
    default:
      return { bg: 'bg-gray-100', icon: 'text-gray-600' };
  }
}

function getStatusColor(status: string): string {
  switch (status) {
    case 'confirmed':
      return 'text-green-700 bg-green-50 border-green-200';
    case 'scheduled':
      return 'text-blue-700 bg-blue-50 border-blue-200';
    case 'pending':
      return 'text-amber-700 bg-amber-50 border-amber-200';
    case 'cancelled':
      return 'text-red-700 bg-red-50 border-red-200';
    default:
      return 'text-gray-700 bg-gray-50 border-gray-200';
  }
}

// --- Skeleton Components ---

function StatCardSkeleton() {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6 animate-pulse">
      <div className="flex items-center justify-between mb-4">
        <div className="h-4 w-24 bg-gray-200 rounded" />
        <div className="h-8 w-8 bg-gray-100 rounded-lg" />
      </div>
      <div className="h-8 w-20 bg-gray-200 rounded mb-2" />
      <div className="h-3 w-32 bg-gray-100 rounded" />
    </div>
  );
}

function ChartSkeleton() {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6 animate-pulse">
      <div className="h-5 w-32 bg-gray-200 rounded mb-2" />
      <div className="h-3 w-48 bg-gray-100 rounded mb-6" />
      <div className="flex items-end gap-1 h-48">
        {Array.from({ length: 12 }).map((_, i) => (
          <div
            key={i}
            className="flex-1 bg-gray-100 rounded-t"
            style={{ height: `${20 + Math.random() * 80}%` }}
          />
        ))}
      </div>
    </div>
  );
}

function ActivitySkeleton() {
  return (
    <div className="flex items-start gap-3 py-3 animate-pulse">
      <div className="h-9 w-9 bg-gray-100 rounded-lg flex-shrink-0" />
      <div className="flex-1 min-w-0">
        <div className="h-4 w-3/4 bg-gray-200 rounded mb-2" />
        <div className="h-3 w-1/2 bg-gray-100 rounded" />
      </div>
      <div className="h-3 w-12 bg-gray-100 rounded" />
    </div>
  );
}

function AppointmentSkeleton() {
  return (
    <div className="flex items-center gap-4 py-3 animate-pulse">
      <div className="h-10 w-10 bg-gray-100 rounded-full flex-shrink-0" />
      <div className="flex-1 min-w-0">
        <div className="h-4 w-32 bg-gray-200 rounded mb-2" />
        <div className="h-3 w-48 bg-gray-100 rounded" />
      </div>
      <div className="h-5 w-16 bg-gray-100 rounded-full" />
    </div>
  );
}

// --- Stat Card Component ---

interface StatCardProps {
  title: string;
  value: number | string;
  subtitle: string;
  trend?: { value: number; isPositive: boolean };
  icon: React.ReactNode;
  iconBg: string;
}

function StatCard({ title, value, subtitle, trend, icon, iconBg }: StatCardProps) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6 hover:shadow-md transition-shadow duration-200">
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm font-medium text-gray-500">{title}</span>
        <div className={`h-9 w-9 ${iconBg} rounded-lg flex items-center justify-center`}>
          {icon}
        </div>
      </div>
      <div className="flex items-end gap-2">
        <span className="text-2xl font-bold text-gray-900">
          {typeof value === 'number' ? value.toLocaleString() : value}
        </span>
        {trend && (
          <span
            className={`inline-flex items-center text-xs font-medium px-1.5 py-0.5 rounded-full mb-0.5 ${
              trend.isPositive ? 'text-green-700 bg-green-50' : 'text-red-700 bg-red-50'
            }`}
          >
            <svg
              className={`w-3 h-3 mr-0.5 ${trend.isPositive ? '' : 'rotate-180'}`}
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path
                fillRule="evenodd"
                d="M5.293 9.707a1 1 0 010-1.414l4-4a1 1 0 011.414 0l4 4a1 1 0 01-1.414 1.414L11 7.414V15a1 1 0 11-2 0V7.414L6.707 9.707a1 1 0 01-1.414 0z"
                clipRule="evenodd"
              />
            </svg>
            {Math.abs(trend.value)}%
          </span>
        )}
      </div>
      <p className="text-xs text-gray-500 mt-1">{subtitle}</p>
    </div>
  );
}

// --- Bar Chart Component (div-based) ---

interface BarChartProps {
  title: string;
  subtitle: string;
  data: Array<{ date: string; calls: number }>;
}

function CallTrendsChart({ title, subtitle, data }: BarChartProps) {
  const maxVal = Math.max(...data.map((d) => d.calls), 1);
  const displayData = data.length > 14 ? data.slice(-14) : data;

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6">
      <div className="mb-6">
        <h3 className="text-base font-semibold text-gray-900">{title}</h3>
        <p className="text-xs text-gray-500 mt-0.5">{subtitle}</p>
      </div>
      <div className="flex items-end gap-1 h-48">
        {displayData.map((item, i) => {
          const height = (item.calls / maxVal) * 100;
          const dateLabel = new Date(item.date).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
          });
          return (
            <div key={i} className="flex-1 flex flex-col items-center gap-1 group relative">
              <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-gray-900 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-10">
                {item.calls} calls - {dateLabel}
              </div>
              <div
                className="w-full bg-blue-500 hover:bg-blue-600 rounded-t transition-colors duration-150 min-h-[2px]"
                style={{ height: `${Math.max(height, 2)}%` }}
              />
            </div>
          );
        })}
      </div>
      <div className="flex justify-between mt-2 px-0.5">
        <span className="text-[10px] text-gray-400">
          {displayData.length > 0
            ? new Date(displayData[0].date).toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
              })
            : ''}
        </span>
        <span className="text-[10px] text-gray-400">
          {displayData.length > 0
            ? new Date(displayData[displayData.length - 1].date).toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
              })
            : ''}
        </span>
      </div>
    </div>
  );
}

// --- Appointment Trends Chart (stacked bars) ---

interface AppointmentTrendsChartProps {
  title: string;
  subtitle: string;
  data: Array<{ date: string; scheduled: number; completed: number; cancelled: number }>;
}

function AppointmentTrendsChart({ title, subtitle, data }: AppointmentTrendsChartProps) {
  const maxVal = Math.max(...data.map((d) => d.scheduled + d.completed + d.cancelled), 1);
  const displayData = data.length > 14 ? data.slice(-14) : data;

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6">
      <div className="flex items-start justify-between mb-6">
        <div>
          <h3 className="text-base font-semibold text-gray-900">{title}</h3>
          <p className="text-xs text-gray-500 mt-0.5">{subtitle}</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1">
            <div className="w-2.5 h-2.5 bg-blue-500 rounded-sm" />
            <span className="text-[10px] text-gray-500">Scheduled</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-2.5 h-2.5 bg-green-500 rounded-sm" />
            <span className="text-[10px] text-gray-500">Completed</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-2.5 h-2.5 bg-red-400 rounded-sm" />
            <span className="text-[10px] text-gray-500">Cancelled</span>
          </div>
        </div>
      </div>
      <div className="flex items-end gap-1 h-48">
        {displayData.map((item, i) => {
          const total = item.scheduled + item.completed + item.cancelled;
          const totalHeight = (total / maxVal) * 100;
          const scheduledPct = total > 0 ? (item.scheduled / total) * 100 : 0;
          const completedPct = total > 0 ? (item.completed / total) * 100 : 0;
          const cancelledPct = total > 0 ? (item.cancelled / total) * 100 : 0;
          const dateLabel = new Date(item.date).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
          });
          return (
            <div key={i} className="flex-1 flex flex-col items-center group relative">
              <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-gray-900 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-10">
                {dateLabel}: {item.scheduled}s / {item.completed}c / {item.cancelled}x
              </div>
              <div
                className="w-full flex flex-col rounded-t overflow-hidden min-h-[2px]"
                style={{ height: `${Math.max(totalHeight, 2)}%` }}
              >
                {cancelledPct > 0 && (
                  <div className="w-full bg-red-400" style={{ height: `${cancelledPct}%` }} />
                )}
                {scheduledPct > 0 && (
                  <div className="w-full bg-blue-500" style={{ height: `${scheduledPct}%` }} />
                )}
                {completedPct > 0 && (
                  <div className="w-full bg-green-500" style={{ height: `${completedPct}%` }} />
                )}
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex justify-between mt-2 px-0.5">
        <span className="text-[10px] text-gray-400">
          {displayData.length > 0
            ? new Date(displayData[0].date).toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
              })
            : ''}
        </span>
        <span className="text-[10px] text-gray-400">
          {displayData.length > 0
            ? new Date(displayData[displayData.length - 1].date).toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
              })
            : ''}
        </span>
      </div>
    </div>
  );
}

// --- Main Dashboard Page ---

export default function DashboardPage() {
  const { user, tenant } = useAuth();
  const {
    stats,
    appointments,
    activities,
    trends,
    isLoading,
    error,
    dateRange,
    setDateRange,
    refresh,
  } = useDashboard();

  // Check if tenant is a restaurant (check settings for industry code)
  const isRestaurant =
    (tenant?.settings as Record<string, unknown>)?.industryCode === 'restaurant' ||
    (tenant?.settings as Record<string, unknown>)?.industry === 'restaurant' ||
    tenant?.industryId === 'restaurant';

  // Restaurant-specific dashboard data (only fetch if restaurant)
  const restaurantData = useRestaurantDashboard();

  const greeting = getTimeBasedGreeting();
  const firstName = getFirstName(user?.name);
  const todayAppointments = stats?.appointments.todayCount ?? 0;
  const userRole = (user?.role || 'staff') as UserRole;
  const dailyTips = getDailyTips(userRole);

  // Count recent activity (from activities array - last 24h)
  const recentCallsCount = activities.filter((a) => a.type === 'call').slice(0, 5).length;
  const recentAppointmentsCount = activities
    .filter((a) => a.type === 'appointment')
    .slice(0, 5).length;

  // --- Error State ---
  if (error && !stats) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="text-center max-w-md mx-auto px-4">
          <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg
              className="w-8 h-8 text-red-500"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z"
              />
            </svg>
          </div>
          <h2 className="text-lg font-semibold text-gray-900 mb-2">Failed to load dashboard</h2>
          <p className="text-sm text-gray-500 mb-6">
            {error.message || 'Something went wrong. Please try again.'}
          </p>
          <button
            onClick={refresh}
            className="inline-flex items-center px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
          >
            <svg className="w-4 h-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
              />
            </svg>
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <PageWrapper>
      <div className="space-y-6">
        {/* --- Personalized Welcome --- */}
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                {greeting}, {firstName}
              </h1>
              <RoleBadge role={userRole} />
            </div>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {todayAppointments === 0
                ? 'You have no appointments scheduled for today.'
                : todayAppointments === 1
                  ? 'You have 1 appointment today.'
                  : `You have ${todayAppointments} appointments today.`}
              <ActivitySummary
                callsCount={recentCallsCount}
                appointmentsCount={recentAppointmentsCount}
              />
            </p>
            {/* Daily Tip */}
            {dailyTips.length > 0 && (
              <div className="flex items-start gap-2 mt-3 p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-100 dark:border-blue-800">
                <svg
                  className="w-5 h-5 text-blue-500 flex-shrink-0 mt-0.5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.5}
                    d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"
                  />
                </svg>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-blue-700 dark:text-blue-300">
                    <span className="font-medium">Tip:</span> {dailyTips[0].text}
                    {dailyTips[0].link && (
                      <>
                        {' '}
                        <Link
                          href={dailyTips[0].link}
                          className="font-medium underline hover:no-underline"
                        >
                          {dailyTips[0].linkText || 'Learn more'}
                        </Link>
                      </>
                    )}
                  </p>
                </div>
              </div>
            )}
          </div>
          <button
            onClick={refresh}
            disabled={isLoading}
            className="inline-flex items-center self-start sm:self-auto px-3 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 transition-colors flex-shrink-0"
          >
            <svg
              className={`w-4 h-4 mr-1.5 ${isLoading ? 'animate-spin' : ''}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
              />
            </svg>
            Refresh
          </button>
        </div>

        {/* --- Quick Actions --- */}
        <QuickActions />

        {/* --- Smart Suggestions --- */}
        {!isLoading && stats && (
          <SmartSuggestions
            pendingAppointments={
              (stats.appointments as unknown as Record<string, number>)?.pendingCount ?? 0
            }
            overdueFollowUps={
              (stats.leads as unknown as Record<string, number>)?.overdueFollowUps ?? 0
            }
            uncontactedLeads={(stats.leads as unknown as Record<string, number>)?.uncontacted ?? 0}
            unreadMessages={
              (stats as unknown as Record<string, Record<string, number>>)?.messages?.unread ?? 0
            }
            failedIntegrations={
              (stats as unknown as Record<string, Record<string, number>>)?.integrations?.failing ??
              0
            }
            missedCalls={(stats.calls as unknown as Record<string, number>)?.missedToday ?? 0}
            upcomingAppointments={stats.appointments.todayCount ?? 0}
            maxItems={4}
          />
        )}

        {/* --- Restaurant Overview (conditional) --- */}
        {isRestaurant && (
          <RestaurantOverview
            timeSlots={restaurantData.timeSlots}
            covers={restaurantData.covers}
            orderStatus={restaurantData.orderStatus}
            isLoading={restaurantData.isLoading}
          />
        )}

        {/* --- Stat Cards --- */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {isLoading ? (
            <>
              <StatCardSkeleton />
              <StatCardSkeleton />
              <StatCardSkeleton />
              <StatCardSkeleton />
            </>
          ) : (
            <>
              <StatCard
                title="Total Customers"
                value={stats?.customers.total ?? 0}
                subtitle={`${stats?.customers.newThisMonth ?? 0} new this month`}
                trend={
                  stats?.customers.newThisMonth
                    ? {
                        value: Math.round(
                          (stats.customers.newThisMonth /
                            Math.max(stats.customers.total - stats.customers.newThisMonth, 1)) *
                            100,
                        ),
                        isPositive: true,
                      }
                    : undefined
                }
                iconBg="bg-blue-50"
                icon={
                  <svg
                    className="w-5 h-5 text-blue-600"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.5}
                      d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z"
                    />
                  </svg>
                }
              />
              <StatCard
                title="Today's Appointments"
                value={stats?.appointments.todayCount ?? 0}
                subtitle={`${stats?.appointments.upcomingCount ?? 0} upcoming this week`}
                iconBg="bg-green-50"
                icon={
                  <svg
                    className="w-5 h-5 text-green-600"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.5}
                      d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5"
                    />
                  </svg>
                }
              />
              <StatCard
                title="Total Calls"
                value={stats?.calls.totalCalls ?? 0}
                subtitle={`Avg. ${Math.round((stats?.calls.averageDurationSeconds ?? 0) / 60)}min duration`}
                iconBg="bg-purple-50"
                icon={
                  <svg
                    className="w-5 h-5 text-purple-600"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.5}
                      d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 002.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 01-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 00-1.091-.852H4.5A2.25 2.25 0 002.25 4.5v2.25z"
                    />
                  </svg>
                }
              />
              <StatCard
                title="Total Leads"
                value={stats?.leads.total ?? 0}
                subtitle={`${stats?.leads.conversionRate ?? 0}% conversion rate`}
                trend={
                  stats?.leads.conversionRate
                    ? {
                        value: stats.leads.conversionRate,
                        isPositive: stats.leads.conversionRate > 10,
                      }
                    : undefined
                }
                iconBg="bg-amber-50"
                icon={
                  <svg
                    className="w-5 h-5 text-amber-600"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.5}
                      d="M3.75 3v11.25A2.25 2.25 0 006 16.5h2.25M3.75 3h-1.5m1.5 0h16.5m0 0h1.5m-1.5 0v11.25A2.25 2.25 0 0118 16.5h-2.25m-7.5 0h7.5m-7.5 0l-1 3m8.5-3l1 3m0 0l.5 1.5m-.5-1.5h-9.5m0 0l-.5 1.5m.75-9l3-3 2.148 2.148A12.061 12.061 0 0116.5 7.605"
                    />
                  </svg>
                }
              />
            </>
          )}
        </div>

        {/* --- Date Range Selector --- */}
        <div className="flex items-center gap-1 bg-white border border-gray-200 rounded-lg p-1 w-fit">
          {dateRangeOptions.map((option) => (
            <button
              key={option.value}
              onClick={() => setDateRange(option.value)}
              className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
                dateRange === option.value
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>

        {/* --- Charts Section --- */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {isLoading ? (
            <>
              <ChartSkeleton />
              <ChartSkeleton />
            </>
          ) : (
            <>
              <CallTrendsChart
                title="Call Trends"
                subtitle="Daily call volume over the selected period"
                data={trends?.callTrends ?? []}
              />
              <AppointmentTrendsChart
                title="Appointment Trends"
                subtitle="Scheduled, completed, and cancelled appointments"
                data={trends?.appointmentTrends ?? []}
              />
            </>
          )}
        </div>

        {/* --- Bottom Section: Activity Feed + Upcoming Appointments --- */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Activity Feed */}
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-semibold text-gray-900">Recent Activity</h3>
                <p className="text-xs text-gray-500 mt-0.5">Latest actions and events</p>
              </div>
              {activities.length > 0 && (
                <span className="text-xs font-medium text-gray-400 bg-gray-50 px-2 py-1 rounded-full">
                  {activities.length} items
                </span>
              )}
            </div>
            <div className="divide-y divide-gray-100">
              {isLoading ? (
                <>
                  <ActivitySkeleton />
                  <ActivitySkeleton />
                  <ActivitySkeleton />
                  <ActivitySkeleton />
                  <ActivitySkeleton />
                </>
              ) : activities.length === 0 ? (
                <div className="py-8 text-center">
                  <div className="w-12 h-12 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-3">
                    <svg
                      className="w-6 h-6 text-gray-300"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.5}
                        d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                    </svg>
                  </div>
                  <p className="text-sm text-gray-500">No recent activity</p>
                  <p className="text-xs text-gray-400 mt-1">
                    Activities will appear here as they happen
                  </p>
                </div>
              ) : (
                activities.slice(0, 8).map((activity) => {
                  const iconStyle = getActivityIcon(activity.type);
                  return (
                    <div
                      key={activity.id}
                      className="flex items-start gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div
                        className={`h-9 w-9 ${iconStyle.bg} rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5`}
                      >
                        {activity.type === 'call' && (
                          <svg
                            className={`w-4 h-4 ${iconStyle.icon}`}
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 002.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 01-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 00-1.091-.852H4.5A2.25 2.25 0 002.25 4.5v2.25z"
                            />
                          </svg>
                        )}
                        {activity.type === 'appointment' && (
                          <svg
                            className={`w-4 h-4 ${iconStyle.icon}`}
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5"
                            />
                          </svg>
                        )}
                        {activity.type === 'message' && (
                          <svg
                            className={`w-4 h-4 ${iconStyle.icon}`}
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M8.625 12a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H8.25m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H12m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 01-2.555-.337A5.972 5.972 0 015.41 20.97a5.969 5.969 0 01-.474-.065 4.48 4.48 0 00.978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.189 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25z"
                            />
                          </svg>
                        )}
                        {activity.type !== 'call' &&
                          activity.type !== 'appointment' &&
                          activity.type !== 'message' && (
                            <svg
                              className={`w-4 h-4 ${iconStyle.icon}`}
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z"
                              />
                            </svg>
                          )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">
                          {activity.title}
                        </p>
                        {activity.description && (
                          <p className="text-xs text-gray-500 mt-0.5 truncate">
                            {activity.description}
                          </p>
                        )}
                      </div>
                      <span className="text-[11px] text-gray-400 whitespace-nowrap flex-shrink-0">
                        {formatRelativeTime(activity.timestamp)}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Upcoming Appointments */}
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-semibold text-gray-900">Upcoming Appointments</h3>
                <p className="text-xs text-gray-500 mt-0.5">Next scheduled appointments</p>
              </div>
              {appointments.length > 0 && (
                <span className="text-xs font-medium text-gray-400 bg-gray-50 px-2 py-1 rounded-full">
                  {appointments.length} upcoming
                </span>
              )}
            </div>
            <div className="divide-y divide-gray-100">
              {isLoading ? (
                <>
                  <AppointmentSkeleton />
                  <AppointmentSkeleton />
                  <AppointmentSkeleton />
                  <AppointmentSkeleton />
                </>
              ) : appointments.length === 0 ? (
                <div className="py-8 text-center">
                  <div className="w-12 h-12 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-3">
                    <svg
                      className="w-6 h-6 text-gray-300"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.5}
                        d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5m-9-6h.008v.008H12v-.008zM12 15h.008v.008H12V15zm0 2.25h.008v.008H12v-.008zM9.75 15h.008v.008H9.75V15zm0 2.25h.008v.008H9.75v-.008zM7.5 15h.008v.008H7.5V15zm0 2.25h.008v.008H7.5v-.008z"
                      />
                    </svg>
                  </div>
                  <p className="text-sm text-gray-500">No upcoming appointments</p>
                  <p className="text-xs text-gray-400 mt-1">
                    Scheduled appointments will show here
                  </p>
                </div>
              ) : (
                appointments.map((apt) => {
                  const customerName = `${apt.customer.firstName} ${apt.customer.lastName}`;
                  const staffName = apt.staff
                    ? `${apt.staff.firstName} ${apt.staff.lastName}`.trim()
                    : null;
                  const initials =
                    `${apt.customer.firstName.charAt(0)}${apt.customer.lastName.charAt(0)}`.toUpperCase();

                  return (
                    <div key={apt.id} className="flex items-center gap-4 py-3 first:pt-0 last:pb-0">
                      <div className="h-10 w-10 bg-gradient-to-br from-blue-500 to-blue-600 rounded-full flex items-center justify-center flex-shrink-0">
                        <span className="text-xs font-semibold text-white">{initials}</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">{customerName}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          {apt.service && (
                            <span className="text-xs text-gray-500 truncate">
                              {apt.service.name}
                            </span>
                          )}
                          {apt.service && staffName && <span className="text-gray-300">|</span>}
                          {staffName && (
                            <span className="text-xs text-gray-400 truncate">{staffName}</span>
                          )}
                        </div>
                        <p className="text-[11px] text-gray-400 mt-0.5">
                          {formatTime(apt.startTime)}
                        </p>
                      </div>
                      <span
                        className={`text-[11px] font-medium px-2 py-0.5 rounded-full border capitalize flex-shrink-0 ${getStatusColor(apt.status)}`}
                      >
                        {apt.status}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </PageWrapper>
  );
}
