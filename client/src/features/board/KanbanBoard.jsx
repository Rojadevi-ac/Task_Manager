import React, { useState, useEffect } from 'react';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  closestCorners,
} from '@dnd-kit/core';
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { getSocket, joinProjectRoom, leaveProjectRoom } from '../../services/socket';
import { Avatar } from '../../components/ui/Avatar';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../components/ui/Toast';
import {
  Plus,
  CheckCircle2,
  AlertCircle,
  Bug,
  Zap,
  Clock,
  Calendar,
  Layers,
  CheckSquare,
  ShieldCheck,
  Eye,
} from 'lucide-react';
import { format, isPast } from 'date-fns';
import { cn } from '../../utils/cn';

const COLUMNS = [
  { id: 'todo', label: 'TO DO', color: 'border-slate-400' },
  { id: 'in_progress', label: 'IN PROGRESS', color: 'border-blue-500' },
  { id: 'review', label: 'IN REVIEW', color: 'border-amber-500' },
  { id: 'completed', label: 'COMPLETED', color: 'border-emerald-500' },
];

const priorityBadges = {
  critical: 'danger',
  high: 'warning',
  medium: 'primary',
  low: 'default',
};

// Sortable Kanban Card Component
const KanbanCard = ({ task, onClick, isViewer }) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: task._id,
    data: { task },
    disabled: isViewer,
  });

  const style = {
    transform: CSS.Translate.toString(transform),
    transition,
  };

  const typeIcons = {
    bug: <Bug className="w-3.5 h-3.5 text-red-500 shrink-0" />,
    feature: <Layers className="w-3.5 h-3.5 text-purple-500 shrink-0" />,
    improvement: <Zap className="w-3.5 h-3.5 text-cyan-500 shrink-0" />,
    task: <CheckSquare className="w-3.5 h-3.5 text-brand-500 shrink-0" />,
  };

  const isOverdue = task.dueDate && isPast(new Date(task.dueDate)) && task.status !== 'completed';

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...(isViewer ? {} : attributes)}
      {...(isViewer ? {} : listeners)}
      onClick={() => onClick(task)}
      className={cn(
        'group relative p-3 bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-800 rounded-lg shadow-xs hover:border-surface-300 dark:hover:border-surface-700 hover:shadow-sm transition-all select-none',
        isViewer ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing',
        isDragging && 'opacity-40 border-dashed border-brand-500 shadow-xl scale-105'
      )}
    >
      {/* Header: Key, Type, Priority Badge, Assignee */}
      <div className="flex items-center justify-between gap-1 mb-2">
        <div className="flex items-center gap-1.5">
          {typeIcons[task.taskType] || typeIcons.task}
          <span className="font-mono text-xxs font-bold text-surface-600 dark:text-surface-300">
            {task.key}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <Badge variant={priorityBadges[task.priority] || 'default'} size="xs">
            {task.priority}
          </Badge>
          {task.assigneeId && (
            <Avatar src={task.assigneeId?.avatar} name={task.assigneeId?.name} size="xs" />
          )}
        </div>
      </div>

      {/* Title */}
      <h4 className="text-xs font-medium text-surface-900 dark:text-surface-100 line-clamp-2 leading-snug">
        {task.title}
      </h4>

      {/* Footer: Subtasks, Due Date, and Logged Hours */}
      <div className="flex items-center justify-between gap-2 pt-2 mt-2 border-t border-surface-100 dark:border-surface-800 text-[10px] text-surface-400">
        <div className="flex items-center gap-2">
          {task.subtaskCount?.total > 0 && (
            <span className="flex items-center gap-1 font-mono text-surface-600 dark:text-surface-400 font-semibold">
              <CheckCircle2 className="w-3 h-3 text-emerald-500" />
              {task.subtaskCount.completed}/{task.subtaskCount.total}
            </span>
          )}

          {task.dueDate && (
            <span
              className={cn(
                'flex items-center gap-1 font-mono',
                isOverdue ? 'text-red-500 font-bold' : 'text-surface-500'
              )}
            >
              <Calendar className="w-3 h-3" />
              {format(new Date(task.dueDate), 'MMM dd')}
            </span>
          )}
        </div>

        {task.loggedHours > 0 && (
          <span className="font-mono text-cyan-600 dark:text-cyan-400 font-semibold flex items-center gap-0.5">
            <Clock className="w-2.5 h-2.5" />
            {(task.loggedHours).toFixed(1)}h
          </span>
        )}
      </div>
    </div>
  );
};

// Column Component
const KanbanColumn = ({ column, tasks = [], onTaskClick, onQuickAdd, isViewer }) => {
  const [isAdding, setIsAdding] = useState(false);
  const [quickTitle, setQuickTitle] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (quickTitle.trim() && !isViewer) {
      onQuickAdd(column.id, quickTitle);
      setQuickTitle('');
      setIsAdding(false);
    }
  };

  return (
    <div className="flex flex-col flex-1 min-w-[260px] max-w-[320px] bg-surface-100/70 dark:bg-surface-950/70 border border-surface-200 dark:border-surface-800 rounded-lg max-h-full overflow-hidden">
      {/* Column Header */}
      <div className={cn('flex items-center justify-between px-3 py-2 border-b border-surface-200 dark:border-surface-800 shrink-0 border-t-2', column.color)}>
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-surface-800 dark:text-surface-200 tracking-wider">
            {column.label}
          </span>
          <span className="px-1.5 py-0.2 text-[10px] font-mono font-semibold bg-white dark:bg-surface-800 text-surface-600 dark:text-surface-300 rounded-full border border-surface-200 dark:border-surface-700">
            {tasks.length}
          </span>
        </div>

        {!isViewer && (
          <button
            onClick={() => setIsAdding(true)}
            className="p-1 text-surface-400 hover:text-surface-700 dark:hover:text-surface-200 hover:bg-surface-200/50 dark:hover:bg-surface-800 rounded transition-colors cursor-pointer"
            title={`Add task to ${column.label}`}
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Task List container */}
      <div className="flex-1 overflow-y-auto p-2 space-y-2">
        <SortableContext items={tasks.map((t) => t._id)} strategy={verticalListSortingStrategy}>
          {tasks.map((task) => (
            <KanbanCard key={task._id} task={task} onClick={onTaskClick} isViewer={isViewer} />
          ))}
        </SortableContext>

        {!isViewer && isAdding && (
          <form onSubmit={handleSubmit} className="p-2 bg-white dark:bg-surface-900 border border-brand-500 rounded-md shadow-sm space-y-2">
            <textarea
              rows={2}
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder="Task title..."
              className="w-full text-xs bg-transparent border-0 p-0 focus:ring-0 text-surface-900 dark:text-surface-100 placeholder:text-surface-400 resize-none focus:outline-none"
              autoFocus
            />
            <div className="flex items-center justify-end gap-1.5">
              <Button type="button" size="xs" variant="ghost" onClick={() => setIsAdding(false)}>
                Cancel
              </Button>
              <Button type="submit" size="xs" disabled={!quickTitle.trim()}>
                Add
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export const KanbanBoard = ({ projectId }) => {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeDragTask, setActiveDragTask] = useState(null);

  const isViewer = user?.role === 'viewer' || user?.email?.toLowerCase().startsWith('viewer@');

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    })
  );

  // Fetch all tasks for this project
  const { data: tasks = [], isLoading } = useQuery({
    queryKey: ['tasks', projectId, 'kanban'],
    queryFn: async () => {
      const res = await api.get(`/tasks?projectId=${projectId}&all=true&sortBy=order&sortOrder=asc`);
      return res.data.data;
    },
    enabled: !!projectId,
  });

  // Socket.IO real-time synchronization
  useEffect(() => {
    if (!projectId) return;

    joinProjectRoom(projectId);
    const socket = getSocket();

    const handleTaskMoved = (data) => {
      queryClient.setQueryData(['tasks', projectId, 'kanban'], (oldTasks = []) => {
        return oldTasks.map((t) => (t._id === data.taskId ? { ...t, ...data.task, status: data.status, order: data.order } : t));
      });
    };

    const handleTaskCreated = (newTask) => {
      if (newTask.projectId?._id === projectId || newTask.projectId === projectId) {
        queryClient.setQueryData(['tasks', projectId, 'kanban'], (oldTasks = []) => [...oldTasks, newTask]);
      }
    };

    const handleTaskUpdated = (updatedTask) => {
      queryClient.setQueryData(['tasks', projectId, 'kanban'], (oldTasks = []) => {
        return oldTasks.map((t) => (t._id === updatedTask._id ? { ...t, ...updatedTask } : t));
      });
    };

    const handleTaskDeleted = ({ taskId }) => {
      queryClient.setQueryData(['tasks', projectId, 'kanban'], (oldTasks = []) => {
        return oldTasks.filter((t) => t._id !== taskId);
      });
    };

    socket.on('task:moved', handleTaskMoved);
    socket.on('task:created', handleTaskCreated);
    socket.on('task:updated', handleTaskUpdated);
    socket.on('task:deleted', handleTaskDeleted);

    return () => {
      leaveProjectRoom(projectId);
      socket.off('task:moved', handleTaskMoved);
      socket.off('task:created', handleTaskCreated);
      socket.off('task:updated', handleTaskUpdated);
      socket.off('task:deleted', handleTaskDeleted);
    };
  }, [projectId, queryClient]);

  // Move Task Mutation with Optimistic UI & Revert on failure
  const moveTaskMutation = useMutation({
    mutationFn: async ({ taskId, status, order }) => {
      if (isViewer) {
        throw new Error('Read-only mode: Viewers cannot move tasks.');
      }
      const res = await api.put(`/tasks/${taskId}/move`, { status, order });
      return res.data.data;
    },
    onMutate: async ({ taskId, status, order }) => {
      await queryClient.cancelQueries({ queryKey: ['tasks', projectId, 'kanban'] });
      const previousTasks = queryClient.getQueryData(['tasks', projectId, 'kanban']);

      // Optimistic update
      queryClient.setQueryData(['tasks', projectId, 'kanban'], (old = []) => {
        return old.map((t) => (t._id === taskId ? { ...t, status, order } : t));
      });

      return { previousTasks };
    },
    onSuccess: (data, variables) => {
      if (variables.status === 'completed') {
        toast.success('Task marked as completed');
      }
    },
    onError: (err, variables, context) => {
      // Revert optimistic update
      if (context?.previousTasks) {
        queryClient.setQueryData(['tasks', projectId, 'kanban'], context.previousTasks);
      }
      toast.error(err.response?.data?.message || err.message || 'Failed to move task. Reverting state.');
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['workspace-overview'] });
    },
  });

  const quickAddTaskMutation = useMutation({
    mutationFn: async ({ status, title }) => {
      if (isViewer) {
        throw new Error('Read-only mode: Viewers cannot create tasks.');
      }
      const res = await api.post('/tasks', {
        title,
        projectId,
        status,
        taskType: 'task',
        priority: 'medium',
      });
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks', projectId, 'kanban'] });
      toast.success('Task created');
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || err.message || 'Failed to create task');
    },
  });

  const handleDragStart = (event) => {
    if (isViewer) return;
    const { active } = event;
    const task = tasks.find((t) => t._id === active.id);
    setActiveDragTask(task || null);
  };

  const handleDragEnd = (event) => {
    if (isViewer) return;
    const { active, over } = event;
    setActiveDragTask(null);

    if (!over) return;

    const activeId = active.id;
    const overId = over.id;

    const draggedTask = tasks.find((t) => t._id === activeId);
    if (!draggedTask) return;

    // Check if dropped over a column directly or another task
    let targetStatus = overId;
    const overTask = tasks.find((t) => t._id === overId);

    if (overTask) {
      targetStatus = overTask.status;
    }

    if (!COLUMNS.some((col) => col.id === targetStatus)) return;

    if (draggedTask.status !== targetStatus) {
      const targetColumnTasks = tasks.filter((t) => t.status === targetStatus && t._id !== activeId);
      const newOrder = targetColumnTasks.length;

      moveTaskMutation.mutate({
        taskId: activeId,
        status: targetStatus,
        order: newOrder,
      });
    }
  };

  const handleTaskClick = (task) => {
    searchParams.set('task', task._id);
    setSearchParams(searchParams);
  };

  if (isLoading) {
    return (
      <div className="flex gap-4 h-full overflow-x-auto pb-4">
        {COLUMNS.map((col) => (
          <div key={col.id} className="min-w-[280px] h-96 bg-surface-100 dark:bg-surface-900 rounded-lg animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {isViewer && (
        <div className="px-3 py-1.5 bg-blue-50/60 dark:bg-blue-950/40 border border-blue-200/70 dark:border-blue-900/60 rounded-xl text-xs text-blue-800 dark:text-blue-300 flex items-center gap-2">
          <Eye className="w-3.5 h-3.5 text-blue-500" />
          <span>Board is in read-only mode. Drag-and-drop and task creation are disabled for viewers.</span>
        </div>
      )}

      <DndContext
        sensors={isViewer ? [] : sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <div className="flex gap-4 h-[calc(100vh-230px)] overflow-x-auto pb-2 select-none">
          {COLUMNS.map((col) => {
            const colTasks = tasks.filter((t) => t.status === col.id);
            return (
              <KanbanColumn
                key={col.id}
                column={col}
                tasks={colTasks}
                onTaskClick={handleTaskClick}
                onQuickAdd={(status, title) => quickAddTaskMutation.mutate({ status, title })}
                isViewer={isViewer}
              />
            );
          })}
        </div>

        <DragOverlay>
          {activeDragTask ? (
            <div className="p-2.5 bg-white dark:bg-surface-900 border-2 border-brand-500 rounded-md shadow-xl max-w-[280px]">
              <div className="font-mono text-xxs font-semibold text-surface-500 mb-1">
                {activeDragTask.key}
              </div>
              <div className="text-xs font-medium text-surface-900 dark:text-surface-100 line-clamp-2">
                {activeDragTask.title}
              </div>
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
};
