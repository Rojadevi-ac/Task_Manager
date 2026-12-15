import React from 'react';
import { cn } from '../../utils/cn';

export const Tabs = ({ tabs = [], activeTab, onChange, className }) => {
  return (
    <div className={cn('flex items-center gap-1 border-b border-surface-200 dark:border-surface-800 overflow-x-auto', className)}>
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            onClick={() => onChange(tab.id)}
            className={cn(
              'flex items-center gap-1.5 px-3 py-2 text-xs font-medium border-b-2 -mb-px transition-colors whitespace-nowrap select-none',
              isActive
                ? 'border-brand-500 text-brand-600 dark:text-brand-400 font-semibold'
                : 'border-transparent text-surface-500 hover:text-surface-800 dark:hover:text-surface-200'
            )}
          >
            {tab.icon && <span className="w-3.5 h-3.5 shrink-0">{tab.icon}</span>}
            <span>{tab.label}</span>
            {tab.count !== undefined && (
              <span
                className={cn(
                  'px-1.5 py-0.2 text-[10px] rounded-full font-mono font-medium',
                  isActive
                    ? 'bg-brand-100 dark:bg-brand-950/60 text-brand-700 dark:text-brand-300'
                    : 'bg-surface-100 dark:bg-surface-800 text-surface-500 dark:text-surface-400'
                )}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};
