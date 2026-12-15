import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { useTimerStore } from '../../store/timerStore';
import { Modal } from '../../components/ui/Modal';
import { Badge } from '../../components/ui/Badge';
import { Avatar } from '../../components/ui/Avatar';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { useToast } from '../../components/ui/Toast';
import {
  CheckCircle2,
  Circle,
  Clock,
  Play,
  Square,
  Plus,
  Trash2,
  Paperclip,
  MessageSquare,
  Send,
  Calendar,
  User,
  Tag,
  History,
  AlertCircle,
  FileText,
  UploadCloud,
  Eye,
  ShieldCheck,
} from 'lucide-react';
import { format, formatDistanceToNow } from 'date-fns';
import { cn } from '../../utils/cn';

export const TaskDetailModal = ({ taskId, isOpen, onClose }) => {
  const { user } = useAuthStore();
  const { activeTimer, setActiveTimer, stopTimerState } = useTimerStore();
  const queryClient = useQueryClient();
  const toast = useToast();

  const isViewer = user?.role === 'viewer' || user?.email?.toLowerCase().startsWith('viewer@');

  const [commentText, setCommentText] = useState('');
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [titleValue, setTitleValue] = useState('');
  const [isEditingDesc, setIsEditingDesc] = useState(false);
  const [descValue, setDescValue] = useState('');
  const [activeTab, setActiveTab] = useState('comments'); // 'comments' | 'activity'

  const { data: task, isLoading } = useQuery({
    queryKey: ['task', taskId],
    queryFn: async () => {
      const res = await api.get(`/tasks/${taskId}`);
      return res.data.data;
    },
    enabled: !!taskId && isOpen,
  });

  const { data: members = [] } = useQuery({
    queryKey: ['workspace-members'],
    queryFn: async () => {
      const res = await api.get('/workspaces/members');
      return res.data.data;
    },
    enabled: isOpen,
  });

  const { data: sprints = [] } = useQuery({
    queryKey: ['sprints', task?.projectId?._id],
    queryFn: async () => {
      const res = await api.get(`/sprints?projectId=${task?.projectId?._id}`);
      return res.data.data;
    },
    enabled: !!task?.projectId?._id,
  });

  useEffect(() => {
    if (task) {
      setTitleValue(task.title);
      setDescValue(task.description || '');
    }
  }, [task]);

  // Update Task Mutation
  const updateTaskMutation = useMutation({
    mutationFn: async (updates) => {
      if (isViewer) {
        throw new Error('Read-only mode: Viewers cannot edit tasks.');
      }
      const res = await api.put(`/tasks/${taskId}`, updates);
      return res.data.data;
    },
    onSuccess: (updated, variables) => {
      queryClient.setQueryData(['task', taskId], (old) => ({ ...old, ...updated }));
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['workspace-overview'] });

      if (variables.status === 'completed') {
        addXp(60, 'Task Completed! 🏆', 'quest');
        toast.success('Task completed! +60 XP earned.');
      } else {
        toast.success('Task updated');
      }
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || err.message || 'Failed to update task');
    },
  });

  // Subtask Mutations
  const addSubtaskMutation = useMutation({
    mutationFn: async (title) => {
      if (isViewer) throw new Error('Read-only mode: Viewers cannot create subtasks.');
      const res = await api.post(`/tasks/${taskId}/subtasks`, { title });
      return res.data.data;
    },
    onSuccess: () => {
      setNewSubtaskTitle('');
      queryClient.invalidateQueries({ queryKey: ['task', taskId] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || err.message || 'Failed to add subtask');
    },
  });

  const toggleSubtaskMutation = useMutation({
    mutationFn: async (subtaskId) => {
      if (isViewer) throw new Error('Read-only mode: Viewers cannot toggle subtasks.');
      await api.put(`/subtasks/${subtaskId}/toggle`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task', taskId] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      addXp(15, 'Subtask Completed! 🏆', 'xp');
      toast.success('Subtask completed! +15 XP');
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || err.message || 'Failed to toggle subtask');
    },
  });

  const deleteSubtaskMutation = useMutation({
    mutationFn: async (subtaskId) => {
      if (isViewer) throw new Error('Read-only mode: Viewers cannot delete subtasks.');
      await api.delete(`/subtasks/${subtaskId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task', taskId] });
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || err.message || 'Failed to delete subtask');
    },
  });

  // Comment Mutation with @mentions parsing
  const addCommentMutation = useMutation({
    mutationFn: async (content) => {
      if (isViewer) throw new Error('Read-only mode: Viewers cannot add comments.');
      
      // Auto-detect @mentions of workspace members
      const mentionedUserIds = [];
      members.forEach((m) => {
        const memberUser = m.userId;
        if (memberUser && memberUser.name) {
          const regex = new RegExp(`@${memberUser.name}`, 'i');
          if (regex.test(content) && !mentionedUserIds.includes(memberUser._id)) {
            mentionedUserIds.push(memberUser._id);
          }
        }
      });

      const res = await api.post(`/tasks/${taskId}/comments`, {
        content,
        mentions: mentionedUserIds,
      });
      return res.data.data;
    },
    onSuccess: () => {
      setCommentText('');
      queryClient.invalidateQueries({ queryKey: ['task', taskId] });
      addXp(10, 'Comment Added! 💬', 'xp');
      toast.success('Comment posted and team notified (+10 XP)');
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || err.message || 'Failed to post comment');
    },
  });


  // Attachment Upload Mutation
  const uploadAttachmentMutation = useMutation({
    mutationFn: async (file) => {
      if (isViewer) throw new Error('Read-only mode: Viewers cannot upload attachments.');
      const formData = new FormData();
      formData.append('file', file);
      const res = await api.post(`/tasks/${taskId}/attachments`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task', taskId] });
      toast.success('Attachment uploaded successfully');
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || err.message || 'Failed to upload attachment');
    },
  });

  // Timer Management
  const isTimerRunningOnThisTask = activeTimer && activeTimer.taskId === taskId;

  const handleToggleTimer = async () => {
    if (isViewer) {
      toast.info('Read-only mode: Time tracking is disabled for viewers.');
      return;
    }

    try {
      if (isTimerRunningOnThisTask) {
        await api.post('/time-tracking/stop');
        stopTimerState();
        queryClient.invalidateQueries({ queryKey: ['task', taskId] });
        queryClient.invalidateQueries({ queryKey: ['time-entries'] });
        toast.success('Timer stopped. Log saved.');
      } else {
        const res = await api.post('/time-tracking/start', { taskId });
        setActiveTimer(res.data.data);
        toast.success('Timer started for this task');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to toggle timer');
    }
  };

  const handleFileUpload = (e) => {
    if (isViewer) {
      toast.info('Read-only mode: Attachment uploads are disabled.');
      return;
    }
    const file = e.target.files?.[0];
    if (file) {
      uploadAttachmentMutation.mutate(file);
    }
  };

  if (!isOpen) return null;

  const subtasks = task?.subtasks || [];
  const completedSubtasks = subtasks.filter((s) => s.isCompleted).length;
  const subtaskProgress = subtasks.length > 0 ? Math.round((completedSubtasks / subtasks.length) * 100) : 0;

  const priorityBadges = {
    low: 'default',
    medium: 'primary',
    high: 'warning',
    critical: 'danger',
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="xl" showClose={true}>
      {isLoading || !task ? (
        <div className="py-12 text-center text-xs text-surface-400">Loading task details...</div>
      ) : (
        <div className="space-y-4">
          {/* Viewer Mode Banner */}
          {isViewer && (
            <div className="p-2.5 bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 rounded-xl flex items-center justify-between text-xs text-blue-800 dark:text-blue-300">
              <div className="flex items-center gap-2">
                <Eye className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                <span>Viewing in Read-Only mode. All fields, status changes, comments, and uploads are locked.</span>
              </div>
              <span className="font-mono text-[9px] uppercase font-bold px-2 py-0.5 rounded-full bg-blue-200/60 dark:bg-blue-900/60 text-blue-800 dark:text-blue-200">
                Viewer
              </span>
            </div>
          )}

          {/* Top Header Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-surface-200 dark:border-surface-800">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold px-2 py-0.5 bg-surface-100 dark:bg-surface-800 text-surface-700 dark:text-surface-300 rounded border border-surface-200 dark:border-surface-700">
                {task.key}
              </span>
              <span className="text-xs text-surface-400">in project</span>
              <span className="text-xs font-semibold text-surface-800 dark:text-surface-200">
                {task.projectId?.name}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {/* Type Select */}
              <select
                value={task.taskType}
                disabled={isViewer}
                onChange={(e) => updateTaskMutation.mutate({ taskType: e.target.value })}
                className={cn(
                  'text-xs bg-surface-100 dark:bg-surface-800 border border-surface-200 dark:border-surface-700 rounded px-2 py-1 font-medium capitalize',
                  isViewer && 'opacity-80 cursor-not-allowed'
                )}
              >
                <option value="task">Task</option>
                <option value="bug">Bug</option>
                <option value="feature">Feature</option>
                <option value="improvement">Improvement</option>
              </select>

              {/* Status Select */}
              <select
                value={task.status}
                disabled={isViewer}
                onChange={(e) => updateTaskMutation.mutate({ status: e.target.value })}
                className={cn(
                  'text-xs bg-surface-100 dark:bg-surface-800 border border-surface-200 dark:border-surface-700 rounded px-2 py-1 font-medium capitalize',
                  isViewer && 'opacity-80 cursor-not-allowed'
                )}
              >
                <option value="todo">To Do</option>
                <option value="in_progress">In Progress</option>
                <option value="review">Review</option>
                <option value="completed">Completed</option>
              </select>

              {/* Priority Select */}
              <select
                value={task.priority}
                disabled={isViewer}
                onChange={(e) => updateTaskMutation.mutate({ priority: e.target.value })}
                className={cn(
                  'text-xs bg-surface-100 dark:bg-surface-800 border border-surface-200 dark:border-surface-700 rounded px-2 py-1 font-medium capitalize',
                  isViewer && 'opacity-80 cursor-not-allowed'
                )}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </div>
          </div>

          {/* Editable Title */}
          <div>
            {!isViewer && isEditingTitle ? (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={titleValue}
                  onChange={(e) => setTitleValue(e.target.value)}
                  className="w-full text-base font-semibold px-2 py-1 bg-surface-50 dark:bg-surface-800 border border-brand-500 rounded focus:outline-none"
                  autoFocus
                />
                <Button
                  size="xs"
                  onClick={() => {
                    updateTaskMutation.mutate({ title: titleValue });
                    setIsEditingTitle(false);
                  }}
                >
                  Save
                </Button>
                <Button size="xs" variant="outline" onClick={() => setIsEditingTitle(false)}>
                  Cancel
                </Button>
              </div>
            ) : (
              <h2
                onClick={() => {
                  if (!isViewer) setIsEditingTitle(true);
                }}
                className={cn(
                  'text-base font-bold text-surface-900 dark:text-surface-100 p-1 -ml-1 rounded transition-colors',
                  !isViewer && 'hover:bg-surface-50 dark:hover:bg-surface-800/50 cursor-pointer'
                )}
                title={isViewer ? undefined : 'Click to edit title'}
              >
                {task.title}
              </h2>
            )}
          </div>

          {/* Two Column Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-2">
            {/* Left Main Content (2 Columns) */}
            <div className="lg:col-span-2 space-y-5">
              {/* Description Section */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <h4 className="text-xs font-semibold text-surface-700 dark:text-surface-300">
                    Description
                  </h4>
                  {!isViewer && !isEditingDesc && (
                    <button
                      onClick={() => setIsEditingDesc(true)}
                      className="text-xxs text-brand-600 dark:text-brand-400 hover:underline cursor-pointer"
                    >
                      Edit
                    </button>
                  )}
                </div>

                {!isViewer && isEditingDesc ? (
                  <div className="space-y-2">
                    <textarea
                      rows={4}
                      value={descValue}
                      onChange={(e) => setDescValue(e.target.value)}
                      className="w-full p-2.5 text-xs bg-surface-50 dark:bg-surface-800 border border-surface-300 dark:border-surface-700 rounded-md focus:outline-none focus:border-brand-500"
                      placeholder="Add detailed task requirements..."
                    />
                    <div className="flex items-center gap-2">
                      <Button
                        size="xs"
                        onClick={() => {
                          updateTaskMutation.mutate({ description: descValue });
                          setIsEditingDesc(false);
                        }}
                      >
                        Save
                      </Button>
                      <Button size="xs" variant="outline" onClick={() => setIsEditingDesc(false)}>
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div
                    onClick={() => {
                      if (!isViewer) setIsEditingDesc(true);
                    }}
                    className={cn(
                      'p-3 bg-surface-50/70 dark:bg-surface-950/50 border border-surface-200 dark:border-surface-800 rounded-md text-xs text-surface-700 dark:text-surface-300 whitespace-pre-wrap min-h-[60px] transition-colors',
                      !isViewer && 'cursor-pointer hover:border-surface-300 dark:hover:border-surface-700'
                    )}
                  >
                    {task.description || (
                      <span className="text-surface-400 italic">No description provided.</span>
                    )}
                  </div>
                )}
              </div>

              {/* Subtasks Checklist */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <h4 className="text-xs font-semibold text-surface-700 dark:text-surface-300">
                      Subtasks Checklist
                    </h4>
                    <span className="text-xxs font-mono text-surface-500 dark:text-surface-400">
                      {completedSubtasks}/{subtasks.length} ({subtaskProgress}%)
                    </span>
                  </div>
                </div>

                {/* Progress Bar */}
                {subtasks.length > 0 && (
                  <div className="w-full h-1.5 bg-surface-200 dark:bg-surface-800 rounded-full mb-3 overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 transition-all duration-300 rounded-full"
                      style={{ width: `${subtaskProgress}%` }}
                    />
                  </div>
                )}

                {/* Subtask list */}
                <div className="space-y-1.5 mb-2">
                  {subtasks.map((st) => (
                    <div
                      key={st._id}
                      className="flex items-center justify-between p-2 rounded bg-surface-50 dark:bg-surface-950/40 border border-surface-200 dark:border-surface-800 text-xs group"
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <button
                          onClick={() => toggleSubtaskMutation.mutate(st._id)}
                          disabled={isViewer}
                          className={cn(
                            'shrink-0 text-surface-400 transition-colors',
                            isViewer ? 'cursor-not-allowed opacity-75' : 'hover:text-emerald-500 cursor-pointer'
                          )}
                        >
                          {st.isCompleted ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-500 fill-emerald-500/20" />
                          ) : (
                            <Circle className="w-4 h-4" />
                          )}
                        </button>
                        <span
                          className={cn(
                            'truncate',
                            st.isCompleted && 'line-through text-surface-400'
                          )}
                        >
                          {st.title}
                        </span>
                      </div>
                      {!isViewer && (
                        <button
                          onClick={() => deleteSubtaskMutation.mutate(st._id)}
                          className="opacity-0 group-hover:opacity-100 p-1 text-surface-400 hover:text-red-500 transition-all cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {/* Add Subtask input */}
                {!isViewer && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (newSubtaskTitle.trim()) {
                        addSubtaskMutation.mutate(newSubtaskTitle);
                      }
                    }}
                    className="flex items-center gap-2"
                  >
                    <Input
                      placeholder="Add a new subtask..."
                      value={newSubtaskTitle}
                      onChange={(e) => setNewSubtaskTitle(e.target.value)}
                      className="h-7 text-xs"
                    />
                    <Button
                      type="submit"
                      size="xs"
                      variant="outline"
                      disabled={!newSubtaskTitle.trim()}
                      leftIcon={<Plus className="w-3 h-3" />}
                    >
                      Add
                    </Button>
                  </form>
                )}
              </div>

              {/* Attachments Section */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-semibold text-surface-700 dark:text-surface-300 flex items-center gap-1.5">
                    <Paperclip className="w-3.5 h-3.5" /> Attachments ({task.attachments?.length || 0})
                  </h4>

                  {!isViewer && (
                    <label className="cursor-pointer">
                      <span className="text-xxs text-brand-600 dark:text-brand-400 hover:underline flex items-center gap-1">
                        <UploadCloud className="w-3 h-3" /> Upload File
                      </span>
                      <input type="file" onChange={handleFileUpload} className="hidden" />
                    </label>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {task.attachments?.map((att) => (
                    <div
                      key={att._id}
                      className="p-2 border border-surface-200 dark:border-surface-800 rounded bg-surface-50 dark:bg-surface-950/40 flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText className="w-4 h-4 text-brand-500 shrink-0" />
                        <div className="min-w-0">
                          <a
                            href={att.fileUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="font-medium text-surface-800 dark:text-surface-200 hover:underline truncate block"
                          >
                            {att.fileName}
                          </a>
                          <span className="text-[10px] text-surface-400">
                            {(att.fileSize / 1024).toFixed(0)} KB
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Comments & Discussion */}
              <div className="pt-2 border-t border-surface-200 dark:border-surface-800">
                <div className="flex items-center gap-4 mb-3 border-b border-surface-200 dark:border-surface-800 pb-2">
                  <span className="text-xs font-semibold text-brand-600 dark:text-brand-400">
                    Comments ({task.comments?.length || 0})
                  </span>
                </div>

                <div className="space-y-3">
                  {/* Comments stream */}
                  <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
                    {task.comments?.length === 0 ? (
                      <div className="py-4 text-center text-xxs text-surface-400">
                        No comments yet.
                      </div>
                    ) : (
                      task.comments?.map((c) => (
                        <div key={c._id} className="flex items-start gap-2.5 text-xs">
                          <Avatar src={c.authorId?.avatar} name={c.authorId?.name} size="sm" />
                          <div className="flex-1 bg-surface-50 dark:bg-surface-950/60 border border-surface-200 dark:border-surface-800 p-2.5 rounded-md">
                            <div className="flex items-center justify-between mb-1">
                              <span className="font-semibold text-surface-900 dark:text-surface-100 text-xxs">
                                {c.authorId?.name}
                              </span>
                              <span className="text-[10px] text-surface-400">
                                {formatDistanceToNow(new Date(c.createdAt), { addSuffix: true })}
                              </span>
                            </div>
                            <p className="text-surface-700 dark:text-surface-300 text-xs">
                              {c.content}
                            </p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {/* New Comment Input */}
                  {!isViewer ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (commentText.trim()) {
                          addCommentMutation.mutate(commentText);
                        }
                      }}
                      className="flex gap-2"
                    >
                      <Input
                        placeholder="Write a comment..."
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        className="h-8"
                      />
                      <Button
                        type="submit"
                        size="sm"
                        disabled={!commentText.trim()}
                        isLoading={addCommentMutation.isPending}
                        rightIcon={<Send className="w-3.5 h-3.5" />}
                      >
                        Send
                      </Button>
                    </form>
                  ) : (
                    <div className="p-2 text-center text-xxs text-surface-400 bg-surface-50 dark:bg-surface-950/30 rounded-md border border-surface-200/60 dark:border-surface-800/60">
                      Commenting is disabled in read-only viewer mode.
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Right Sidebar Metadata (1 Column) */}
            <div className="space-y-4 border-l border-surface-200 dark:border-surface-800 lg:pl-6">
              {/* Assignee */}
              <div>
                <label className="block text-xxs uppercase tracking-wider font-semibold text-surface-400 mb-1">
                  Assignee
                </label>
                <select
                  value={task.assigneeId?._id || ''}
                  disabled={isViewer}
                  onChange={(e) => updateTaskMutation.mutate({ assigneeId: e.target.value || null })}
                  className={cn(
                    'w-full text-xs bg-white dark:bg-surface-900 border border-surface-300 dark:border-surface-700 rounded-md p-1.5',
                    isViewer && 'opacity-80 cursor-not-allowed'
                  )}
                >
                  <option value="">Unassigned</option>
                  {members.map((m) => {
                    const uId = m.userId?._id || m.userId || m._id;
                    const uName = m.userId?.name || m.name || 'User';
                    return (
                      <option key={uId} value={uId}>
                        {uName}
                      </option>
                    );
                  })}
                </select>
              </div>

              {/* Sprint */}
              <div>
                <label className="block text-xxs uppercase tracking-wider font-semibold text-surface-400 mb-1">
                  Sprint
                </label>
                <select
                  value={task.sprintId?._id || ''}
                  disabled={isViewer}
                  onChange={(e) => updateTaskMutation.mutate({ sprintId: e.target.value || null })}
                  className={cn(
                    'w-full text-xs bg-white dark:bg-surface-900 border border-surface-300 dark:border-surface-700 rounded-md p-1.5',
                    isViewer && 'opacity-80 cursor-not-allowed'
                  )}
                >
                  <option value="">Backlog (No sprint)</option>
                  {sprints.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.name} ({s.status})
                    </option>
                  ))}
                </select>
              </div>

              {/* Due Date */}
              <div>
                <label className="block text-xxs uppercase tracking-wider font-semibold text-surface-400 mb-1">
                  Due Date
                </label>
                <input
                  type="date"
                  disabled={isViewer}
                  value={task.dueDate ? new Date(task.dueDate).toISOString().split('T')[0] : ''}
                  onChange={(e) => updateTaskMutation.mutate({ dueDate: e.target.value || null })}
                  className={cn(
                    'w-full text-xs bg-white dark:bg-surface-900 border border-surface-300 dark:border-surface-700 rounded-md p-1.5',
                    isViewer && 'opacity-80 cursor-not-allowed'
                  )}
                />
              </div>

              {/* Time Tracking */}
              <div className="p-3 bg-surface-50 dark:bg-surface-950/60 border border-surface-200 dark:border-surface-800 rounded-md space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xxs font-semibold uppercase tracking-wider text-surface-400">
                    Time Tracking
                  </span>
                  {!isViewer && (
                    <Button
                      size="xs"
                      variant={isTimerRunningOnThisTask ? 'danger' : 'primary'}
                      onClick={handleToggleTimer}
                      leftIcon={
                        isTimerRunningOnThisTask ? (
                          <Square className="w-3 h-3 fill-current" />
                        ) : (
                          <Play className="w-3 h-3 fill-current" />
                        )
                      }
                    >
                      {isTimerRunningOnThisTask ? 'Stop' : 'Start'}
                    </Button>
                  )}
                </div>

                <div className="flex items-center justify-between text-xs pt-1">
                  <span className="text-surface-500">Logged:</span>
                  <span className="font-mono font-semibold text-surface-900 dark:text-surface-100">
                    {(task.loggedHours || 0).toFixed(1)}h
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-surface-500">Estimated:</span>
                  <span className="font-mono text-surface-700 dark:text-surface-300">
                    {task.estimatedHours || 0}h
                  </span>
                </div>
              </div>

              {/* Reporter & Metadata */}
              <div className="text-xxs text-surface-400 space-y-1 pt-2 border-t border-surface-200 dark:border-surface-800">
                <div>Reporter: <span className="text-surface-600 dark:text-surface-300">{task.reporterId?.name}</span></div>
                <div>Created: {format(new Date(task.createdAt), 'MMM dd, yyyy HH:mm')}</div>
                <div>Updated: {format(new Date(task.updatedAt), 'MMM dd, yyyy HH:mm')}</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
};
