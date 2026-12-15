import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  CheckCircle2,
} from 'lucide-react';
import {
  format,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  isSameMonth,
  isSameDay,
  addMonths,
  subMonths,
} from 'date-fns';
import { cn } from '../../utils/cn';

export const CalendarView = ({ projectId }) => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [searchParams, setSearchParams] = useSearchParams();

  const { data: tasks = [], isLoading } = useQuery({
    queryKey: ['tasks', 'calendar', projectId, format(currentDate, 'yyyy-MM')],
    queryFn: async () => {
      let url = `/tasks?all=true`;
      if (projectId) url += `&projectId=${projectId}`;
      const res = await api.get(url);
      return res.data.data;
    },
  });

  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(monthStart);
  const startDate = startOfWeek(monthStart);
  const endDate = endOfWeek(monthEnd);

  const days = eachDayOfInterval({ start: startDate, end: endDate });

  const handleTaskClick = (task) => {
    searchParams.set('task', task._id);
    setSearchParams(searchParams);
  };

  const priorityColors = {
    critical: 'bg-red-500',
    high: 'bg-orange-500',
    medium: 'bg-amber-500',
    low: 'bg-slate-400',
  };

  return (
    <div className="space-y-4">
      {/* Calendar Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <CalendarIcon className="w-4 h-4 text-brand-500" />
          <h2 className="text-sm font-bold text-surface-900 dark:text-surface-100 font-mono">
            {format(currentDate, 'MMMM yyyy')}
          </h2>
        </div>

        <div className="flex items-center gap-1">
          <Button
            size="xs"
            variant="outline"
            onClick={() => setCurrentDate(new Date())}
          >
            Today
          </Button>
          <button
            onClick={() => setCurrentDate(subMonths(currentDate, 1))}
            className="p-1 rounded border border-surface-200 dark:border-surface-700 hover:bg-surface-100 dark:hover:bg-surface-800"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setCurrentDate(addMonths(currentDate, 1))}
            className="p-1 rounded border border-surface-200 dark:border-surface-700 hover:bg-surface-100 dark:hover:bg-surface-800"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="border border-surface-200 dark:border-surface-800 rounded-lg overflow-hidden bg-white dark:bg-surface-900 shadow-xs">
        {/* Days of Week Header */}
        <div className="grid grid-cols-7 border-b border-surface-200 dark:border-surface-800 bg-surface-50 dark:bg-surface-950/60 text-center text-[11px] font-semibold text-surface-500 py-2 uppercase">
          <div>Sun</div>
          <div>Mon</div>
          <div>Tue</div>
          <div>Wed</div>
          <div>Thu</div>
          <div>Fri</div>
          <div>Sat</div>
        </div>

        {/* Days Grid */}
        <div className="grid grid-cols-7 divide-x divide-y divide-surface-200 dark:divide-surface-800">
          {days.map((day) => {
            const dayTasks = tasks.filter((t) => t.dueDate && isSameDay(new Date(t.dueDate), day));
            const isToday = isSameDay(day, new Date());
            const isCurrentMonth = isSameMonth(day, monthStart);

            return (
              <div
                key={day.toISOString()}
                className={cn(
                  'min-h-[100px] p-1.5 flex flex-col justify-between transition-colors',
                  !isCurrentMonth && 'bg-surface-50/50 dark:bg-surface-950/40 text-surface-400',
                  isToday && 'bg-brand-50/20 dark:bg-brand-950/20'
                )}
              >
                <div className="flex items-center justify-between mb-1">
                  <span
                    className={cn(
                      'text-xs font-mono font-medium w-5 h-5 flex items-center justify-center rounded-full',
                      isToday
                        ? 'bg-brand-600 text-white font-bold'
                        : 'text-surface-700 dark:text-surface-300'
                    )}
                  >
                    {format(day, 'd')}
                  </span>
                  {dayTasks.length > 0 && (
                    <span className="text-[10px] font-mono text-surface-400">
                      {dayTasks.length}
                    </span>
                  )}
                </div>

                {/* Day Tasks preview */}
                <div className="space-y-1 overflow-y-auto max-h-20 flex-1">
                  {dayTasks.map((t) => (
                    <div
                      key={t._id}
                      onClick={() => handleTaskClick(t)}
                      className="px-1.5 py-0.5 rounded bg-surface-100 dark:bg-surface-800 hover:bg-surface-200 dark:hover:bg-surface-700 cursor-pointer text-[10px] text-surface-800 dark:text-surface-200 font-medium truncate flex items-center gap-1"
                      title={t.title}
                    >
                      <span
                        className={cn(
                          'w-1.5 h-1.5 rounded-full shrink-0',
                          priorityColors[t.priority] || 'bg-slate-400'
                        )}
                      />
                      <span className="truncate">{t.title}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
