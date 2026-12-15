import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../services/api';
import { CalendarView } from '../features/calendar/CalendarView';
import { Select } from '../components/ui/Select';
import { Calendar as CalendarIcon } from 'lucide-react';

export const CalendarPage = () => {
  const [selectedProjectId, setSelectedProjectId] = useState('');

  const { data: projects = [] } = useQuery({
    queryKey: ['projects'],
    queryFn: async () => {
      const res = await api.get('/projects');
      return res.data.data;
    },
  });

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-surface-200 dark:border-surface-800">
        <div>
          <h1 className="text-base font-bold text-surface-900 dark:text-surface-100 flex items-center gap-2">
            <CalendarIcon className="w-4 h-4 text-brand-500" /> Deliverables Calendar
          </h1>
          <p className="text-xs text-surface-500">
            Monthly schedule of deadlines, release milestones, and task targets
          </p>
        </div>

        <div className="w-64">
          <Select
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
          >
            <option value="">All Workspace Projects</option>
            {projects.map((p) => (
              <option key={p._id} value={p._id}>
                [{p.key}] {p.name}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <CalendarView projectId={selectedProjectId || undefined} />
    </div>
  );
};
