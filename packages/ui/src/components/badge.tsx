import React from 'react';
import { cn } from '../lib/utils.js';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'primary' | 'success' | 'warning' | 'danger' | 'info';
  size?: 'sm' | 'md';
}

const variantStyles: Record<string, string> = {
  default: 'bg-gray-100 text-gray-800',
  primary: 'bg-primary/10 text-primary',
  success: 'bg-green-100 text-green-800',
  warning: 'bg-yellow-100 text-yellow-800',
  danger: 'bg-red-100 text-red-800',
  info: 'bg-blue-100 text-blue-800',
};

const sizeStyles: Record<string, string> = {
  sm: 'px-1.5 py-0.5 text-xs',
  md: 'px-2 py-1 text-xs',
};

export function Badge({
  className,
  variant = 'default',
  size = 'md',
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center font-medium rounded-full',
        variantStyles[variant],
        sizeStyles[size],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const statusConfig: Record<string, { variant: BadgeProps['variant']; label: string }> = {
    scheduled: { variant: 'info', label: 'Scheduled' },
    confirmed: { variant: 'success', label: 'Confirmed' },
    cancelled: { variant: 'danger', label: 'Cancelled' },
    completed: { variant: 'default', label: 'Completed' },
    no_show: { variant: 'warning', label: 'No Show' },
    pending: { variant: 'warning', label: 'Pending' },
    new: { variant: 'info', label: 'New' },
    contacted: { variant: 'primary', label: 'Contacted' },
    qualified: { variant: 'primary', label: 'Qualified' },
    converted: { variant: 'success', label: 'Converted' },
    lost: { variant: 'danger', label: 'Lost' },
    in_progress: { variant: 'warning', label: 'In Progress' },
    ended: { variant: 'default', label: 'Ended' },
    active: { variant: 'success', label: 'Active' },
    inactive: { variant: 'default', label: 'Inactive' },
    success: { variant: 'success', label: 'Success' },
    error: { variant: 'danger', label: 'Error' },
    warning: { variant: 'warning', label: 'Warning' },
    info: { variant: 'info', label: 'Info' },
  };

  const config = statusConfig[status.toLowerCase()] || {
    variant: 'default' as const,
    label: status,
  };

  return <Badge variant={config.variant}>{config.label}</Badge>;
}
