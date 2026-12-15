import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../services/api';
import { SprintView } from '../features/sprints/SprintView';
import { Select } from '../components/ui/Select';
import { Zap } from 'lucide-react';

export const SprintsPage = () => {
  const [selectedProjectId, setSelectedProjectId] = useState('');

  const { data: projects = [] } = useQuery({
    queryKey: ['projects'],
    queryFn: async () => {
      const res = await api.get('/projects');
      return res.data.data;
    },
  });

  React.useEffect(() => {
    if (projects.length > 0 && !selectedProjectId) {
      setSelectedProjectId(projects[0]._id);
    }
  }, [projects, selectedProjectId]);

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-surface-200 dark:border-surface-800">
        <div>
          <h1 className="text-base font-bold text-surface-900 dark:text-surface-100 flex items-center gap-2">
            <Zap className="w-4 h-4 text-brand-500" /> Sprints & Agile Planning
          </h1>
          <p className="text-xs text-surface-500">
            Monitor sprint velocity, plan iterations, and groom backlogs
          </p>
        </div>

        <div className="w-64">
          <Select
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
          >
            {projects.map((p) => (
              <option key={p._id} value={p._id}>
                [{p.key}] {p.name}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {selectedProjectId ? (
        <SprintView projectId={selectedProjectId} />
      ) : (
        <div className="py-12 text-center text-xs text-surface-400">
          Select or create a project to view sprint iterations.
        </div>
      )}
    </div>
  );
};
