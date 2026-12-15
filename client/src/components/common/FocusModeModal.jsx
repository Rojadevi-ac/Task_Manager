import React, { useState, useEffect } from 'react';
import { Play, Pause, Square, CheckSquare, Square as UncheckedSquare, Plus, Flame, Clock, X, CheckCircle2 } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { useTimerStore } from '../../store/timerStore';
import { useToast } from '../ui/Toast';

export const FocusModeModal = ({ isOpen, onClose, initialTask = null }) => {
  const { user } = useAuthStore();
  const isViewer = user?.role === 'viewer' || user?.email?.toLowerCase().startsWith('viewer@');
  const [secondsLeft, setSecondsLeft] = useState(2 * 3600 + 34 * 60 + 21);
  const [isRunning, setIsRunning] = useState(true);
  const [selectedTask, setSelectedTask] = useState(initialTask || {
    title: 'Payment Gateway Integration',
    project: 'Task Manager Core',
    estimated: '3h',
  });
  const [subtasks, setSubtasks] = useState([
    { id: 1, text: 'Configure Stripe webhook signature verification', done: true },
    { id: 2, text: 'Implement idempotent event handling for invoice.paid', done: true },
    { id: 3, text: 'Add unit tests for failed payment retry flow', done: false },
    { id: 4, text: 'Document webhook endpoints in OpenAPI schema', done: false },
  ]);
  const [newSubtaskText, setNewSubtaskText] = useState('');
  const toast = useToast();

  useEffect(() => {
    if (initialTask) {
      setSelectedTask(initialTask);
    }
  }, [initialTask]);

  useEffect(() => {
    let interval = null;
    if (isRunning && secondsLeft > 0) {
      interval = setInterval(() => {
        setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isRunning, secondsLeft]);

  if (!isOpen) return null;

  const hours = Math.floor(secondsLeft / 3600);
  const minutes = Math.floor((secondsLeft % 3600) / 60);
  const seconds = secondsLeft % 60;

  const formattedTime = [
    String(hours).padStart(2, '0'),
    String(minutes).padStart(2, '0'),
    String(seconds).padStart(2, '0')
  ].join(':');

  const toggleSubtask = (id) => {
    if (isViewer) {
      toast.info('Read-only mode: Viewers cannot toggle focus subtasks.');
      return;
    }
    setSubtasks((prev) =>
      prev.map((st) => {
        if (st.id === id) {
          return { ...st, done: !st.done };
        }
        return st;
      })
    );
  };

  const handleAddSubtask = (e) => {
    e.preventDefault();
    if (!newSubtaskText.trim() || isViewer) return;
    setSubtasks((prev) => [
      ...prev,
      { id: Date.now(), text: newSubtaskText.trim(), done: false },
    ]);
    setNewSubtaskText('');
  };

  const completedCount = subtasks.filter((s) => s.done).length;
  const progressPercent = Math.round((completedCount / (subtasks.length || 1)) * 100);

  const radius = 72;
  const circumference = 2 * Math.PI * radius;
  const totalSessionSeconds = 3 * 3600;
  const strokeDashoffset = circumference - ((secondsLeft / totalSessionSeconds) * circumference);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg bg-white dark:bg-[#162032] border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl p-6 overflow-hidden">
        {/* Ambient Glow */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-72 h-36 bg-blue-500/10 dark:bg-blue-400/10 rounded-full blur-3xl pointer-events-none" />

        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 dark:hover:text-white rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="text-center mb-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900 rounded-full text-xs font-semibold mb-1.5 font-mono">
            <Flame className="w-3.5 h-3.5 text-blue-500 fill-blue-500 animate-pulse" />
            <span>FOCUS MODE</span>
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            {selectedTask?.title || 'Payment Gateway Integration'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {selectedTask?.project || selectedTask?.projectId?.name || 'Task Manager'} • Stay focused & productive
          </p>
        </div>

        {/* Circular Countdown Timer */}
        <div className="flex flex-col items-center justify-center my-5">
          <div className="relative w-44 h-44 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 160 160">
              <circle
                cx="80"
                cy="80"
                r={radius}
                className="text-slate-100 dark:text-slate-800"
                strokeWidth="7"
                stroke="currentColor"
                fill="none"
              />
              <circle
                cx="80"
                cy="80"
                r={radius}
                className="text-blue-600 dark:text-blue-500 transition-all duration-1000 ease-linear"
                strokeWidth="7"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                stroke="currentColor"
                fill="none"
              />
            </svg>

            {/* Timer Center Display */}
            <div className="absolute flex flex-col items-center justify-center text-center">
              <span className="text-2xl sm:text-3xl font-black font-mono tracking-tight text-slate-900 dark:text-white">
                {formattedTime}
              </span>
              <span className="text-[10px] font-mono text-slate-400 mt-0.5 uppercase tracking-wider">
                {isRunning ? 'Session Active' : 'Paused'}
              </span>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-3 mt-3">
            <button
              onClick={() => setIsRunning(!isRunning)}
              className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-full shadow-md transition-all cursor-pointer"
            >
              {isRunning ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
              <span>{isRunning ? 'Pause' : 'Resume'}</span>
            </button>

            <button
              onClick={() => {
                setSecondsLeft(2 * 3600 + 34 * 60 + 21);
                setIsRunning(false);
              }}
              className="flex items-center gap-1.5 px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-full transition-all cursor-pointer"
            >
              <Square className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {/* Subtasks Checklist */}
        <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
              Subtasks Checklist ({completedCount}/{subtasks.length})
            </span>
            <span className="text-xs font-mono font-bold text-blue-600 dark:text-blue-400">
              {progressPercent}%
            </span>
          </div>

          <div className="space-y-1.5 max-h-32 overflow-y-auto pr-1">
            {subtasks.map((st) => (
              <div
                key={st.id}
                onClick={() => toggleSubtask(st.id)}
                className={`flex items-center gap-2.5 p-2 rounded-xl border text-xs cursor-pointer transition-all ${
                  st.done
                    ? 'bg-slate-50 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800/80 text-slate-400 line-through'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-blue-400'
                }`}
              >
                {st.done ? (
                  <CheckSquare className="w-4 h-4 text-emerald-500 shrink-0" />
                ) : (
                  <UncheckedSquare className="w-4 h-4 text-slate-400 shrink-0" />
                )}
                <span className="truncate">{st.text}</span>
              </div>
            ))}
          </div>

          {/* Add Subtask input */}
          {!isViewer ? (
            <form onSubmit={handleAddSubtask} className="flex gap-2 mt-2.5">
              <input
                type="text"
                placeholder="Add step to checklist..."
                value={newSubtaskText}
                onChange={(e) => setNewSubtaskText(e.target.value)}
                className="flex-1 h-8 px-3 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-blue-500 text-slate-800 dark:text-white"
              />
              <button
                type="submit"
                className="h-8 px-3 bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-medium flex items-center gap-1 cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </form>
          ) : (
            <div className="mt-2 text-center text-xxs text-slate-400">
              Read-only mode: Checklist modification is disabled.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
