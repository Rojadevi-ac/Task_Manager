import React from 'react';
import { cn } from '../../utils/cn';
import { Button } from './Button';

export const EmptyState = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  className,
}) => {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center p-8 text-center border border-dashed border-surface-200 dark:border-surface-800 rounded-lg bg-surface-50/50 dark:bg-surface-900/30',
        className
      )}
    >
      {icon && (
        <div className="w-10 h-10 rounded-lg bg-surface-100 dark:bg-surface-800 flex items-center justify-center text-surface-500 mb-3 border border-surface-200 dark:border-surface-700">
          {icon}
        </div>
      )}
      <h4 className="text-sm font-semibold text-surface-900 dark:text-surface-100">{title}</h4>
      {description && (
        <p className="text-xs text-surface-500 dark:text-surface-400 mt-1 max-w-sm">
          {description}
        </p>
      )}
      {actionLabel && onAction && (
        <div className="mt-4">
          <Button size="sm" onClick={onAction}>
            {actionLabel}
          </Button>
        </div>
      )}
    </div>
  );
};
