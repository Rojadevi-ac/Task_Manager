import React from 'react';
import { cn } from '../../utils/cn';
import { ChevronDown } from 'lucide-react';

export const Select = React.forwardRef(
  ({ className, containerClassName, label, error, helperText, children, ...props }, ref) => {
    return (
      <div className={cn('w-full', containerClassName)}>
        {label && (
          <label className="block text-xs font-medium text-surface-700 dark:text-surface-300 mb-1">
            {label}
          </label>
        )}
        <div className="relative flex items-center">
          <select
            ref={ref}
            className={cn(
              'w-full h-8 pl-2.5 pr-7 text-xs bg-white dark:bg-surface-900 text-surface-900 dark:text-surface-100 border border-surface-300 dark:border-surface-700 rounded-md transition-colors appearance-none focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 disabled:opacity-50 cursor-pointer',
              error && 'border-red-500 focus:border-red-500 focus:ring-red-500',
              className
            )}
            {...props}
          >
            {children}
          </select>
          <ChevronDown className="w-3.5 h-3.5 absolute right-2 text-surface-400 pointer-events-none" />
        </div>
        {error && <p className="mt-1 text-xxs text-red-500">{error}</p>}
        {helperText && !error && (
          <p className="mt-1 text-xxs text-surface-500 dark:text-surface-400">{helperText}</p>
        )}
      </div>
    );
  }
);

Select.displayName = 'Select';
