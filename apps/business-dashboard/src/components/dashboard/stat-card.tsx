'use client';

import { cn } from '@/lib/utils';
import { StatCardSkeleton } from '@/components/ui/skeleton';

interface TrendProps {
  value: number;
  direction: 'up' | 'down' | 'neutral';
  period?: string;
}

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  trend?: TrendProps;
  icon?: React.ReactNode;
  iconColor?: 'primary' | 'success' | 'warning' | 'danger' | 'info';
  isLoading?: boolean;
  onClick?: () => void;
  className?: string;
}

const iconColorClasses = {
  primary: 'bg-primary/10 text-primary',
  success: 'bg-green-100 text-green-600',
  warning: 'bg-yellow-100 text-yellow-600',
  danger: 'bg-red-100 text-red-600',
  info: 'bg-blue-100 text-blue-600',
};

function TrendIndicator({ value, direction, period }: TrendProps) {
  const isPositive = direction === 'up';
  const isNegative = direction === 'down';

  return (
    <div className="flex items-center gap-1 text-sm">
      {direction !== 'neutral' && (
        <span
          className={cn(
            'flex items-center font-medium',
            isPositive && 'text-green-600',
            isNegative && 'text-red-600'
          )}
        >
          {isPositive ? (
            <svg
              className="h-4 w-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M7 17l9.2-9.2M17 17V7H7"
              />
            </svg>
          ) : (
            <svg
              className="h-4 w-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M17 7l-9.2 9.2M7 7v10h10"
              />
            </svg>
          )}
          {Math.abs(value)}%
        </span>
      )}
      {period && <span className="text-gray-500">{period}</span>}
    </div>
  );
}

export function StatCard({
  title,
  value,
  subtitle,
  trend,
  icon,
  iconColor = 'primary',
  isLoading = false,
  onClick,
  className,
}: StatCardProps) {
  if (isLoading) {
    return <StatCardSkeleton />;
  }

  return (
    <div
      className={cn(
        'group bg-white dark:bg-gray-800 rounded-xl p-6 shadow-soft-sm border border-gray-100 dark:border-gray-700',
        'transition-all duration-200 ease-out',
        onClick && [
          'cursor-pointer',
          'hover:-translate-y-1.5',
          'hover:scale-[1.02]',
          'hover:shadow-xl hover:shadow-gray-200/50 dark:hover:shadow-gray-900/50',
          'hover:border-gray-200 dark:hover:border-gray-600',
          'active:scale-[0.98]',
          'active:shadow-lg',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
        ],
        'animate-fade-in',
        className
      )}
      onClick={onClick}
      tabIndex={onClick ? 0 : undefined}
      role={onClick ? 'button' : undefined}
      onKeyDown={onClick ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); } } : undefined}
    >
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <p className="text-sm font-medium text-gray-500 dark:text-gray-400">{title}</p>
          <p className="text-3xl font-bold text-gray-900 dark:text-gray-100 tracking-tight">
            {value}
          </p>
          {trend && <TrendIndicator {...trend} />}
          {subtitle && !trend && (
            <p className="text-sm text-gray-500 dark:text-gray-400">{subtitle}</p>
          )}
        </div>
        {icon && (
          <div
            className={cn(
              'flex items-center justify-center h-12 w-12 rounded-xl transition-transform duration-200',
              'group-hover:scale-110',
              iconColorClasses[iconColor]
            )}
          >
            {icon}
          </div>
        )}
      </div>
    </div>
  );
}

// Pre-configured stat cards for common use cases
export function CustomersStatCard({
  total,
  newThisMonth,
  isLoading,
  onClick,
}: {
  total: number;
  newThisMonth: number;
  isLoading?: boolean;
  onClick?: () => void;
}) {
  const trendValue = total > 0 ? Math.round((newThisMonth / total) * 100) : 0;

  return (
    <StatCard
      title="Total Customers"
      value={total.toLocaleString()}
      trend={{
        value: trendValue,
        direction: newThisMonth > 0 ? 'up' : 'neutral',
        period: 'this month',
      }}
      icon={
        <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
          />
        </svg>
      }
      iconColor="info"
      isLoading={isLoading}
      onClick={onClick}
    />
  );
}

export function AppointmentsStatCard({
  todayCount,
  upcomingCount,
  isLoading,
  onClick,
}: {
  todayCount: number;
  upcomingCount: number;
  isLoading?: boolean;
  onClick?: () => void;
}) {
  return (
    <StatCard
      title="Today's Appointments"
      value={todayCount}
      subtitle={`${upcomingCount} upcoming`}
      icon={
        <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
          />
        </svg>
      }
      iconColor="success"
      isLoading={isLoading}
      onClick={onClick}
    />
  );
}

export function CallsStatCard({
  totalCalls,
  averageDuration,
  isLoading,
  onClick,
}: {
  totalCalls: number;
  averageDuration: number;
  isLoading?: boolean;
  onClick?: () => void;
}) {
  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <StatCard
      title="Total Calls"
      value={totalCalls.toLocaleString()}
      subtitle={`Avg ${formatDuration(averageDuration)}`}
      icon={
        <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"
          />
        </svg>
      }
      iconColor="primary"
      isLoading={isLoading}
      onClick={onClick}
    />
  );
}

export function LeadsStatCard({
  total,
  conversionRate,
  isLoading,
  onClick,
}: {
  total: number;
  conversionRate: number;
  isLoading?: boolean;
  onClick?: () => void;
}) {
  return (
    <StatCard
      title="Active Leads"
      value={total.toLocaleString()}
      trend={{
        value: conversionRate,
        direction: conversionRate > 0 ? 'up' : 'neutral',
        period: 'conversion',
      }}
      icon={
        <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"
          />
        </svg>
      }
      iconColor="warning"
      isLoading={isLoading}
      onClick={onClick}
    />
  );
}
