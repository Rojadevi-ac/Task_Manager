import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../../components/ui/Table';
import { Pagination } from '../../components/ui/Pagination';
import { Avatar } from '../../components/ui/Avatar';
import { Badge } from '../../components/ui/Badge';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { SkeletonRow } from '../../components/ui/Skeleton';
import {
  Search,
  CheckCircle2,
  AlertCircle,
  Bug,
  Layers,
  Zap,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Filter,
} from 'lucide-react';
import { format, isPast } from 'date-fns';
import { cn } from '../../utils/cn';

export const TaskTableView = ({ projectId, defaultAssigneeId }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('desc');

  const { data, isLoading } = useQuery({
    queryKey: ['tasks', 'table', projectId, defaultAssigneeId, page, search, statusFilter, priorityFilter, typeFilter, sortBy, sortOrder],
    queryFn: async () => {
      let url = `/tasks?page=${page}&limit=15&sortBy=${sortBy}&sortOrder=${sortOrder}`;
      if (projectId) url += `&projectId=${projectId}`;
      if (defaultAssigneeId) url += `&assigneeId=${defaultAssigneeId}`;
      if (search) url += `&search=${encodeURIComponent(search)}`;
      if (statusFilter !== 'all') url += `&status=${statusFilter}`;
      if (priorityFilter !== 'all') url += `&priority=${priorityFilter}`;
      if (typeFilter !== 'all') url += `&taskType=${typeFilter}`;

      const res = await api.get(url);
      return res.data;
    },
  });

  const tasks = data?.data || [];
  const pagination = data?.pagination || {};

  const typeIcons = {
    bug: <Bug className="w-3.5 h-3.5 text-red-500 shrink-0" />,
    feature: <Layers className="w-3.5 h-3.5 text-purple-500 shrink-0" />,
    improvement: <Zap className="w-3.5 h-3.5 text-cyan-500 shrink-0" />,
    task: <CheckSquare className="w-3.5 h-3.5 text-brand-500 shrink-0" />,
  };

  const priorityBadges = {
    critical: 'danger',
    high: 'warning',
    medium: 'primary',
    low: 'default',
  };

  const handleTaskClick = (task) => {
    searchParams.set('task', task._id);
    setSearchParams(searchParams);
  };

  const handleSort = (field) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('desc');
    }
  };

  const renderSortIcon = (field) => {
    if (sortBy === field) {
      return sortOrder === 'asc' ? (
        <ChevronUp className="w-3.5 h-3.5 text-brand-500 shrink-0" />
      ) : (
        <ChevronDown className="w-3.5 h-3.5 text-brand-500 shrink-0" />
      );
    }
    return <ChevronDown className="w-3.5 h-3.5 text-surface-400 opacity-60 shrink-0" />;
  };

  return (
    <div className="space-y-3">
      {/* Search and Filters Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
          <div className="w-56 sm:w-72">
            <Input
              placeholder="Search tasks..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              leftIcon={<Search className="w-3.5 h-3.5" />}
              className="h-8 text-xs"
            />
          </div>

          <Select
            containerClassName="w-32"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="h-8 text-xs"
          >
            <option value="all">All Statuses</option>
            <option value="todo">To Do</option>
            <option value="in_progress">In Progress</option>
            <option value="review">Review</option>
            <option value="completed">Completed</option>
          </Select>

          <Select
            containerClassName="w-32"
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value);
              setPage(1);
            }}
            className="h-8 text-xs"
          >
            <option value="all">All Priorities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </Select>

          <Select
            containerClassName="w-32"
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            className="h-8 text-xs"
          >
            <option value="all">All Types</option>
            <option value="task">Task</option>
            <option value="bug">Bug</option>
            <option value="feature">Feature</option>
            <option value="improvement">Improvement</option>
          </Select>
        </div>

        <div className="text-xxs font-mono text-surface-400 shrink-0">
          {pagination.total || 0} Total Records
        </div>
      </div>

      {/* Task Table */}
      <Table>
        <TableHeader>
          <tr>
            <TableHead className="w-24 cursor-pointer select-none" onClick={() => handleSort('key')}>
              <div className="flex items-center gap-1">
                Key {renderSortIcon('key')}
              </div>
            </TableHead>
            <TableHead className="cursor-pointer select-none" onClick={() => handleSort('title')}>
              <div className="flex items-center gap-1">
                Title {renderSortIcon('title')}
              </div>
            </TableHead>
            <TableHead className="w-28">Status</TableHead>
            <TableHead className="w-24">Priority</TableHead>
            <TableHead className="w-32">Assignee</TableHead>
            <TableHead className="w-28 cursor-pointer select-none" onClick={() => handleSort('dueDate')}>
              <div className="flex items-center gap-1">
                Due Date {renderSortIcon('dueDate')}
              </div>
            </TableHead>
            <TableHead className="w-20 text-right">Logged</TableHead>
          </tr>
        </TableHeader>
        <TableBody>
          {isLoading ? (
            [...Array(6)].map((_, i) => <SkeletonRow key={i} />)
          ) : tasks.length === 0 ? (
            <tr>
              <TableCell colSpan={7} className="text-center py-8 text-surface-400">
                No matching tasks found.
              </TableCell>
            </tr>
          ) : (
            tasks.map((task) => {
              const isOverdue =
                task.dueDate && isPast(new Date(task.dueDate)) && task.status !== 'completed';

              return (
                <TableRow key={task._id} onClick={() => handleTaskClick(task)}>
                  {/* Key */}
                  <TableCell>
                    <div className="flex items-center gap-1.5 font-mono text-xxs font-semibold">
                      {typeIcons[task.taskType] || typeIcons.task}
                      <span className="text-surface-600 dark:text-surface-300">{task.key}</span>
                    </div>
                  </TableCell>

                  {/* Title */}
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-surface-900 dark:text-surface-100 line-clamp-1">
                        {task.title}
                      </span>
                      {task.subtaskCount?.total > 0 && (
                        <span className="text-[10px] font-mono px-1 py-0.2 bg-surface-100 dark:bg-surface-800 rounded text-surface-500 shrink-0">
                          {task.subtaskCount.completed}/{task.subtaskCount.total}
                        </span>
                      )}
                    </div>
                  </TableCell>

                  {/* Status */}
                  <TableCell>
                    <span className="text-xxs uppercase font-semibold text-surface-600 dark:text-surface-300 px-2 py-0.5 rounded bg-surface-100 dark:bg-surface-800 border border-surface-200 dark:border-surface-700">
                      {task.status.replace('_', ' ')}
                    </span>
                  </TableCell>

                  {/* Priority */}
                  <TableCell>
                    <Badge variant={priorityBadges[task.priority] || 'default'} size="xs">
                      {task.priority}
                    </Badge>
                  </TableCell>

                  {/* Assignee */}
                  <TableCell>
                    {task.assigneeId ? (
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Avatar src={task.assigneeId?.avatar} name={task.assigneeId?.name} size="xs" />
                        <span className="truncate text-xxs">{task.assigneeId?.name}</span>
                      </div>
                    ) : (
                      <span className="text-surface-400 text-xxs italic">Unassigned</span>
                    )}
                  </TableCell>

                  {/* Due Date */}
                  <TableCell>
                    {task.dueDate ? (
                      <span
                        className={cn(
                          'font-mono text-xxs',
                          isOverdue ? 'text-red-500 font-bold' : 'text-surface-500'
                        )}
                      >
                        {format(new Date(task.dueDate), 'MMM dd, yyyy')}
                      </span>
                    ) : (
                      <span className="text-surface-400 text-xxs">—</span>
                    )}
                  </TableCell>

                  {/* Logged Hours */}
                  <TableCell className="text-right font-mono text-xxs text-surface-500">
                    {(task.loggedHours || 0).toFixed(1)}h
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
