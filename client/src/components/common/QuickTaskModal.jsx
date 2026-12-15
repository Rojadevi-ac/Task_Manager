import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../services/api';
import { Modal } from '../ui/Modal';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { Button } from '../ui/Button';
import { useToast } from '../ui/Toast';
import { AlertTriangle } from 'lucide-react';

export const QuickTaskModal = ({ isOpen, onClose, defaultProjectId }) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [projectId, setProjectId] = useState(defaultProjectId || '');
  const [taskType, setTaskType] = useState('task');
  const [priority, setPriority] = useState('medium');
  const [status, setStatus] = useState('todo');
  const [assigneeId, setAssigneeId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [estimatedHours, setEstimatedHours] = useState('');
  const [showAiNotes, setShowAiNotes] = useState(false);
  const [rawNotes, setRawNotes] = useState('');
  const [aiRationale, setAiRationale] = useState('');
  const [aiSubtasks, setAiSubtasks] = useState([]);
  const [isParsingNotes, setIsParsingNotes] = useState(false);
  const [duplicateMatches, setDuplicateMatches] = useState([]);
  const [isCheckingDupes, setIsCheckingDupes] = useState(false);

  const queryClient = useQueryClient();
  const toast = useToast();

  const { data: projects = [] } = useQuery({
    queryKey: ['projects'],
    queryFn: async () => {
      const res = await api.get('/projects');
      return res.data.data;
    },
    enabled: isOpen,
  });

  const { data: members = [] } = useQuery({
    queryKey: ['workspace-members'],
    queryFn: async () => {
      const res = await api.get('/workspaces/members');
      return res.data.data;
    },
    enabled: isOpen,
  });

  // Set default project if not set
  React.useEffect(() => {
    if (defaultProjectId) {
      setProjectId(defaultProjectId);
    } else if (projects.length > 0 && !projectId) {
      setProjectId(projects[0]._id);
    }
  }, [projects, defaultProjectId]);

  const createTaskMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await api.post('/tasks', payload);
      const created = res.data.data;
      if (aiSubtasks.length > 0 && created?._id) {
        await Promise.all(
          aiSubtasks.map((stTitle) =>
            api.post(`/subtasks`, { taskId: created._id, title: stTitle }).catch(() => null)
          )
        );
      }
      return created;
    },
    onSuccess: (task) => {
      toast.success(`Created task [${task.key}]`);
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['workspace-overview'] });
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      queryClient.invalidateQueries({ queryKey: ['project', task.projectId] });
      // Reset form
      setTitle('');
      setDescription('');
      setEstimatedHours('');
      setDueDate('');
      setRawNotes('');
      setAiRationale('');
      setAiSubtasks([]);
      setDuplicateMatches([]);
      setShowAiNotes(false);
      onClose();
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to create task');
    },
  });

  const handleAiParseNotes = async () => {
    if (!rawNotes.trim()) return;
    setIsParsingNotes(true);
    try {
      const res = await api.post('/ai/parse-tasks', { notes: rawNotes });
      const data = res.data.data;
      if (data.title) setTitle(data.title);
      if (data.description) setDescription(data.description);
      if (data.taskType) setTaskType(data.taskType);
      if (data.priority) setPriority(data.priority);
      if (data.estimatedHours) setEstimatedHours(String(data.estimatedHours));
      if (data.suggestedAssigneeId) setAssigneeId(data.suggestedAssigneeId);
      setAiSubtasks(Array.isArray(data.subtasks) ? data.subtasks : []);
      setAiRationale(data.rationale || '');
      toast.success('AI structured task fields populated!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'AI parsing failed');
    } finally {
      setIsParsingNotes(false);
    }
  };

  const handleCheckDuplicates = async () => {
    if (!title.trim()) return;
    setIsCheckingDupes(true);
    try {
      const res = await api.post('/ai/check-duplicates', { title, description });
      setDuplicateMatches(res.data.data?.matches || []);
    } catch {
      setDuplicateMatches([]);
    } finally {
      setIsCheckingDupes(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim() || !projectId) return;

    createTaskMutation.mutate({
      title,
      description,
      projectId,
      taskType,
      priority,
      status,
      assigneeId: assigneeId || null,
      dueDate: dueDate || null,
      estimatedHours: Number(estimatedHours) || 0,
    });
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Create Task" size="md">
      <form onSubmit={handleSubmit} className="space-y-3.5">
        {/* AI Structured Note Parser Toggle */}
        <div className="p-2.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900/60 space-y-2">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setShowAiNotes((s) => !s)}
              className="flex items-center gap-1.5 text-xs font-semibold text-blue-700 dark:text-blue-300 cursor-pointer"
            >
              <span>{showAiNotes ? 'Hide AI Note Parser' : 'AI Fill from Meeting / Bug Notes'}</span>
            </button>
            <button
              type="button"
              onClick={handleCheckDuplicates}
              disabled={!title.trim() || isCheckingDupes}
              className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline disabled:opacity-40 cursor-pointer"
            >
              {isCheckingDupes ? 'Checking...' : 'Check Duplicates'}
            </button>
          </div>

          {showAiNotes && (
            <div className="space-y-2 pt-1">
              <textarea
                rows={3}
                value={rawNotes}
                onChange={(e) => setRawNotes(e.target.value)}
                placeholder="Paste raw meeting notes, Slack thread, or bug report..."
                className="w-full p-2 text-xs bg-white dark:bg-surface-900 text-surface-900 dark:text-surface-100 border border-blue-200 dark:border-blue-800 rounded-lg focus:outline-none"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                  {aiRationale || 'Extracts title, priority, hours, subtasks & best assignee'}
                </span>
                <Button
                  type="button"
                  size="sm"
                  isLoading={isParsingNotes}
                  disabled={!rawNotes.trim()}
                  onClick={handleAiParseNotes}
                >
                  Generate Fields
                </Button>
              </div>
              {aiSubtasks.length > 0 && (
                <div className="text-[11px] text-slate-600 dark:text-slate-300 bg-white/80 dark:bg-slate-900/60 p-2 rounded-lg border border-blue-100 dark:border-blue-900/50">
                  <div className="font-semibold mb-1">Queued Subtasks ({aiSubtasks.length}):</div>
                  <ul className="list-disc pl-4 space-y-0.5">
                    {aiSubtasks.map((st, idx) => (
                      <li key={idx}>{st}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {duplicateMatches.length > 0 && (
            <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-[11px] space-y-1">
              <div className="flex items-center gap-1 font-semibold text-amber-800 dark:text-amber-300">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Potential Semantic Duplicates Found</span>
              </div>
              {duplicateMatches.map((m) => (
                <div key={m._id} className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                  <span className="truncate">
                    <strong className="font-mono">[{m.key}]</strong> {m.title}
                  </span>
                  <span className="font-mono text-[10px] text-amber-700 dark:text-amber-300 shrink-0 ml-2">
                    {m.similarity}% match
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <Input
          label="Title"
          required
          placeholder="What needs to be done?"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          autoFocus
        />

        <div>
          <label className="block text-xs font-medium text-surface-700 dark:text-surface-300 mb-1">
            Description
          </label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Add relevant specifications, steps, or acceptance criteria..."
            className="w-full p-2.5 text-xs bg-white dark:bg-surface-900 text-surface-900 dark:text-surface-100 placeholder:text-surface-400 border border-surface-300 dark:border-surface-700 rounded-md focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Select
            label="Project"
            required
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
          >
            {projects.map((p) => (
              <option key={p._id} value={p._id}>
                [{p.key}] {p.name}
              </option>
            ))}
          </Select>

          <Select
            label="Assignee"
            value={assigneeId}
            onChange={(e) => setAssigneeId(e.target.value)}
          >
            <option value="">Unassigned</option>
            {members.map((m) => {
              const uId = m.userId?._id || m.userId || m._id;
              const uName = m.userId?.name || m.name || 'User';
              const uRole = (m.role || 'member').replace('_', ' ');
              return (
                <option key={uId} value={uId}>
                  {uName} ({uRole})
                </option>
              );
            })}
          </Select>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <Select
            label="Type"
            value={taskType}
            onChange={(e) => setTaskType(e.target.value)}
          >
            <option value="task">Task</option>
            <option value="bug">Bug</option>
            <option value="feature">Feature</option>
            <option value="improvement">Improvement</option>
          </Select>

          <Select
            label="Priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
          >
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="critical">Critical</option>
          </Select>

          <Select
            label="Status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="todo">To Do</option>
            <option value="in_progress">In Progress</option>
            <option value="review">Review</option>
            <option value="completed">Completed</option>
          </Select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Due Date"
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />

          <Input
            label="Estimated Hours"
            type="number"
            min="0"
            step="0.5"
            placeholder="e.g. 8"
            value={estimatedHours}
            onChange={(e) => setEstimatedHours(e.target.value)}
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-surface-200 dark:border-surface-800">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            size="sm"
            isLoading={createTaskMutation.isPending}
            disabled={!title.trim() || !projectId}
          >
            Create Task
          </Button>
        </div>
      </form>
    </Modal>
  );
};
