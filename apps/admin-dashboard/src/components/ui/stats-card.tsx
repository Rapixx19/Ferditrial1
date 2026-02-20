import React from 'react';
import { cn } from '@/lib/utils';

export interface StatsCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: React.ReactNode;
  iconBgColor?: string;
  iconColor?: string;
  trend?: {
    value: number;
    label?: string;
  };
  progress?: {
    value: number;
    max: number;
    color?: string;
  };
  className?: string;
  onClick?: () => void;
}

export function StatsCard({
  title,
  value,
  subtitle,
  icon,
  iconBgColor = 'bg-primary/10',
  iconColor = 'text-primary',
  trend,
  progress,
  className,
  onClick,
}: StatsCardProps) {
  const isPositiveTrend = trend && trend.value >= 0;

  return (
    <div
      onClick={onClick}
      className={cn(
        'bg-white rounded-xl border border-gray-200 shadow-sm p-6 transition-all duration-200',
        onClick && 'cursor-pointer hover:shadow-md hover:border-gray-300',
        className
      )}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-sm font-medium text-gray-500">{title}</p>
          <div className="mt-2 flex items-baseline gap-2">
            <p className="text-2xl font-bold text-gray-900">{value}</p>
            {trend && (
              <span
                className={cn(
                  'inline-flex items-center text-xs font-medium rounded-full px-2 py-0.5',
                  isPositiveTrend
                    ? 'bg-green-100 text-green-700'
                    : 'bg-red-100 text-red-700'
                )}
              >
                {isPositiveTrend ? (
                  <TrendUpIcon className="h-3 w-3 mr-0.5" />
                ) : (
                  <TrendDownIcon className="h-3 w-3 mr-0.5" />
                )}
                {Math.abs(trend.value)}%
              </span>
            )}
          </div>
          {subtitle && <p className="mt-1 text-xs text-gray-400">{subtitle}</p>}
          {trend?.label && <p className="mt-1 text-xs text-gray-400">{trend.label}</p>}
        </div>
        {icon && (
          <div className={cn('h-12 w-12 rounded-xl flex items-center justify-center', iconBgColor)}>
            <div className={iconColor}>{icon}</div>
          </div>
        )}
      </div>

      {progress && (
        <div className="mt-4">
          <div className="flex justify-between text-xs text-gray-500 mb-1">
            <span>{progress.value} of {progress.max}</span>
            <span>{Math.round((progress.value / progress.max) * 100)}%</span>
          </div>
          <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
            <div
              className={cn('h-full rounded-full transition-all duration-500', progress.color || 'bg-primary')}
              style={{ width: `${Math.min((progress.value / progress.max) * 100, 100)}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

// Quick stats row component
export interface QuickStat {
  label: string;
  value: string | number;
  color?: string;
}

export function QuickStatsRow({ stats, className }: { stats: QuickStat[]; className?: string }) {
  return (
    <div className={cn('flex items-center gap-6', className)}>
      {stats.map((stat, index) => (
        <div key={index} className="flex items-center gap-2">
          <div className={cn('h-2 w-2 rounded-full', stat.color || 'bg-gray-400')} />
          <span className="text-sm text-gray-600">{stat.label}:</span>
          <span className="text-sm font-semibold text-gray-900">{stat.value}</span>
        </div>
      ))}
    </div>
  );
}

// Mini stats card for dashboard grids
export interface MiniStatProps {
  label: string;
  value: string | number;
  icon?: React.ReactNode;
  color?: 'default' | 'success' | 'warning' | 'danger' | 'info';
}

const miniStatColors = {
  default: { bg: 'bg-gray-100', text: 'text-gray-600' },
  success: { bg: 'bg-green-100', text: 'text-green-600' },
  warning: { bg: 'bg-yellow-100', text: 'text-yellow-600' },
  danger: { bg: 'bg-red-100', text: 'text-red-600' },
  info: { bg: 'bg-blue-100', text: 'text-blue-600' },
};

export function MiniStat({ label, value, icon, color = 'default' }: MiniStatProps) {
  const colors = miniStatColors[color];

  return (
    <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
      {icon && (
        <div className={cn('h-8 w-8 rounded-lg flex items-center justify-center', colors.bg)}>
          <div className={cn('h-4 w-4', colors.text)}>{icon}</div>
        </div>
      )}
      <div>
        <p className="text-xs text-gray-500">{label}</p>
        <p className="text-lg font-semibold text-gray-900">{value}</p>
      </div>
    </div>
  );
}

// Stats grid component
export function StatsGrid({
  children,
  columns = 4,
  className,
}: {
  children: React.ReactNode;
  columns?: 2 | 3 | 4 | 5;
  className?: string;
}) {
  const gridCols = {
    2: 'md:grid-cols-2',
    3: 'md:grid-cols-3',
    4: 'md:grid-cols-4',
    5: 'md:grid-cols-5',
  };

  return (
    <div className={cn('grid grid-cols-1 gap-4', gridCols[columns], className)}>
      {children}
    </div>
  );
}

// Icons
function TrendUpIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
    </svg>
  );
}

function TrendDownIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 17h8m0 0V9m0 8l-8-8-4 4-6-6" />
    </svg>
  );
}
