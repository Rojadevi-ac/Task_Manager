import React, { useState } from 'react';
import { useAuthStore } from '../store/authStore';
import { TaskTableView } from '../features/tasks/TaskTableView';
import { CheckSquare } from 'lucide-react';

export const TasksPage = () => {
  const { user } = useAuthStore();
  const [activeFilter, setActiveFilter] = useState('me'); // 'me' | 'all'

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-surface-200 dark:border-surface-800">
        <div>
          <h1 className="text-base font-bold text-surface-900 dark:text-surface-100 flex items-center gap-2">
            <CheckSquare className="w-4 h-4 text-brand-500" /> Tasks Hub
          </h1>
          <p className="text-xs text-surface-500">
            View, filter, and track assigned action items across all projects
          </p>
        </div>

        <div className="flex items-center gap-1 bg-surface-100 dark:bg-surface-900 p-0.5 rounded-md border border-surface-200 dark:border-surface-800">
          <button
            onClick={() => setActiveFilter('me')}
            className={`px-3 py-1 text-xs rounded font-medium transition-colors ${
              activeFilter === 'me'
                ? 'bg-white dark:bg-surface-800 text-surface-900 dark:text-surface-100 shadow-xs'
                : 'text-surface-500 hover:text-surface-800'
            }`}
          >
            Assigned to Me
          </button>
          <button
            onClick={() => setActiveFilter('all')}
            className={`px-3 py-1 text-xs rounded font-medium transition-colors ${
              activeFilter === 'all'
                ? 'bg-white dark:bg-surface-800 text-surface-900 dark:text-surface-100 shadow-xs'
                : 'text-surface-500 hover:text-surface-800'
            }`}
          >
            All Workspace Tasks
          </button>
        </div>
      </div>

      <TaskTableView defaultAssigneeId={activeFilter === 'me' ? user?._id : undefined} />
    </div>
  );
};
