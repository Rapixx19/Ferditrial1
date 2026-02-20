'use client';

import { cn } from '@/lib/utils';
import { Button } from './button';

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: {
    label: string;
    onClick?: () => void;
    href?: string;
  };
  variant?: 'default' | 'compact';
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  variant = 'default',
  className,
}: EmptyStateProps) {
  const isCompact = variant === 'compact';

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center',
        isCompact ? 'py-8 px-4' : 'py-16 px-6',
        className
      )}
    >
      {icon && (
        <div
          className={cn(
            'flex items-center justify-center rounded-full bg-gray-100 dark:bg-gray-800 text-gray-400 dark:text-gray-500',
            isCompact ? 'h-12 w-12 mb-3' : 'h-16 w-16 mb-4'
          )}
        >
          {icon}
        </div>
      )}
      <h3
        className={cn(
          'font-semibold text-gray-900 dark:text-gray-100',
          isCompact ? 'text-sm' : 'text-lg'
        )}
      >
        {title}
      </h3>
      {description && (
        <p
          className={cn(
            'text-gray-500 dark:text-gray-400 max-w-sm',
            isCompact ? 'text-xs mt-1' : 'text-sm mt-2'
          )}
        >
          {description}
        </p>
      )}
      {action && (
        <div className={cn(isCompact ? 'mt-3' : 'mt-6')}>
          {action.href ? (
            <a href={action.href}>
              <Button size={isCompact ? 'sm' : 'md'}>
                {action.label}
              </Button>
            </a>
          ) : (
            <Button size={isCompact ? 'sm' : 'md'} onClick={action.onClick}>
              {action.label}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

// Pre-built empty states for common scenarios
export function NoDataEmptyState({
  title = 'No data yet',
  description = 'Start by adding some data to see it here.',
  action,
}: Partial<EmptyStateProps>) {
  return (
    <EmptyState
      icon={
        <svg
          className="h-6 w-6"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4"
          />
        </svg>
      }
      title={title}
      description={description}
      action={action}
    />
  );
}

export function ErrorEmptyState({
  title = 'Something went wrong',
  description = 'An error occurred while loading this content. Please try again.',
  action,
}: Partial<EmptyStateProps>) {
  return (
    <EmptyState
      icon={
        <svg
          className="h-6 w-6"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
          />
        </svg>
      }
      title={title}
      description={description}
      action={action || { label: 'Try again', onClick: () => window.location.reload() }}
    />
  );
}
