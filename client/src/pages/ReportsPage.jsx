import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
} from 'recharts';
import api from '../services/api';
import { useAuthStore } from '../store/authStore';
import { Button } from '../components/ui/Button';
import { Avatar } from '../components/ui/Avatar';
import { Select } from '../components/ui/Select';
import { useToast } from '../components/ui/Toast';
import {
  BarChart3,
  CheckCircle2,
  AlertTriangle,
  Bug,
  FileSpreadsheet,
  FolderKanban,
  Clock,
  Calendar,
  ArrowUpRight,
} from 'lucide-react';
import { format, formatDistanceToNow } from 'date-fns';

export const ReportsPage = () => {
  const { activeWorkspace } = useAuthStore();
  const navigate = useNavigate();
  const toast = useToast();
  const [selectedProjectId, setSelectedProjectId] = useState('');

  const { data: overviewData } = useQuery({
    queryKey: ['workspace-overview', activeWorkspace?._id],
    queryFn: async () => {
      const res = await api.get('/reports/workspace-overview');
      return res.data.data;
    },
    enabled: !!activeWorkspace?._id,
  });

  const { data: projectReport } = useQuery({
    queryKey: ['project-report', selectedProjectId],
    queryFn: async () => {
      const res = await api.get(`/reports/project/${selectedProjectId}`);
      return res.data.data;
    },
    enabled: !!selectedProjectId,
  });

  const { data: projects = [] } = useQuery({
    queryKey: ['projects'],
    queryFn: async () => {
      const res = await api.get('/projects');
      return res.data.data;
    },
  });

  const handleExportExcel = async () => {
    try {
      let url = '/reports/export-excel';
      if (selectedProjectId) url += `?projectId=${selectedProjectId}`;

      const res = await api.get(url, { responseType: 'blob' });
      const blob = new Blob([res.data], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.setAttribute('download', `task-manager-report-${Date.now()}.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast.success('Excel Report (.xlsx) exported successfully');
    } catch {
      toast.error('Failed to export Excel report');
    }
  };

  const wsSummary = overviewData?.summary || {};
  const activeSummary = selectedProjectId && projectReport?.summary ? projectReport.summary : wsSummary;

  const statusDistribution = useMemo(() => {
    if (selectedProjectId && projectReport?.summary) {
      const s = projectReport.summary;
      return [
        { name: 'To Do', value: s.todoTasks || 0, color: '#94a3b8' },
        { name: 'In Progress', value: s.inProgressTasks || 0, color: '#3b82f6' },
        { name: 'In Review', value: s.reviewTasks || 0, color: '#f59e0b' },
        { name: 'Completed', value: s.completedTasks || 0, color: '#10b981' },
      ];
    }
    return overviewData?.distribution?.status || [];
  }, [selectedProjectId, projectReport, overviewData]);

  const typeDistribution = useMemo(() => {
    if (selectedProjectId && projectReport?.typeBreakdown) {
      const tb = projectReport.typeBreakdown;
      return [
        { name: 'Task', value: tb.standard || 0, color: '#6366f1' },
        { name: 'Bug', value: tb.bugs || 0, color: '#ef4444' },
        { name: 'Feature', value: tb.features || 0, color: '#8b5cf6' },
        { name: 'Improvement', value: tb.improvements || 0, color: '#06b6d4' },
      ];
    }
    return overviewData?.distribution?.type || [];
  }, [selectedProjectId, projectReport, overviewData]);

  const priorityDistribution = overviewData?.distribution?.priority || [];
  const teamWorkload = overviewData?.teamWorkload || [];
  const upcomingDeadlines = overviewData?.upcomingDeadlines || [];
  const projectsList = overviewData?.projects || [];

  const workloadChartData = useMemo(
    () =>
      teamWorkload.map((tw) => ({
        name: tw.user?.name?.split(' ')[0] || 'Member',
        completed: tw.completed || 0,
        inProgress: tw.inProgress || 0,
        pending: Math.max(0, (tw.pending || 0) - (tw.inProgress || 0)),
      })),
    [teamWorkload]
  );

  const completionPct =
    selectedProjectId && projectReport?.summary
      ? projectReport.summary.completionRate || 0
      : wsSummary.overallCompletionRate || 0;

  const bugCount =
    selectedProjectId && projectReport?.typeBreakdown
      ? projectReport.typeBreakdown.bugs || 0
      : wsSummary.bugTasksCount || 0;

  const totalTasks = activeSummary.totalTasks || 0;
  const defectRatio = totalTasks > 0 ? Math.round((bugCount / totalTasks) * 100) : 0;

  return (
    <div className="space-y-4 max-w-7xl mx-auto pb-6">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-surface-200 dark:border-surface-800">
        <div>
          <h1 className="text-base font-bold text-surface-900 dark:text-surface-100 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-amber-500" />
            <span>Reports & Operational Analytics</span>
          </h1>
          <p className="text-xs text-surface-500">
            {selectedProjectId && projectReport?.project
              ? `Filtered view: [${projectReport.project.key}] ${projectReport.project.name}`
              : 'Workspace-wide delivery velocity, defect ratios, workload balance, and milestones'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="w-52">
            <Select
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="h-8 text-xs"
            >
              <option value="">All Workspace Projects</option>
              {projects.map((p) => (
                <option key={p._id} value={p._id}>
                  [{p.key}] {p.name}
                </option>
              ))}
            </Select>
          </div>

          <Button
            size="sm"
            variant="outline"
            leftIcon={<FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />}
            onClick={handleExportExcel}
            className="border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
          >
            Export Excel (.xlsx)
          </Button>
        </div>
      </div>

      {/* Dense 5-Card KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="p-3.5 bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-800 rounded-xl shadow-xs">
          <div className="flex items-center justify-between text-[11px] text-surface-500">
            <span>Completion Rate</span>
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
          </div>
          <div className="text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1">
            {completionPct}%
          </div>
          <div className="text-[10px] text-surface-400 mt-0.5 font-mono">
            {activeSummary.completedTasks || 0} / {totalTasks} tasks done
          </div>
        </div>

        <div className="p-3.5 bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-800 rounded-xl shadow-xs">
          <div className="flex items-center justify-between text-[11px] text-surface-500">
            <span>In Progress</span>
            <Clock className="w-3.5 h-3.5 text-blue-500" />
          </div>
          <div className="text-xl font-bold font-mono text-blue-600 dark:text-blue-400 mt-1">
            {activeSummary.inProgressTasks || 0}
          </div>
          <div className="text-[10px] text-surface-400 mt-0.5 font-mono">
            {activeSummary.reviewTasks || 0} awaiting review
          </div>
        </div>

        <div className="p-3.5 bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-800 rounded-xl shadow-xs">
          <div className="flex items-center justify-between text-[11px] text-surface-500">
            <span>Overdue Risk</span>
            <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />
          </div>
          <div className="text-xl font-bold font-mono text-rose-600 dark:text-rose-400 mt-1">
            {activeSummary.overdueTasks || 0}
          </div>
          <div className="text-[10px] text-surface-400 mt-0.5 font-mono">
            {activeSummary.todoTasks || 0} queued in backlog
          </div>
        </div>

        <div className="p-3.5 bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-800 rounded-xl shadow-xs">
          <div className="flex items-center justify-between text-[11px] text-surface-500">
            <span>Defect Ratio</span>
            <Bug className="w-3.5 h-3.5 text-amber-500" />
          </div>
          <div className="text-xl font-bold font-mono text-amber-600 dark:text-amber-400 mt-1">
            {defectRatio}%
          </div>
          <div className="text-[10px] text-surface-400 mt-0.5 font-mono">
            {bugCount} logged defect(s)
          </div>
        </div>

        <div className="p-3.5 bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-800 rounded-xl shadow-xs col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between text-[11px] text-surface-500">
            <span>Active Projects</span>
            <FolderKanban className="w-3.5 h-3.5 text-indigo-500" />
          </div>
          <div className="text-xl font-bold font-mono text-indigo-600 dark:text-indigo-400 mt-1">
            {wsSummary.activeProjects ?? projectsList.length}
          </div>
          <div className="text-[10px] text-surface-400 mt-0.5 font-mono">
            {wsSummary.totalProjects ?? projectsList.length} total in workspace
          </div>
        </div>
      </div>

      {/* Primary Charts Grid (3 Dense Panels) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Status Pipeline Bar Chart */}
        <div className="lg:col-span-4 p-4 bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-800 rounded-xl shadow-xs flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-surface-700 dark:text-surface-300">
              Workflow Stage Pipeline
            </h3>
            <span className="text-[10px] font-mono text-surface-400">{totalTasks} tasks</span>
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusDistribution} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                <RechartsTooltip
                  contentStyle={{
                    fontSize: '11px',
                    borderRadius: '8px',
                    border: '1px solid rgba(148,163,184,0.3)',
                  }}
                />
                <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                  {statusDistribution.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color || '#3b82f6'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Team Workload Stacked Bar Chart */}
        <div className="lg:col-span-5 p-4 bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-800 rounded-xl shadow-xs flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-surface-700 dark:text-surface-300">
              Team Throughput & Open Load
            </h3>
            <span className="text-[10px] font-mono text-surface-400">
              {teamWorkload.length} members
            </span>
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={workloadChartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                <RechartsTooltip
                  contentStyle={{
                    fontSize: '11px',
                    borderRadius: '8px',
                    border: '1px solid rgba(148,163,184,0.3)',
                  }}
                />
                <Bar dataKey="completed" stackId="a" fill="#10b981" name="Completed" />
                <Bar dataKey="inProgress" stackId="a" fill="#3b82f6" name="In Progress" />
                <Bar dataKey="pending" stackId="a" fill="#94a3b8" name="Queued" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Work Type Donut + Legend */}
        <div className="lg:col-span-3 p-4 bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-800 rounded-xl shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-1">
            <h3 className="text-xs font-bold uppercase tracking-wider text-surface-700 dark:text-surface-300">
              Deliverable Mix
            </h3>
            <span className="text-[10px] font-mono text-surface-400">By type</span>
          </div>
          <div className="h-36 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={typeDistribution}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={32}
                  outerRadius={54}
                  paddingAngle={3}
                >
                  {typeDistribution.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color || '#6366f1'} />
                  ))}
                </Pie>
                <RechartsTooltip contentStyle={{ fontSize: '11px', borderRadius: '8px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 gap-1.5 pt-1">
            {typeDistribution.map((item) => (
              <div
                key={item.name}
                className="flex items-center justify-between gap-1.5 text-[10px] px-2 py-1 rounded bg-surface-50 dark:bg-surface-950 min-w-0"
              >
                <span className="flex items-center gap-1.5 text-surface-600 dark:text-surface-300 truncate min-w-0">
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                  <span className="truncate">{item.name}</span>
                </span>
                <span className="font-mono font-bold text-surface-900 dark:text-surface-100 shrink-0">
                  {item.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Middle Breakdown Row: Priority + Team Member Table + Upcoming Deadlines / Sprints */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Priority Distribution */}
        <div className="lg:col-span-4 p-4 bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-800 rounded-xl shadow-xs space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-surface-700 dark:text-surface-300">
            Priority Distribution
          </h3>
          <div className="space-y-3">
            {priorityDistribution.map((item) => {
              const percent =
                wsSummary.totalTasks > 0 ? Math.round((item.value / wsSummary.totalTasks) * 100) : 0;
              return (
                <div key={item.key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-surface-700 dark:text-surface-300">{item.name}</span>
                    <span className="font-mono text-surface-900 dark:text-surface-100 font-semibold">
                      {item.value} ({percent}%)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-surface-100 dark:bg-surface-800 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${percent}%`, backgroundColor: item.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Team Capacity & Workload Roster */}
        <div className="lg:col-span-4 p-4 bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-800 rounded-xl shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-surface-700 dark:text-surface-300">
              Team Capacity Roster
            </h3>
            <span className="text-[10px] font-mono text-surface-400">Done / Open</span>
          </div>
          <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
            {teamWorkload.map((tw) => (
              <div
                key={tw.user?._id}
                className="flex items-center justify-between text-xs py-1 border-b border-surface-100 dark:border-surface-800/60 last:border-0"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Avatar src={tw.user?.avatar} name={tw.user?.name} size="xs" />
                  <div className="min-w-0">
                    <div className="truncate text-surface-800 dark:text-surface-200 font-medium">
                      {tw.user?.name}
                    </div>
                    <div className="text-[10px] text-surface-400 truncate">{tw.user?.title || 'Member'}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2 font-mono text-xxs shrink-0">
                  <span className="text-emerald-500 font-semibold">{tw.completed} done</span>
                  <span className="text-surface-400">/</span>
                  <span className="text-blue-500 font-semibold">{tw.pending} open</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Upcoming Deadlines OR Selected Project Sprints */}
        <div className="lg:col-span-4 p-4 bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-800 rounded-xl shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-surface-700 dark:text-surface-300 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-blue-500" />
              <span>{selectedProjectId ? 'Project Sprints' : '14-Day Deadlines'}</span>
            </h3>
            <span className="text-[10px] font-mono text-surface-400">
              {selectedProjectId
                ? `${projectReport?.sprints?.length || 0} sprints`
                : `${upcomingDeadlines.length} upcoming`}
            </span>
          </div>

          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {selectedProjectId ? (
              projectReport?.sprints?.length > 0 ? (
                projectReport.sprints.map((sp) => (
                  <div
                    key={sp._id}
                    className="p-2.5 rounded-lg bg-surface-50 dark:bg-surface-950 border border-surface-200/70 dark:border-surface-800 text-xs flex items-center justify-between"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-surface-900 dark:text-surface-100 truncate">
                        {sp.name}
                      </div>
                      <div className="text-[10px] font-mono text-surface-400">
                        {sp.startDate ? format(new Date(sp.startDate), 'MMM d') : '—'} →{' '}
                        {sp.endDate ? format(new Date(sp.endDate), 'MMM d') : '—'}
                      </div>
                    </div>
                    <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold shrink-0">
                      {sp.status}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-xs text-surface-400 py-8 text-center">No sprints for this project.</p>
              )
            ) : upcomingDeadlines.length > 0 ? (
              upcomingDeadlines.map((t) => (
                <div
                  key={t._id}
                  onClick={() => navigate(`/tasks?task=${t._id}`)}
                  className="p-2.5 rounded-lg bg-surface-50 dark:bg-surface-950 border border-surface-200/70 dark:border-surface-800 hover:border-blue-400 transition-colors cursor-pointer text-xs flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-surface-800 dark:text-surface-200 truncate">
                      <span className="font-mono text-[10px] text-blue-500 mr-1.5">{t.key}</span>
                      {t.title}
                    </div>
                    <div className="text-[10px] text-surface-400 font-mono">
                      {t.assigneeId?.name || 'Unassigned'} • {t.projectId?.key}
                    </div>
                  </div>
                  <span className="text-[10px] font-mono text-amber-600 dark:text-amber-400 shrink-0">
                    {t.dueDate ? formatDistanceToNow(new Date(t.dueDate), { addSuffix: true }) : '—'}
                  </span>
                </div>
              ))
            ) : (
              <p className="text-xs text-surface-400 py-8 text-center">No deadlines in the next 14 days.</p>
            )}
          </div>
        </div>
      </div>

      {/* Full Project Health Matrix */}
      <div className="p-4 bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-800 rounded-xl shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-surface-700 dark:text-surface-300">
            Project Health & Delivery Matrix
          </h3>
          <span className="text-[10px] font-mono text-surface-400">{projectsList.length} active projects</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-surface-200 dark:border-surface-800 text-[10px] uppercase font-mono text-surface-400">
                <th className="py-2 pr-3">Key</th>
                <th className="py-2 pr-3">Project</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Priority</th>
                <th className="py-2 pr-3">Tasks</th>
                <th className="py-2 pr-3 w-44">Completion</th>
                <th className="py-2 text-right">Open</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-100 dark:divide-surface-800">
              {projectsList.map((p) => (
                <tr
                  key={p._id}
                  onClick={() => navigate(`/projects/${p._id}`)}
                  className="hover:bg-surface-50 dark:hover:bg-surface-800/40 transition-colors cursor-pointer"
                >
                  <td className="py-2.5 pr-3">
                    <span className="font-mono text-xxs font-bold px-1.5 py-0.5 rounded bg-surface-100 dark:bg-surface-800">
                      {p.key}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3 font-semibold text-surface-900 dark:text-surface-100">
                    {p.name}
                  </td>
                  <td className="py-2.5 pr-3">
                    <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
                      {(p.status || 'active').replace('_', ' ')}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3">
                    <span className="text-[10px] font-mono uppercase text-surface-600 dark:text-surface-300">
                      {p.priority || 'medium'}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3 font-mono text-xxs text-surface-500">
                    {p.completedTasks}/{p.totalTasks}
                  </td>
                  <td className="py-2.5 pr-3">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 bg-surface-100 dark:bg-surface-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-brand-500 rounded-full transition-all duration-300"
                          style={{ width: `${p.progress}%` }}
                        />
                      </div>
                      <span className="font-mono text-xxs font-bold w-9 text-right">{p.progress}%</span>
                    </div>
                  </td>
                  <td className="py-2.5 text-right">
                    <ArrowUpRight className="w-3.5 h-3.5 text-surface-400 inline" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
