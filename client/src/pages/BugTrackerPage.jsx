import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import api from '../services/api';
import { useAuthStore } from '../store/authStore';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui/Table';
import { Pagination } from '../components/ui/Pagination';
import { Badge } from '../components/ui/Badge';
import { Avatar } from '../components/ui/Avatar';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Button } from '../components/ui/Button';
import { SkeletonRow } from '../components/ui/Skeleton';
import {
  Bug,
  AlertTriangle,
  Search,
  CheckCircle2,
  Clock,
  Filter,
} from 'lucide-react';
import { format, isPast } from 'date-fns';
import { cn } from '../utils/cn';

export const BugTrackerPage = () => {
  const { activeWorkspace } = useAuthStore();
  const [searchParams, setSearchParams] = useSearchParams();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dupeQuery, setDupeQuery] = useState('');
  const [dupeMatches, setDupeMatches] = useState([]);
  const [isCheckingDupes, setIsCheckingDupes] = useState(false);

  const handleCheckDuplicates = async (e) => {
    e.preventDefault();
    if (!dupeQuery.trim()) return;
    setIsCheckingDupes(true);
    try {
      const res = await api.post('/ai/check-duplicates', { title: dupeQuery });
      setDupeMatches(res.data.data?.matches || []);
    } catch {
      setDupeMatches([]);
    } finally {
      setIsCheckingDupes(false);
    }
  };

  const { data, isLoading } = useQuery({
    queryKey: ['bugs', activeWorkspace?._id, page, search, severityFilter, statusFilter],
    queryFn: async () => {
      let url = `/tasks?taskType=bug&page=${page}&limit=15`;
      if (search) url += `&search=${encodeURIComponent(search)}`;
      if (severityFilter !== 'all') url += `&priority=${severityFilter}`;
      if (statusFilter !== 'all') url += `&status=${statusFilter}`;

      const res = await api.get(url);
      return res.data;
    },
    enabled: !!activeWorkspace?._id,
  });

  const bugs = data?.data || [];
  const pagination = data?.pagination || {};

  const priorityBadges = {
    critical: 'danger',
    high: 'warning',
    medium: 'primary',
    low: 'default',
  };

  const handleBugClick = (task) => {
    searchParams.set('task', task._id);
    setSearchParams(searchParams);
  };

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-surface-200 dark:border-surface-800">
        <div>
          <h1 className="text-base font-bold text-surface-900 dark:text-surface-100 flex items-center gap-2">
            <Bug className="w-4 h-4 text-red-500" /> Defect & Bug Tracking Center
          </h1>
          <p className="text-xs text-surface-500">
            Track defect reports, monitor bug fixes, and maintain software quality
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="danger" size="sm">
            {pagination.total || 0} Open Bugs
          </Badge>
        </div>
      </div>

      {/* AI Semantic Duplicate Bug Detector */}
      <form
        onSubmit={handleCheckDuplicates}
        className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-2"
      >
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-700 dark:text-blue-300 shrink-0">
            <span>AI Duplicate Bug Check:</span>
          </div>
          <input
            value={dupeQuery}
            onChange={(e) => setDupeQuery(e.target.value)}
            placeholder="Describe a bug to check for existing semantic duplicates..."
            className="flex-1 min-w-[200px] h-8 px-3 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
          />
          <Button type="submit" size="sm" isLoading={isCheckingDupes} disabled={!dupeQuery.trim()}>
            Scan Duplicates
          </Button>
        </div>

        {dupeMatches.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2 pt-1">
            {dupeMatches.map((m) => (
              <button
                key={m._id}
                type="button"
                onClick={() => handleBugClick(m)}
                className="p-2 rounded-lg bg-white dark:bg-slate-950 border border-amber-200 dark:border-amber-900/60 text-left hover:border-blue-400 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between text-[10px] font-mono mb-0.5">
                  <span className="font-bold text-blue-600 dark:text-blue-400">{m.key}</span>
                  <span className="text-amber-600 dark:text-amber-400 font-semibold">{m.similarity}% similar</span>
                </div>
                <div className="text-xs font-medium text-slate-800 dark:text-slate-200 line-clamp-1">
                  {m.title}
                </div>
              </button>
            ))}
          </div>
        )}
      </form>

      {/* Filter Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-56">
            <Input
              placeholder="Search bugs by key or title..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              leftIcon={<Search className="w-3.5 h-3.5" />}
              className="h-7 text-xs"
            />
          </div>

          <Select
            value={severityFilter}
            onChange={(e) => {
              setSeverityFilter(e.target.value);
              setPage(1);
            }}
            className="h-7 text-xs w-36"
          >
            <option value="all">All Severities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </Select>

          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="h-7 text-xs w-36"
          >
            <option value="all">All Statuses</option>
            <option value="todo">To Do</option>
            <option value="in_progress">In Progress</option>
            <option value="review">In Review</option>
            <option value="completed">Resolved</option>
          </Select>
        </div>

        <div className="text-xxs font-mono text-surface-400">
          Showing {bugs.length} bugs
        </div>
      </div>

      {/* Bugs Table */}
      <Table>
        <TableHeader>
          <tr>
            <TableHead className="w-24">Key</TableHead>
            <TableHead>Defect / Bug Summary</TableHead>
            <TableHead className="w-28">Project</TableHead>
            <TableHead className="w-28">Severity</TableHead>
            <TableHead className="w-24">XP Reward</TableHead>
            <TableHead className="w-28">Status</TableHead>
            <TableHead className="w-32">Assignee</TableHead>
            <TableHead className="w-28">Due Date</TableHead>
          </tr>
        </TableHeader>
        <TableBody>
          {isLoading ? (
            [...Array(5)].map((_, i) => <SkeletonRow key={i} />)
          ) : bugs.length === 0 ? (
            <tr>
              <TableCell colSpan={8} className="text-center py-8 text-surface-400">
                No open bugs found.
              </TableCell>
            </tr>
          ) : (
            bugs.map((bug) => {
              const isOverdue = bug.dueDate && isPast(new Date(bug.dueDate)) && bug.status !== 'completed';
              const tierInfo = {
                critical: { label: 'Critical', xp: 150, color: 'text-red-500 bg-red-50 dark:bg-red-950/60 border-red-300 dark:border-red-900' },
                high: { label: 'High', xp: 90, color: 'text-orange-500 bg-orange-50 dark:bg-orange-950/60 border-orange-300 dark:border-orange-900' },
                medium: { label: 'Medium', xp: 50, color: 'text-blue-500 bg-blue-50 dark:bg-blue-950/60 border-blue-300 dark:border-blue-900' },
                low: { label: 'Low', xp: 25, color: 'text-slate-500 bg-slate-50 dark:bg-slate-900 border-slate-300 dark:border-surface-700' },
              }[bug.priority] || { label: bug.priority, xp: 50, color: 'text-surface-500' };

              return (
                <TableRow key={bug._id} onClick={() => handleBugClick(bug)}>
                  {/* Key */}
                  <TableCell>
                    <div className="flex items-center gap-1.5 font-mono text-xxs font-semibold">
                      <Bug className="w-3.5 h-3.5 text-red-500 shrink-0" />
                      <span className="text-surface-700 dark:text-surface-300">{bug.key}</span>
                    </div>
                  </TableCell>

                  {/* Title */}
                  <TableCell>
                    <div className="font-semibold text-surface-900 dark:text-surface-100 line-clamp-1">
                      {bug.title}
                    </div>
                  </TableCell>

                  {/* Project */}
                  <TableCell>
                    <span className="font-mono text-xxs text-surface-600 dark:text-surface-300">
                      {bug.projectId?.name || bug.projectId?.key}
                    </span>
                  </TableCell>

                  {/* Severity Tier */}
                  <TableCell>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded border font-mono ${tierInfo.color}`}>
                      {tierInfo.label}
                    </span>
                  </TableCell>

                  {/* XP Reward */}
                  <TableCell>
                    <span className="text-[10px] font-mono font-bold text-amber-600 dark:text-amber-400 px-1.5 py-0.2 bg-amber-400/10 rounded border border-amber-300/40">
                      +{tierInfo.xp} XP
                    </span>
                  </TableCell>

                  {/* Status */}
                  <TableCell>
                    <span className="text-xxs uppercase font-semibold text-surface-600 dark:text-surface-300 px-2 py-0.5 rounded bg-surface-100 dark:bg-surface-800 border border-surface-200 dark:border-surface-700">
                      {bug.status.replace('_', ' ')}
                    </span>
                  </TableCell>

                  {/* Assignee */}
                  <TableCell>
                    {bug.assigneeId ? (
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Avatar src={bug.assigneeId?.avatar} name={bug.assigneeId?.name} size="xs" />
                        <span className="truncate text-xxs font-medium">{bug.assigneeId?.name}</span>
                      </div>
                    ) : (
                      <span className="text-surface-400 text-xxs italic">Unassigned</span>
                    )}
                  </TableCell>

                  {/* Due Date */}
                  <TableCell>
                    {bug.dueDate ? (
                      <span
                        className={cn(
                          'font-mono text-xxs',
                          isOverdue ? 'text-red-500 font-bold' : 'text-surface-500'
                        )}
                      >
                        {format(new Date(bug.dueDate), 'MMM dd')}
                      </span>
                    ) : (
                      <span className="text-surface-400 text-xxs">—</span>
                    )}
                  </TableCell>
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>

      <Pagination
        page={pagination.page || 1}
        totalPages={pagination.totalPages || 1}
        total={pagination.total || 0}
        limit={pagination.limit || 15}
        onPageChange={(newPage) => setPage(newPage)}
      />
    </div>
  );
};
