import React from 'react';
import { cn } from '@/lib/utils';

export interface CheckboxProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: string;
  description?: string;
  error?: string;
}

export const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(
  ({ className, label, description, error, id, ...props }, ref) => {
    const checkboxId = id || props.name;

    return (
      <div className="flex items-start gap-3">
        <input
          id={checkboxId}
          ref={ref}
          type="checkbox"
          className={cn(
            'h-4 w-4 mt-1 rounded border-gray-300 text-primary',
            'focus:ring-2 focus:ring-primary/20 focus:ring-offset-0',
            'disabled:opacity-50 disabled:cursor-not-allowed',
            error && 'border-red-300',
            className,
          )}
          {...props}
        />
        <div className="flex-1">
          {label && (
            <label
              htmlFor={checkboxId}
              className="text-sm font-medium text-gray-700 cursor-pointer"
            >
              {label}
            </label>
          )}
          {description && <p className="text-sm text-gray-500 mt-0.5">{description}</p>}
          {error && <p className="text-sm text-red-500 mt-1">{error}</p>}
        </div>
      </div>
    );
  },
);

Checkbox.displayName = 'Checkbox';

export default Checkbox;
