import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import { useAuthStore } from '../store/authStore';
import { useTimerStore } from '../store/timerStore';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui/Table';
import { Avatar } from '../components/ui/Avatar';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Modal } from '../components/ui/Modal';
import { useToast } from '../components/ui/Toast';
import {
  Clock,
  Play,
  Square,
  Plus,
  Trash2,
  Calendar,
  Users,
  Folder,
} from 'lucide-react';
import { format, formatDistanceToNow } from 'date-fns';

export const TimeTrackingPage = () => {
  const { user, activeWorkspace } = useAuthStore();
  const { activeTimer, elapsedSeconds, setActiveTimer, stopTimerState } = useTimerStore();
  const queryClient = useQueryClient();
  const toast = useToast();

  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [manualTaskId, setManualTaskId] = useState('');
  const [manualHours, setManualHours] = useState('');
  const [manualDesc, setManualDesc] = useState('');
  const [manualDate, setManualDate] = useState('');

  const { data: entries = [], isLoading: isEntriesLoading } = useQuery({
    queryKey: ['time-entries', activeWorkspace?._id],
    queryFn: async () => {
      const res = await api.get('/time-tracking');
      return res.data.data;
    },
    enabled: !!activeWorkspace?._id,
  });

  const { data: summaryData } = useQuery({
    queryKey: ['time-summary', activeWorkspace?._id],
    queryFn: async () => {
      const res = await api.get('/time-tracking/summary');
      return res.data.data;
    },
    enabled: !!activeWorkspace?._id,
  });

  const { data: tasks = [] } = useQuery({
    queryKey: ['tasks', 'for-time-log'],
    queryFn: async () => {
      const res = await api.get('/tasks?all=true');
      return res.data.data;
    },
  });

  const stopTimerMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post('/time-tracking/stop');
      return res.data.data;
    },
    onSuccess: () => {
      stopTimerState();
      addXp(20, 'Time Logged! ⏳', 'xp');
      unlockAchievement('time_wizard');
      toast.success('Time session logged! +20 XP awarded.');
      queryClient.invalidateQueries({ queryKey: ['time-entries'] });
      queryClient.invalidateQueries({ queryKey: ['time-summary'] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
    onError: () => toast.error('Failed to stop timer'),
  });

  const logManualMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await api.post('/time-tracking/manual', payload);
      return res.data.data;
    },
    onSuccess: () => {
      addXp(15, 'Time Entry Logged ⏳', 'xp');
      toast.success('Time entry saved (+15 XP)');
      queryClient.invalidateQueries({ queryKey: ['time-entries'] });
      queryClient.invalidateQueries({ queryKey: ['time-summary'] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      setIsManualModalOpen(false);
      setManualHours('');
      setManualDesc('');
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to log time');
    },
  });

  const deleteEntryMutation = useMutation({
    mutationFn: async (id) => {
      await api.delete(`/time-tracking/${id}`);
    },
    onSuccess: () => {
      toast.success('Time entry removed');
      queryClient.invalidateQueries({ queryKey: ['time-entries'] });
      queryClient.invalidateQueries({ queryKey: ['time-summary'] });
    },
  });

  const handleManualSubmit = (e) => {
    e.preventDefault();
    const durationSeconds = Math.round(parseFloat(manualHours) * 3600);
    if (!manualTaskId || !durationSeconds || durationSeconds <= 0) return;

    logManualMutation.mutate({
      taskId: manualTaskId,
      durationSeconds,
      description: manualDesc,
      date: manualDate || new Date(),
    });
  };

  const formatSeconds = (secs = 0) => {
    const hrs = Math.floor(secs / 3600);
    const mins = Math.floor((secs % 3600) / 60);
    return `${hrs}h ${mins}m`;
  };

  const isViewer = user?.role === 'viewer' || user?.email?.toLowerCase().startsWith('viewer@');

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-surface-200 dark:border-surface-800">
        <div>
          <h1 className="text-base font-bold text-surface-900 dark:text-surface-100 flex items-center gap-2">
            <Clock className="w-4 h-4 text-cyan-500" /> Time Tracking & Effort Analytics
          </h1>
          <p className="text-xs text-surface-500">
            Track hours spent across tasks and projects to understand team effort and productivity
          </p>
        </div>

        {!isViewer && (
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              leftIcon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => setIsManualModalOpen(true)}
            >
              Log Time Entry
            </Button>

            {activeTimer && (
              <Button
                size="sm"
                variant="danger"
                leftIcon={<Square className="w-3.5 h-3.5 fill-current" />}
                onClick={() => stopTimerMutation.mutate()}
                isLoading={stopTimerMutation.isPending}
              >
                Stop Timer
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-800 rounded-xl shadow-xs">
          <div className="text-xs text-surface-500">Total Tracked Hours</div>
          <div className="text-xl font-bold font-mono text-cyan-600 dark:text-cyan-400 mt-1">
            {summaryData?.totalHours || 0} hrs
          </div>
          <div className="text-[10px] text-surface-400 mt-0.5">Across all workspace projects</div>
        </div>

        <div className="p-4 bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-800 rounded-xl shadow-xs">
          <div className="text-xs text-surface-500">Total Logged Sessions</div>
          <div className="text-xl font-bold font-mono text-surface-900 dark:text-surface-100 mt-1">
            {entries.length}
          </div>
          <div className="text-[10px] text-surface-400 mt-0.5">Individual time entries</div>
        </div>

        <div className="p-4 bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-800 rounded-lg shadow-xs">
          <div className="text-xs text-surface-500">Active Timer</div>
          <div className="text-xl font-bold font-mono text-brand-600 dark:text-brand-400 mt-1">
            {activeTimer ? 'Running' : 'Idle'}
          </div>
          <div className="text-[10px] text-surface-400 mt-0.5 truncate">
            {activeTimer?.taskId?.title ? `On: ${activeTimer.taskId.title}` : 'No active session'}
          </div>
        </div>
      </div>

      {/* Breakdown Grids (By Member and By Project) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* By Member */}
        <div className="p-4 bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-800 rounded-lg shadow-xs space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-surface-700 dark:text-surface-300 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5" /> Effort by Team Member
          </h3>

          <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
            {summaryData?.byUser?.map((item) => (
              <div key={item.user?._id} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <Avatar src={item.user?.avatar} name={item.user?.name} size="xs" />
                  <span className="font-medium text-surface-800 dark:text-surface-200 truncate">
                    {item.user?.name}
                  </span>
                </div>
                <span className="font-mono text-xxs font-semibold text-surface-900 dark:text-surface-100">
                  {formatSeconds(item.totalSeconds)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* By Project */}
        <div className="p-4 bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-800 rounded-lg shadow-xs space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-surface-700 dark:text-surface-300 flex items-center gap-1.5">
            <Folder className="w-3.5 h-3.5" /> Effort by Project
          </h3>

          <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
            {summaryData?.byProject?.map((item) => (
              <div key={item.project?._id} className="flex items-center justify-between text-xs">
                <span className="font-medium text-surface-800 dark:text-surface-200 truncate">
                  [{item.project?.key}] {item.project?.name}
                </span>
                <span className="font-mono text-xxs font-semibold text-surface-900 dark:text-surface-100">
                  {formatSeconds(item.totalSeconds)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Time Entries Detailed Table */}
      <div className="space-y-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-surface-700 dark:text-surface-300">
          Recent Time Logs
        </h3>

        <Table>
          <TableHeader>
            <tr>
              <TableHead>User</TableHead>
              <TableHead>Task</TableHead>
              <TableHead>Project</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Duration</TableHead>
              <TableHead className="w-12 text-right"></TableHead>
            </tr>
          </TableHeader>
          <TableBody>
            {entries.length === 0 ? (
              <tr>
                <TableCell colSpan={6} className="text-center py-8 text-surface-400">
                  No time logs recorded yet. Use the timer or manual entry to start logging effort.
                </TableCell>
              </tr>
            ) : (
              entries.map((entry) => (
                <TableRow key={entry._id}>
                  <TableCell>
                    <div className="flex items-center gap-1.5">
                      <Avatar src={entry.userId?.avatar} name={entry.userId?.name} size="xs" />
                      <span className="text-xxs font-medium">{entry.userId?.name}</span>
                    </div>
                  </TableCell>

                  <TableCell>
                    <div className="font-medium text-surface-900 dark:text-surface-100 line-clamp-1">
                      [{entry.taskId?.key}] {entry.taskId?.title}
                    </div>
                  </TableCell>

                  <TableCell>
                    <span className="text-xxs font-mono text-surface-500">
                      {entry.projectId?.name || entry.projectId?.key}
                    </span>
                  </TableCell>

                  <TableCell>
                    <span className="text-xxs font-mono text-surface-500">
                      {format(new Date(entry.startTime), 'MMM dd, yyyy')}
                    </span>
                  </TableCell>

                  <TableCell>
                    <span className="text-xxs font-mono font-bold text-surface-900 dark:text-surface-100">
                      {formatSeconds(entry.duration)}
                    </span>
                  </TableCell>

                  <TableCell className="text-right">
                    {!isViewer && (
                      <button
                        onClick={() => deleteEntryMutation.mutate(entry._id)}
                        className="p-1 text-surface-400 hover:text-red-500 transition-colors cursor-pointer"
                        title="Delete log"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Manual Time Log Modal */}
      <Modal
        isOpen={isManualModalOpen}
        onClose={() => setIsManualModalOpen(false)}
        title="Log Time Manually"
        description="Add effort spent on tasks without a live stopwatch"
        size="sm"
      >
        <form onSubmit={handleManualSubmit} className="space-y-3.5">
          <Select
            label="Task"
            value={manualTaskId}
            onChange={(e) => setManualTaskId(e.target.value)}
            required
            autoFocus
          >
            <option value="">Select a task...</option>
            {tasks.map((t) => (
              <option key={t._id} value={t._id}>
                [{t.key}] {t.title}
              </option>
            ))}
          </Select>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Hours (e.g. 2.5)"
              type="number"
              step="0.25"
              min="0.1"
              required
              placeholder="e.g. 1.5"
              value={manualHours}
              onChange={(e) => setManualHours(e.target.value)}
            />

            <Input
              label="Date"
              type="date"
              value={manualDate}
              onChange={(e) => setManualDate(e.target.value)}
            />
          </div>

          <Input
            label="Work Description (Optional)"
            placeholder="Brief summary of tasks done..."
            value={manualDesc}
            onChange={(e) => setManualDesc(e.target.value)}
          />

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-surface-200 dark:border-surface-800">
            <Button type="button" variant="outline" size="sm" onClick={() => setIsManualModalOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              isLoading={logManualMutation.isPending}
              disabled={!manualTaskId || !manualHours}
            >
              Log Time
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
