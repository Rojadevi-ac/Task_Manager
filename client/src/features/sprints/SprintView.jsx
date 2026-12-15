import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Avatar } from '../../components/ui/Avatar';
import { Modal } from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { useToast } from '../../components/ui/Toast';
import {
  Zap,
  Play,
  CheckCircle,
  Plus,
  Calendar,
  Layers,
  Trash2,
  AlertCircle,
  CheckSquare,
  Bug,
} from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '../../utils/cn';
import { useAuthStore } from '../../store/authStore';

export const SprintView = ({ projectId }) => {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const isViewer = user?.role === 'viewer' || user?.email?.toLowerCase().startsWith('viewer@');

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isCompleteModalOpen, setIsCompleteModalOpen] = useState(false);
  const [completingSprint, setCompletingSprint] = useState(null);

  // Form State
  const [sprintName, setSprintName] = useState('');
  const [sprintGoal, setSprintGoal] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const { data: sprints = [], isLoading: isSprintsLoading } = useQuery({
    queryKey: ['sprints', projectId],
    queryFn: async () => {
      const res = await api.get(`/sprints?projectId=${projectId}`);
      return res.data.data;
    },
    enabled: !!projectId,
  });

  const { data: backlogTasks = [], isLoading: isBacklogLoading } = useQuery({
    queryKey: ['tasks', projectId, 'backlog'],
    queryFn: async () => {
      const res = await api.get(`/tasks?projectId=${projectId}&sprintId=backlog&all=true`);
      return res.data.data;
    },
    enabled: !!projectId,
  });

  const createSprintMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await api.post('/sprints', payload);
      return res.data.data;
    },
    onSuccess: (newSprint) => {
      toast.success(`Sprint '${newSprint.name}' created!`);
      queryClient.invalidateQueries({ queryKey: ['sprints', projectId] });
      setIsCreateModalOpen(false);
      setSprintName('');
      setSprintGoal('');
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to create sprint');
    },
  });

  const startSprintMutation = useMutation({
    mutationFn: async (sprintId) => {
      const res = await api.post(`/sprints/${sprintId}/start`);
      return res.data.data;
    },
    onSuccess: () => {
      toast.success('Sprint started!');
      queryClient.invalidateQueries({ queryKey: ['sprints', projectId] });
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to start sprint');
    },
  });

  const completeSprintMutation = useMutation({
    mutationFn: async ({ sprintId }) => {
      const res = await api.post(`/sprints/${sprintId}/complete`, { moveIncompleteToSprintId: null });
      return res.data.data;
    },
    onSuccess: () => {
      addXp(250, 'Sprint Completed! 🏆 (+250 XP)', 'quest');
      unlockAchievement('boss_conqueror');
      toast.success('Sprint Completed! 🏆 All team members receive +250 XP bonus!');
      queryClient.invalidateQueries({ queryKey: ['sprints', projectId] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      setIsCompleteModalOpen(false);
      setCompletingSprint(null);
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to complete sprint');
    },
  });

  const assignTaskToSprintMutation = useMutation({
    mutationFn: async ({ taskId, sprintId }) => {
      await api.put(`/tasks/${taskId}`, { sprintId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['sprints', projectId] });
    },
  });

  const handleCreateSprint = (e) => {
    e.preventDefault();
    if (!sprintName.trim() || !startDate || !endDate) return;

    createSprintMutation.mutate({
      name: sprintName,
      projectId,
      goal: sprintGoal,
      startDate,
      endDate,
    });
  };

  const handleTaskClick = (task) => {
    searchParams.set('task', task._id);
    setSearchParams(searchParams);
  };

  const activeSprint = sprints.find((s) => s.status === 'active');
  const otherSprints = sprints.filter((s) => s.status !== 'active');

  return (
    <div className="space-y-6">
      {/* Header with New Sprint CTA */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold text-surface-900 dark:text-surface-100">
            Sprint Management & Backlog
          </h2>
          <p className="text-xs text-surface-500">Plan milestones, monitor velocity, and assign backlog items</p>
        </div>

        {!isViewer && (
          <Button
            size="sm"
            leftIcon={<Plus className="w-3.5 h-3.5" />}
            onClick={() => setIsCreateModalOpen(true)}
          >
            Create Sprint
          </Button>
        )}
      </div>

      {/* Active Sprint Banner */}
      {activeSprint && (
        <div className="p-4 bg-white dark:bg-surface-900 border-2 border-brand-500/50 rounded-lg shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-brand-500 fill-brand-500/20" />
              <h3 className="text-sm font-bold text-surface-900 dark:text-surface-100">
                {activeSprint.name}
              </h3>
              <Badge variant="primary" size="xs">Active</Badge>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-surface-500 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                {format(new Date(activeSprint.startDate), 'MMM dd')} - {format(new Date(activeSprint.endDate), 'MMM dd, yyyy')}
              </span>

              {!isViewer && (
                <Button
                  size="xs"
                  variant="primary"
                  onClick={() => {
                    setCompletingSprint(activeSprint);
                    setIsCompleteModalOpen(true);
                  }}
                >
                  Complete Sprint
                </Button>
              )}
            </div>
          </div>

          {activeSprint.goal && (
            <p className="text-xs text-surface-600 dark:text-surface-300 italic bg-surface-50 dark:bg-surface-950/60 p-2 rounded border border-surface-200 dark:border-surface-800">
              Goal: "{activeSprint.goal}"
            </p>
          )}

          {/* Stats Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
            <div className="p-2 bg-surface-50 dark:bg-surface-950/40 rounded border border-surface-200 dark:border-surface-800 text-center">
              <div className="text-[10px] text-surface-400">Total Tasks</div>
              <div className="text-sm font-bold font-mono text-surface-900 dark:text-surface-100">
                {activeSprint.stats?.totalTasks || 0}
              </div>
            </div>
            <div className="p-2 bg-surface-50 dark:bg-surface-950/40 rounded border border-surface-200 dark:border-surface-800 text-center">
              <div className="text-[10px] text-surface-400">Completed</div>
              <div className="text-sm font-bold font-mono text-emerald-500">
                {activeSprint.stats?.completedTasks || 0}
              </div>
            </div>
            <div className="p-2 bg-surface-50 dark:bg-surface-950/40 rounded border border-surface-200 dark:border-surface-800 text-center">
              <div className="text-[10px] text-surface-400">In Progress</div>
              <div className="text-sm font-bold font-mono text-blue-500">
                {activeSprint.stats?.inProgressTasks || 0}
              </div>
            </div>
            <div className="p-2 bg-surface-50 dark:bg-surface-950/40 rounded border border-surface-200 dark:border-surface-800 text-center">
              <div className="text-[10px] text-surface-400">Velocity Progress</div>
              <div className="text-sm font-bold font-mono text-brand-500">
                {activeSprint.stats?.progress || 0}%
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Future / Closed Sprints */}
      <div className="space-y-4">
        {otherSprints.map((sprint) => (
          <div
            key={sprint._id}
            className="p-3 bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-800 rounded-lg shadow-xs flex flex-wrap items-center justify-between gap-3"
          >
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-surface-900 dark:text-surface-100">
                  {sprint.name}
                </span>
                <Badge variant={sprint.status === 'closed' ? 'default' : 'warning'} size="xs">
                  {sprint.status}
                </Badge>
              </div>
              <p className="text-xxs text-surface-500 mt-0.5">
                {format(new Date(sprint.startDate), 'MMM dd')} - {format(new Date(sprint.endDate), 'MMM dd, yyyy')}
                {sprint.goal ? ` • ${sprint.goal}` : ''}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-surface-500">
                {sprint.stats?.completedTasks || 0}/{sprint.stats?.totalTasks || 0} completed
              </span>

              {!isViewer && sprint.status === 'future' && !activeSprint && (
                <Button
                  size="xs"
                  variant="outline"
                  leftIcon={<Play className="w-3 h-3" />}
                  onClick={() => startSprintMutation.mutate(sprint._id)}
                >
                  Start Sprint
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Product Backlog Section */}
      <div className="bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-800 rounded-lg p-4 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-surface-700 dark:text-surface-300">
              Project Backlog
            </h3>
            <span className="text-xxs font-mono font-semibold px-2 py-0.2 bg-surface-100 dark:bg-surface-800 rounded-full text-surface-500">
              {backlogTasks.length} Unassigned to Sprint
            </span>
          </div>
        </div>

        {backlogTasks.length === 0 ? (
          <div className="py-8 text-center text-xs text-surface-400">
            No unassigned tasks in backlog. All tasks are assigned to sprints!
          </div>
        ) : (
          <div className="divide-y divide-surface-100 dark:divide-surface-800">
            {backlogTasks.map((task) => (
              <div
                key={task._id}
                className="py-2.5 flex items-center justify-between gap-3 text-xs hover:bg-surface-50 dark:hover:bg-surface-800/40 px-2 rounded transition-colors group"
              >
                <div
                  className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer"
                  onClick={() => handleTaskClick(task)}
                >
                  <span className="font-mono text-xxs font-semibold px-1.5 py-0.5 bg-surface-100 dark:bg-surface-800 rounded text-surface-500">
                    {task.key}
                  </span>
                  <span className="font-medium text-surface-900 dark:text-surface-100 truncate">
                    {task.title}
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {task.assigneeId && (
                    <Avatar src={task.assigneeId?.avatar} name={task.assigneeId?.name} size="xs" />
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create Sprint Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Create Sprint"
        description="Define sprint iteration timeframe and deliverables"
        size="sm"
      >
        <form onSubmit={handleCreateSprint} className="space-y-3.5">
          <Input
            label="Sprint Name"
            placeholder="e.g. Sprint 15 (Infrastructure Migration)"
            value={sprintName}
            onChange={(e) => setSprintName(e.target.value)}
            required
            autoFocus
          />

          <Input
            label="Sprint Goal (Optional)"
            placeholder="What is the objective of this sprint?"
            value={sprintGoal}
            onChange={(e) => setSprintGoal(e.target.value)}
          />

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Start Date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              required
            />
            <Input
              label="End Date"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              required
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-surface-200 dark:border-surface-800">
            <Button type="button" variant="outline" size="sm" onClick={() => setIsCreateModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={createSprintMutation.isPending}>
              Create Sprint
            </Button>
          </div>
        </form>
      </Modal>

      {/* Complete Sprint Modal */}
      {completingSprint && (
        <Modal
          isOpen={isCompleteModalOpen}
          onClose={() => setIsCompleteModalOpen(false)}
          title={`Complete Sprint: ${completingSprint.name}`}
          size="sm"
        >
          <div className="space-y-4">
            <div className="p-3 bg-surface-50 dark:bg-surface-950/60 rounded border border-surface-200 dark:border-surface-800 space-y-2 text-xs">
              <div className="flex justify-between">
                <span>Completed Tasks:</span>
                <span className="font-bold text-emerald-500">{completingSprint.stats?.completedTasks || 0}</span>
              </div>
              <div className="flex justify-between">
                <span>Incomplete Tasks:</span>
                <span className="font-bold text-amber-500">
                  {(completingSprint.stats?.totalTasks || 0) - (completingSprint.stats?.completedTasks || 0)}
                </span>
              </div>
            </div>

            <p className="text-xs text-surface-500">
              Incomplete tasks will automatically be moved back to the backlog for upcoming sprint planning.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-surface-200 dark:border-surface-800">
              <Button size="sm" variant="outline" onClick={() => setIsCompleteModalOpen(false)}>
                Cancel
              </Button>
              <Button
                size="sm"
                variant="primary"
                onClick={() => completeSprintMutation.mutate({ sprintId: completingSprint._id })}
                isLoading={completeSprintMutation.isPending}
              >
                Complete & Close
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
