import React from 'react';
import { cn } from '../../utils/cn';

export const Table = ({ className, children, ...props }) => (
  <div className="w-full overflow-x-auto border border-surface-200 dark:border-surface-800 rounded-md">
    <table className={cn('w-full text-left border-collapse text-xs', className)} {...props}>
      {children}
    </table>
  </div>
);

export const TableHeader = ({ className, children, ...props }) => (
  <thead
    className={cn(
      'bg-surface-50 dark:bg-surface-900/60 border-b border-surface-200 dark:border-surface-800 text-surface-500 dark:text-surface-400 uppercase font-semibold text-[11px] tracking-wider',
      className
    )}
    {...props}
  >
    {children}
  </thead>
);

export const TableBody = ({ className, children, ...props }) => (
  <tbody
    className={cn('divide-y divide-surface-200 dark:divide-surface-800 bg-white dark:bg-surface-900', className)}
    {...props}
  >
    {children}
  </tbody>
);

export const TableRow = ({ className, children, onClick, ...props }) => (
  <tr
    onClick={onClick}
    className={cn(
      'transition-colors hover:bg-surface-50/80 dark:hover:bg-surface-800/40',
      onClick && 'cursor-pointer',
      className
    )}
    {...props}
  >
    {children}
  </tr>
);

export const TableHead = ({ className, children, ...props }) => (
  <th className={cn('px-3 py-2.5 font-semibold select-none', className)} {...props}>
    {children}
  </th>
);

export const TableCell = ({ className, children, ...props }) => (
  <td className={cn('px-3 py-2 text-surface-800 dark:text-surface-200 select-text', className)} {...props}>
    {children}
  </td>
);
