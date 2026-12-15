import React from 'react';
import { cn } from '../../utils/cn';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export const Pagination = ({ page = 1, totalPages = 1, total = 0, limit = 20, onPageChange, className }) => {
  if (totalPages <= 1 && total === 0) return null;

  const startRecord = (page - 1) * limit + 1;
  const endRecord = Math.min(page * limit, total);

  return (
    <div
      className={cn(
        'flex items-center justify-between px-3 py-2 text-xs text-surface-500 dark:text-surface-400 border-t border-surface-200 dark:border-surface-800 select-none',
        className
      )}
    >
      <div>
        Showing <span className="font-medium text-surface-900 dark:text-surface-100">{startRecord}</span> to{' '}
        <span className="font-medium text-surface-900 dark:text-surface-100">{endRecord}</span> of{' '}
        <span className="font-medium text-surface-900 dark:text-surface-100">{total}</span> items
      </div>

      <div className="flex items-center gap-1">
        <button
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          className="p-1 rounded border border-surface-300 dark:border-surface-700 hover:bg-surface-100 dark:hover:bg-surface-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          title="Previous Page"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>

        <span className="px-2 py-0.5 text-xs font-mono text-surface-700 dark:text-surface-300">
          Page {page} of {totalPages || 1}
        </span>

        <button
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          className="p-1 rounded border border-surface-300 dark:border-surface-700 hover:bg-surface-100 dark:hover:bg-surface-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          title="Next Page"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
