import React from 'react';
import { cn } from '../../utils/cn';

export const Skeleton = ({ className, ...props }) => (
  <div
    className={cn('animate-pulse bg-surface-200 dark:bg-surface-800 rounded', className)}
    {...props}
  />
);

export const SkeletonCard = () => (
  <div className="p-4 border border-surface-200 dark:border-surface-800 rounded-lg bg-white dark:bg-surface-900 space-y-3">
    <div className="flex items-center justify-between">
      <Skeleton className="h-4 w-28" />
      <Skeleton className="h-4 w-12" />
    </div>
    <Skeleton className="h-3 w-full" />
    <Skeleton className="h-3 w-3/4" />
    <div className="flex items-center justify-between pt-2">
      <Skeleton className="h-6 w-16 rounded-full" />
      <Skeleton className="h-6 w-6 rounded-full" />
    </div>
  </div>
);

export const SkeletonRow = () => (
  <tr className="border-b border-surface-200 dark:border-surface-800">
    <td className="p-3"><Skeleton className="h-3.5 w-16" /></td>
    <td className="p-3"><Skeleton className="h-3.5 w-48" /></td>
    <td className="p-3"><Skeleton className="h-3.5 w-20" /></td>
    <td className="p-3"><Skeleton className="h-3.5 w-16" /></td>
    <td className="p-3"><Skeleton className="h-6 w-6 rounded-full" /></td>
    <td className="p-3"><Skeleton className="h-3.5 w-24" /></td>
  </tr>
);
