import React, { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuthStore } from '../store/authStore';
import { useGamifyStore } from '../store/gamifyStore';
import { Avatar } from '../components/ui/Avatar';
import { Skeleton } from '../components/ui/Skeleton';
import { QuickTaskModal } from '../components/common/QuickTaskModal';
import { FocusModeModal } from '../components/common/FocusModeModal';
import { useToast } from '../components/ui/Toast';
import {
  FolderKanban,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ArrowRight,
  Flame,
  Plus,
  Play,
  Check,
  ShieldCheck,
  Eye,
  RefreshCw,
} from 'lucide-react';
import { formatDistanceToNow, format } from 'date-fns';

const PROJECT_BAR_COLORS = [
  'from-blue-500 to-blue-600',
  'from-indigo-500 to-indigo-600',
  'from-emerald-400 to-emerald-600',
  'from-amber-400 to-amber-500',
];

const PRIORITY_RANK = { critical: 0, high: 1, medium: 2, low: 3 };

const PRIORITY_BADGE_CLASSES = {
  critical: 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300',
  high: 'bg-orange-100 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300',
  medium: 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300',
  low: 'bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300',
};

const formatDueLabel = (dueDate) => {
  if (!dueDate) return 'No due date';
  const parsed = new Date(dueDate);
  if (Number.isNaN(parsed.getTime())) return 'No due date';
  return format(parsed, 'MMM d');
};

export const DashboardPage = () => {
  const { user, activeWorkspace } = useAuthStore();
  const addXp = useGamifyStore((state) => state.addXp);
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();

  const isViewer = user?.role === 'viewer';

  const [isQuickTaskOpen, setIsQuickTaskOpen] = useState(false);
  const [isFocusModalOpen, setIsFocusModalOpen] = useState(false);
  const [focusTask, setFocusTask] = useState(null);
  const [myWorkTab, setMyWorkTab] = useState('assigned'); // 'assigned' | 'created' | 'review'

  // Fetch workspace overview metrics
  const { data, isLoading } = useQuery({
    queryKey: ['workspace-overview', activeWorkspace?._id],
    queryFn: async () => {
      const res = await api.get('/reports/workspace-overview');
      return res.data.data;
    },
    enabled: !!activeWorkspace?._id,
  });

  // Fetch recent activities
  const { data: activities = [] } = useQuery({
    queryKey: ['activities', activeWorkspace?._id],
    queryFn: async () => {
      const res = await api.get('/activities?limit=10');
      return res.data.data || [];
    },
    enabled: !!activeWorkspace?._id,
  });

  // Fetch workspace tasks for priority queue & My Work tabs
  const { data: allTasks = [] } = useQuery({
    queryKey: ['tasks', activeWorkspace?._id, 'dashboard'],
    queryFn: async () => {
      const res = await api.get('/tasks?limit=100');
      return res.data.data || [];
    },
    enabled: !!activeWorkspace?._id,
  });

  // Fetch latest AI Sprint Risk Digest
  const { data: aiDigest } = useQuery({
    queryKey: ['ai-digest', activeWorkspace?._id],
    queryFn: async () => {
      const res = await api.get('/ai/digest');
      return res.data.data;
    },
    enabled: !!activeWorkspace?._id,
  });

  const refreshDigestMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post('/ai/digest/generate');
      return res.data.data;
    },
    onSuccess: (digest) => {
      queryClient.setQueryData(['ai-digest', activeWorkspace?._id], digest);
      toast.success('AI Sprint Risk Brief updated');
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to refresh AI brief');
    },
  });

  const toggleTaskMutation = useMutation({
    mutationFn: async ({ taskId, nextStatus }) => {
      const res = await api.put(`/tasks/${taskId}`, { status: nextStatus });
      return res.data.data;
    },
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['workspace-overview'] });
      queryClient.invalidateQueries({ queryKey: ['activities'] });
      if (updated?.status === 'completed') {
        addXp(25, `Completed ${updated.key || 'task'}`, 'task');
        toast.success('+25 XP! Task marked completed.');
      } else {
        toast.info('Task reopened.');
      }
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to update task status.');
    },
  });

  const summary = data?.summary || {};
  const projects = data?.projects || [];
  const teamWorkload = data?.teamWorkload || [];

  const currentHour = new Date().getHours();
  const greetingTime = currentHour < 12 ? 'Good morning' : currentHour < 18 ? 'Good afternoon' : 'Good evening';
  const greetingEmoji = currentHour < 18 ? '☀️' : '🌙';
  const userFirstName = user?.name ? user.name.split(' ')[0] : 'there';
  const formattedDate = format(new Date(), 'EEEE, MMMM d');

  // Top priority / upcoming active tasks from live workspace tasks
  const priorityQueueTasks = useMemo(() => {
    const active = allTasks.filter((t) => t.status !== 'completed');
    return [...active]
      .sort((a, b) => {
        const aDue = a.dueDate ? new Date(a.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
        const bDue = b.dueDate ? new Date(b.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
        if (aDue !== bDue) return aDue - bDue;
        return (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9);
      })
      .slice(0, 5);
  }, [allTasks]);

  const myWorkItems = useMemo(() => {
    const userId = user?._id;
    const assigned = allTasks.filter((t) => (t.assigneeId?._id || t.assigneeId) === userId);
    const created = allTasks.filter((t) => (t.reporterId?._id || t.reporterId) === userId);
    const review = allTasks.filter((t) => t.status === 'review');
    return { assigned, created, review };
  }, [allTasks, user?._id]);

  const displayProjects = useMemo(() => {
    return projects.slice(0, 4).map((p, idx) => {
      let deadlineLabel = `${p.completedTasks ?? 0}/${p.totalTasks ?? 0} tasks done`;
      if (p.endDate) {
        const end = new Date(p.endDate);
        if (!Number.isNaN(end.getTime())) {
          deadlineLabel = end < new Date() ? `Ended ${format(end, 'MMM d')}` : `Due ${formatDistanceToNow(end, { addSuffix: true })}`;
        }
      }
      return {
        id: p._id,
        name: p.name,
        key: p.key,
        progress: typeof p.progress === 'number' ? p.progress : 0,
        deadlineLabel,
        barColor: PROJECT_BAR_COLORS[idx % PROJECT_BAR_COLORS.length],
      };
    });
  }, [projects]);

  const totalPendingWorkload = teamWorkload.reduce((sum, m) => sum + (m.pending || 0), 0);
  const maxMemberPending = Math.max(1, ...teamWorkload.map((m) => m.pending || 0));

  const handleToggleTask = (task) => {
    if (isViewer) {
      toast.info('Read-only mode: Viewers cannot edit or complete tasks.');
      return;
    }
    const nextStatus = task.status === 'completed' ? 'todo' : 'completed';
    toggleTaskMutation.mutate({ taskId: task._id, nextStatus });
  };

  const handleLaunchFocus = (task) => {
    setFocusTask({
      _id: task._id,
      title: task.title,
      project: task.projectId?.name || 'Workspace',
    });
    setIsFocusModalOpen(true);
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-28 w-full rounded-2xl" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-24 w-full rounded-2xl" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Skeleton className="lg:col-span-7 h-72 rounded-2xl" />
          <Skeleton className="lg:col-span-5 h-72 rounded-2xl" />
        </div>
      </div>
    );
  }

  const activeProjectsCount = summary.activeProjects ?? projects.length;
  const myOpenTasksCount = summary.myTasksCount ?? myWorkItems.assigned.filter((t) => t.status !== 'completed').length;
  const overdueCount = summary.overdueTasks ?? 0;
  const completedCount = summary.completedTasks ?? 0;
  const completionRate = summary.overallCompletionRate ?? 0;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-8">
      {/* Viewer Read-Only Notification Banner */}
      {isViewer && (
        <div className="p-3 bg-blue-50/80 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-900 rounded-2xl flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-blue-900 dark:text-blue-200">
            <Eye className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
            <span>
              <strong>Read-Only Mode:</strong> You are exploring in Viewer access. All projects, tasks, sprints, metrics, and activity logs are visible, while creation, editing, and deletion operations are disabled.
            </span>
          </div>
          <span className="font-mono text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-blue-200/60 dark:bg-blue-900/60 text-blue-800 dark:text-blue-200 shrink-0">
            Read-Only
          </span>
        </div>
      )}

      {/* 1. Header Greeting Banner */}
      <div className="relative overflow-hidden p-6 rounded-3xl bg-white dark:bg-[#162032] border border-slate-200/80 dark:border-slate-800/80 shadow-xs transition-colors">
        <div className="absolute right-0 top-0 bottom-0 w-96 opacity-40 dark:opacity-20 pointer-events-none overflow-hidden">
          <svg className="w-full h-full text-blue-500" viewBox="0 0 400 150" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M0,100 C150,150 250,20 400,80 L400,150 L0,150 Z" fill="currentColor" fillOpacity="0.08" />
            <path d="M0,80 C120,40 280,120 400,50" stroke="currentColor" strokeWidth="2.5" strokeDasharray="6 6" fill="none" opacity="0.4" />
            <path d="M50,120 C180,60 300,140 400,90" stroke="currentColor" strokeWidth="2" fill="none" opacity="0.6" />
            <circle cx="280" cy="120" r="4" fill="currentColor" />
            <circle cx="180" cy="60" r="5" fill="currentColor" />
            <circle cx="350" cy="80" r="3.5" fill="currentColor" />
          </svg>
        </div>

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
              <span>{greetingTime}, {userFirstName}!</span>
              <span>{greetingEmoji}</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-2">
              <span>{formattedDate}</span>
              <span>•</span>
              <span className="font-medium text-slate-700 dark:text-slate-300">
                {myOpenTasksCount} open tasks assigned to you • {overdueCount} overdue across workspace
              </span>
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => {
                const firstTask = priorityQueueTasks[0];
                setFocusTask(
                  firstTask
                    ? { _id: firstTask._id, title: firstTask.title, project: firstTask.projectId?.name || 'Workspace' }
                    : null
                );
                setIsFocusModalOpen(true);
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold transition-all cursor-pointer shadow-2xs hover:scale-105 active:scale-95"
            >
              <Flame className="w-3.5 h-3.5 text-orange-500 fill-orange-500 animate-pulse" />
              <span>Focus Mode</span>
            </button>

            {!isViewer ? (
              <button
                onClick={() => setIsQuickTaskOpen(true)}
                className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-sm shadow-blue-500/20 transition-all cursor-pointer hover:scale-105 active:scale-95"
              >
                <Plus className="w-4 h-4" />
                <span>Create Task</span>
              </button>
            ) : (
              <div className="px-3.5 py-2 bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-blue-500" />
                <span>Viewer (Read-Only)</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 2. Top Metric Cards (Live Workspace Aggregations) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div
          onClick={() => navigate('/projects')}
          className="p-4 bg-white dark:bg-[#162032] border border-slate-200/80 dark:border-slate-800/80 rounded-2xl shadow-2xs hover:border-blue-300 dark:hover:border-blue-700 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Active Projects</span>
            <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <FolderKanban className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black font-mono text-slate-900 dark:text-white">
              {activeProjectsCount}
            </span>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {summary.totalTasks ?? 0} total tasks
            </span>
          </div>
        </div>

        <div
          onClick={() => navigate('/tasks')}
          className="p-4 bg-white dark:bg-[#162032] border border-slate-200/80 dark:border-slate-800/80 rounded-2xl shadow-2xs hover:border-indigo-300 dark:hover:border-indigo-700 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">My Open Tasks</span>
            <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black font-mono text-slate-900 dark:text-white">
              {myOpenTasksCount}
            </span>
            <span className="text-[11px] font-medium text-blue-600 dark:text-blue-400">
              {summary.inProgressTasks ?? 0} in progress
            </span>
          </div>
        </div>

        <div
          onClick={() => navigate('/tasks')}
          className="p-4 bg-white dark:bg-[#162032] border border-slate-200/80 dark:border-slate-800/80 rounded-2xl shadow-2xs hover:border-rose-300 dark:hover:border-rose-700 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Overdue Tasks</span>
            <div className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black font-mono text-rose-600 dark:text-rose-400">
              {overdueCount}
            </span>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {summary.bugTasksCount ?? 0} active bugs
            </span>
          </div>
        </div>

        <div
          onClick={() => navigate('/reports')}
          className="p-4 bg-white dark:bg-[#162032] border border-slate-200/80 dark:border-slate-800/80 rounded-2xl shadow-2xs hover:border-emerald-300 dark:hover:border-emerald-700 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Completed Tasks</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400">
              {completedCount}
            </span>
            <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
              {completionRate}% rate
            </span>
          </div>
        </div>
      </div>

      {/* AI Sprint Risk & Standup Digest */}
      {aiDigest && (
        <div className="p-4 rounded-2xl bg-white dark:bg-[#162032] border border-blue-200/80 dark:border-blue-900/60 shadow-2xs space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span>AI Sprint Risk Brief</span>
                <span
                  className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded-full font-bold ${
                    aiDigest.riskLevel === 'critical'
                      ? 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300'
                      : aiDigest.riskLevel === 'high'
                      ? 'bg-orange-100 dark:bg-orange-950 text-orange-700 dark:text-orange-300'
                      : aiDigest.riskLevel === 'medium'
                      ? 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300'
                      : 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  {aiDigest.riskLevel} risk
                </span>
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{aiDigest.summary}</p>
            </div>

            {!isViewer && (
              <button
                onClick={() => refreshDigestMutation.mutate()}
                disabled={refreshDigestMutation.isPending}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${refreshDigestMutation.isPending ? 'animate-spin' : ''}`} />
                <span>Refresh Brief</span>
              </button>
            )}
          </div>

          {aiDigest.recommendations?.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2 pt-1">
              {aiDigest.recommendations.slice(0, 3).map((rec, i) => (
                <div
                  key={i}
                  className="text-[11px] text-slate-700 dark:text-slate-300 px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#111a2e] border border-slate-200/70 dark:border-slate-800"
                >
                  {rec}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 3. Middle Row: Priority Queue (Left) + Project Progress (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white dark:bg-[#162032] border border-slate-200/80 dark:border-slate-800/80 rounded-3xl p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">Priority Queue</h2>
              <span className="px-2 py-0.5 rounded-full text-xs font-bold font-mono bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300">
                {priorityQueueTasks.length}
              </span>
            </div>
            <button
              onClick={() => navigate('/tasks')}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
            >
              View all <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-2.5">
            {priorityQueueTasks.length > 0 ? (
              priorityQueueTasks.map((t) => {
                const isDone = t.status === 'completed';
                return (
                  <div
                    key={t._id}
                    className={`p-3 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                      isDone
                        ? 'bg-slate-50/60 dark:bg-slate-900/30 border-slate-200/60 dark:border-slate-800/60 opacity-60'
                        : 'bg-slate-50/80 dark:bg-[#111a2e] border-slate-200/80 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-700'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <button
                        onClick={() => handleToggleTask(t)}
                        disabled={toggleTaskMutation.isPending}
                        title={isViewer ? 'Read-only mode' : 'Mark task completed'}
                        className={`w-5 h-5 rounded-full border flex items-center justify-center transition-all cursor-pointer shrink-0 ${
                          isDone
                            ? 'bg-emerald-500 border-emerald-500 text-white'
                            : isViewer
                            ? 'border-slate-300 dark:border-slate-600 cursor-not-allowed opacity-75'
                            : 'border-slate-300 dark:border-slate-600 hover:border-blue-500'
                        }`}
                      >
                        {isDone && <Check className="w-3 h-3 stroke-[3]" />}
                      </button>

                      <div
                        onClick={() => navigate(`/tasks?task=${t._id}`)}
                        className="min-w-0 cursor-pointer"
                      >
                        <span className="text-xs font-medium block truncate text-slate-800 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400">
                          {t.key ? `${t.key} • ` : ''}
                          {t.title}
                        </span>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-[10px] text-slate-400 dark:text-slate-500">
                            {t.projectId?.name || 'Workspace'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full font-mono uppercase tracking-wider ${
                          PRIORITY_BADGE_CLASSES[t.priority] || PRIORITY_BADGE_CLASSES.medium
                        }`}
                      >
                        {t.priority}
                      </span>

                      <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 hidden sm:inline">
                        {formatDueLabel(t.dueDate)}
                      </span>

                      <button
                        onClick={() => handleLaunchFocus(t)}
                        title="Launch Focus Session"
                        className="p-1.5 text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      >
                        <Play className="w-3 h-3 fill-current" />
                      </button>
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
                No active tasks in this workspace.
              </p>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-[#162032] border border-slate-200/80 dark:border-slate-800/80 rounded-3xl p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Project Progress</h2>
            <button
              onClick={() => navigate('/projects')}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
            >
              All projects <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-4">
            {displayProjects.length > 0 ? (
              displayProjects.map((proj) => (
                <div
                  key={proj.id}
                  onClick={() => navigate(`/projects/${proj.id}`)}
                  className="p-3 rounded-2xl bg-slate-50/60 dark:bg-[#111a2e] border border-slate-200/60 dark:border-slate-800/60 hover:border-blue-400 dark:hover:border-blue-600 transition-all cursor-pointer group"
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300">
                        {proj.key}
                      </span>
                      <span className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate">
                        {proj.name}
                      </span>
                    </div>
                    <span className="text-xs font-mono font-bold text-slate-900 dark:text-white shrink-0">
                      {proj.progress}%
                    </span>
                  </div>

                  <div className="w-full h-2 bg-slate-200/80 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full bg-gradient-to-r ${proj.barColor} rounded-full transition-all duration-500`}
                      style={{ width: `${proj.progress}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-400 mt-2 font-mono">
                    <span>{proj.deadlineLabel}</span>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
                No projects in this workspace yet.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* 4. Bottom Row: My Work (Left) + Team Activity (Middle) + Team Workload (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white dark:bg-[#162032] border border-slate-200/80 dark:border-slate-800/80 rounded-3xl p-5 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">My Work</h2>
            </div>

            <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-900 rounded-xl mb-3 text-xs">
              <button
                onClick={() => setMyWorkTab('assigned')}
                className={`flex-1 py-1 px-2 rounded-lg font-medium transition-all cursor-pointer ${
                  myWorkTab === 'assigned'
                    ? 'bg-white dark:bg-[#162032] text-blue-600 dark:text-blue-400 shadow-2xs font-semibold'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Assigned ({myWorkItems.assigned.length})
              </button>
              <button
                onClick={() => setMyWorkTab('created')}
                className={`flex-1 py-1 px-2 rounded-lg font-medium transition-all cursor-pointer ${
                  myWorkTab === 'created'
                    ? 'bg-white dark:bg-[#162032] text-blue-600 dark:text-blue-400 shadow-2xs font-semibold'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Created ({myWorkItems.created.length})
              </button>
              <button
                onClick={() => setMyWorkTab('review')}
                className={`flex-1 py-1 px-2 rounded-lg font-medium transition-all cursor-pointer ${
                  myWorkTab === 'review'
                    ? 'bg-white dark:bg-[#162032] text-blue-600 dark:text-blue-400 shadow-2xs font-semibold'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                In Review ({myWorkItems.review.length})
              </button>
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {myWorkItems[myWorkTab].length > 0 ? (
                myWorkItems[myWorkTab].slice(0, 5).map((item) => (
                  <div
                    key={item._id}
                    onClick={() => navigate(`/tasks?task=${item._id}`)}
                    className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#111a2e] border border-slate-200/60 dark:border-slate-800/60 hover:border-blue-300 dark:hover:border-blue-700 text-xs transition-all cursor-pointer"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span
                        className={`text-[9px] font-bold uppercase font-mono px-1.5 py-0.5 rounded ${
                          item.status === 'completed'
                            ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                            : item.status === 'review'
                            ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                            : 'bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                        }`}
                      >
                        {item.status.replace('_', ' ')}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400">
                        {formatDueLabel(item.dueDate)}
                      </span>
                    </div>
                    <div className="font-medium text-slate-800 dark:text-slate-200 line-clamp-1">
                      {item.key ? `${item.key} • ` : ''}
                      {item.title}
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
                  No tasks in this view.
                </p>
              )}
            </div>
          </div>

          <button
            onClick={() => navigate('/tasks')}
            className="w-full mt-3 py-2 text-xs font-semibold text-blue-600 dark:text-blue-400 bg-blue-50/50 hover:bg-blue-100 dark:bg-blue-950/30 dark:hover:bg-blue-950/60 rounded-xl transition-colors cursor-pointer text-center"
          >
            Go to My Tasks →
          </button>
        </div>

        <div className="bg-white dark:bg-[#162032] border border-slate-200/80 dark:border-slate-800/80 rounded-3xl p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span>Team Activity</span>
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
            </h2>
            <span className="text-[10px] font-mono text-slate-400">Real-time</span>
          </div>

          <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
            {activities.length > 0 ? (
              activities.map((act) => (
                <div key={act._id} className="flex items-start gap-2.5 text-xs">
                  <Avatar src={act.userId?.avatar} name={act.userId?.name} size="xs" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] text-slate-800 dark:text-slate-200 leading-snug">
                      <strong className="text-slate-900 dark:text-white">{act.userId?.name || 'Member'}</strong>{' '}
                      <span className="text-slate-500 dark:text-slate-400">{act.action?.replace('_', ' ')}</span>{' '}
                      <span className="font-medium text-blue-600 dark:text-blue-400 truncate block">
                        {act.entityTitle}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                      {formatDistanceToNow(new Date(act.createdAt), { addSuffix: true })}
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
                No recent workspace activity yet.
              </p>
            )}
          </div>
        </div>

        <div className="bg-white dark:bg-[#162032] border border-slate-200/80 dark:border-slate-800/80 rounded-3xl p-5 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">Team Workload</h2>
                <p className="text-[10px] text-slate-400">Open tasks per member</p>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-md font-semibold">
                Live
              </span>
            </div>

            <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
              {teamWorkload.length > 0 ? (
                teamWorkload.slice(0, 6).map((member) => {
                  const pct = Math.round(((member.pending || 0) / maxMemberPending) * 100);
                  return (
                    <div key={member.user._id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <Avatar src={member.user.avatar} name={member.user.name} size="xs" />
                          <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                            {member.user.name}
                          </span>
                        </div>
                        <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 shrink-0">
                          {member.pending} open / {member.completed} done
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-blue-600 dark:bg-blue-500 rounded-full transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
                  No workload assignments found.
                </p>
              )}
            </div>
          </div>

          <div className="mt-4 p-2.5 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60 flex items-center justify-between text-xs text-blue-800 dark:text-blue-300">
            <span className="font-semibold">Open assignments</span>
            <span className="text-[11px] font-mono font-bold">
              {totalPendingWorkload} tasks across {teamWorkload.length} members
            </span>
          </div>
        </div>
      </div>

      {/* Modals */}
      {!isViewer && (
        <QuickTaskModal
          isOpen={isQuickTaskOpen}
          onClose={() => setIsQuickTaskOpen(false)}
        />
      )}

      <FocusModeModal
        isOpen={isFocusModalOpen}
        onClose={() => setIsFocusModalOpen(false)}
        initialTask={focusTask}
      />
    </div>
  );
};
