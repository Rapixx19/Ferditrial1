'use client';

import React from 'react';
import { cn } from '@/lib/utils';

export interface SwitchProps {
  checked?: boolean;
  onChange?: (checked: boolean) => void;
  disabled?: boolean;
  label?: string;
  description?: string;
  size?: 'sm' | 'md';
  className?: string;
  id?: string;
  name?: string;
}

export function Switch({
  checked = false,
  onChange,
  disabled = false,
  label,
  description,
  size = 'md',
  className,
  id,
  name,
}: SwitchProps) {
  const switchId = id || name;

  const handleClick = () => {
    if (!disabled) {
      onChange?.(!checked);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleClick();
    }
  };

  const sizeClasses = {
    sm: {
      track: 'w-8 h-4',
      thumb: 'w-3 h-3',
      translate: 'translate-x-4',
    },
    md: {
      track: 'w-11 h-6',
      thumb: 'w-4 h-4',
      translate: 'translate-x-5',
    },
  };

  return (
    <div className={cn('flex items-start gap-3', className)}>
      <button
        id={switchId}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        className={cn(
          'relative inline-flex flex-shrink-0 rounded-full transition-colors duration-200 ease-in-out',
          'focus:outline-none focus:ring-2 focus:ring-primary/20 focus:ring-offset-2',
          'disabled:opacity-50 disabled:cursor-not-allowed',
          sizeClasses[size].track,
          checked ? 'bg-primary' : 'bg-gray-200',
        )}
      >
        <span
          className={cn(
            'pointer-events-none inline-block rounded-full bg-white shadow transform transition duration-200 ease-in-out',
            sizeClasses[size].thumb,
            size === 'sm' ? 'mt-0.5 ml-0.5' : 'mt-1 ml-1',
            checked && sizeClasses[size].translate,
          )}
        />
      </button>
      {(label || description) && (
        <div className="flex-1 min-w-0">
          {label && (
            <label
              htmlFor={switchId}
              className={cn(
                'text-sm font-medium text-gray-700 cursor-pointer',
                disabled && 'cursor-not-allowed opacity-50',
              )}
              onClick={handleClick}
            >
              {label}
            </label>
          )}
          {description && (
            <p className={cn('text-sm text-gray-500 mt-0.5', disabled && 'opacity-50')}>
              {description}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export default Switch;
