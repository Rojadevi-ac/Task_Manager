import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import api from '../../services/api';
import { useThemeStore } from '../../store/themeStore';
import { useAuthStore } from '../../store/authStore';
import { Search, CheckSquare, Folder, Users, Moon, Sun, Plus, ArrowRight, X } from 'lucide-react';
import { cn } from '../../utils/cn';

export const CommandPalette = ({ isOpen, onClose, onOpenQuickTask, onAskAi }) => {
  const [query, setQuery] = useState('');
  const [searchMode, setSearchMode] = useState('hybrid'); // 'hybrid' | 'keyword'
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef(null);
  const navigate = useNavigate();
  const { theme, toggleTheme } = useThemeStore();
  const { user } = useAuthStore();
  const isViewer = user?.role === 'viewer';

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
      setQuery('');
      setSelectedIndex(0);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const { data: searchResults, isLoading } = useQuery({
    queryKey: ['global-search', query, searchMode],
    queryFn: async () => {
      if (!query.trim()) return { tasks: [], projects: [], members: [], aiMeta: null };
      if (searchMode === 'hybrid') {
        const [aiRes, baseRes] = await Promise.all([
          api.get(`/ai/search?q=${encodeURIComponent(query)}&limit=8`),
          api.get(`/search?q=${encodeURIComponent(query)}`),
        ]);
        const hybridItems = aiRes.data.data?.results || [];
        return {
          tasks: hybridItems.map((item) => ({
            ...item.task,
            _matchType: item.matchType,
            _rrfScore: item.rrfScore,
          })),
          projects: baseRes.data.data?.projects || [],
          members: baseRes.data.data?.members || [],
          aiMeta: {
            provider: aiRes.data.data?.provider,
            latencyMs: aiRes.data.data?.latencyMs,
          },
        };
      }
      const res = await api.get(`/search?q=${encodeURIComponent(query)}`);
      return { ...res.data.data, aiMeta: null };
    },
    enabled: isOpen && query.trim().length > 0,
  });

  const staticActions = [
    ...(!isViewer
      ? [
          {
            id: 'create-task',
            title: 'Create new task...',
            icon: <Plus className="w-4 h-4 text-brand-500" />,
            action: () => {
              onClose();
              onOpenQuickTask?.();
            },
          },
        ]
      : []),
    {
      id: 'goto-dashboard',
      title: 'Go to Operational Dashboard',
      icon: <ArrowRight className="w-4 h-4 text-surface-400" />,
      action: () => {
        navigate('/');
        onClose();
      },
    },
    {
      id: 'goto-projects',
      title: 'Go to Projects Hub',
      icon: <Folder className="w-4 h-4 text-surface-400" />,
      action: () => {
        navigate('/projects');
        onClose();
      },
    },
    {
      id: 'goto-mytasks',
      title: 'Go to My Tasks',
      icon: <CheckSquare className="w-4 h-4 text-surface-400" />,
      action: () => {
        navigate('/tasks');
        onClose();
      },
    },
    {
      id: 'toggle-theme',
      title: `Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`,
      icon: theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-brand-400" />,
      action: () => {
        toggleTheme();
        onClose();
      },
    },
  ];

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 p-4">
      {/* Backdrop */}
      <div className="fixed inset-0 bg-surface-950/60 backdrop-blur-xs" onClick={onClose} />

      {/* Palette container */}
      <div className="relative w-full max-w-xl bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-800 rounded-lg shadow-2xl overflow-hidden flex flex-col z-10 animate-in zoom-in-95 duration-100">
        {/* Search Input Bar */}
        <div className="flex items-center px-3 border-b border-surface-200 dark:border-surface-800">
          <Search className="w-4 h-4 text-surface-400 shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a command or search tasks, projects, and people..."
            className="w-full h-11 px-3 text-xs bg-transparent text-surface-900 dark:text-surface-100 placeholder:text-surface-400 focus:outline-none"
          />
          {query && (
            <button onClick={() => setQuery('')} className="p-1 text-surface-400 hover:text-surface-600">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
            <button
              type="button"
              onClick={() => setSearchMode((m) => (m === 'hybrid' ? 'keyword' : 'hybrid'))}
              className={cn(
                'text-[10px] font-semibold px-2 py-0.5 rounded-full border ml-1.5 flex items-center cursor-pointer shrink-0 transition-colors',
                searchMode === 'hybrid'
                  ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-300 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                  : 'border-surface-200 dark:border-surface-700 text-surface-500 dark:text-surface-400'
              )}
              title="Toggle Hybrid RAG (BM25 + Vector RRF) vs Regex Keyword Search"
            >
              <span>{searchMode === 'hybrid' ? 'Hybrid AI' : 'Regex'}</span>
            </button>
          <button
            type="button"
            onClick={onClose}
            className="text-[10px] font-semibold px-2 py-0.5 rounded border border-surface-200 dark:border-surface-700 text-surface-500 dark:text-surface-400 ml-1 cursor-pointer"
          >
            Esc
          </button>
        </div>

        {/* Results Stream */}
        <div className="max-h-80 overflow-y-auto p-2 space-y-3">
          {/* Quick Actions if query is empty */}
          {!query && (
            <div>
              <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-surface-400">
                Quick Navigation & Actions
              </div>
              <div className="space-y-0.5">
                {staticActions.map((act) => (
                  <button
                    key={act.id}
                    onClick={act.action}
                    className="w-full flex items-center justify-between px-2.5 py-2 text-xs text-surface-700 dark:text-surface-200 hover:bg-surface-100 dark:hover:bg-surface-800 rounded transition-colors text-left"
                  >
                    <div className="flex items-center gap-2.5">
                      {act.icon}
                      <span>{act.title}</span>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-surface-400 opacity-60" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Dynamic Search Results */}
          {query && searchResults && (
            <>
              {onAskAi && (
                <button
                  onClick={() => {
                    onClose();
                    onAskAi(query);
                  }}
                  className="w-full flex items-center justify-between px-2.5 py-2 text-xs bg-blue-50/70 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200/70 dark:border-blue-900 rounded-lg hover:bg-blue-100/80 dark:hover:bg-blue-950/70 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2 font-medium truncate">
                    <span className="truncate">Ask AI Copilot: "{query}"</span>
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </button>
              )}

              {/* Tasks */}
              {searchResults.tasks?.length > 0 && (
                <div>
                  <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-surface-400 flex items-center justify-between">
                    <span>Tasks ({searchResults.tasks.length})</span>
                    {searchResults.aiMeta && (
                      <span className="font-mono text-[10px] normal-case text-blue-500">
                        RRF Hybrid • {searchResults.aiMeta.latencyMs}ms
                      </span>
                    )}
                  </div>
                  <div className="space-y-0.5">
                    {searchResults.tasks.map((task) => (
                      <button
                        key={task._id}
                        onClick={() => {
                          navigate(`/projects/${task.projectId?._id || task.projectId}?task=${task._id}`);
                          onClose();
                        }}
                        className="w-full flex items-center justify-between px-2.5 py-2 text-xs text-surface-800 dark:text-surface-200 hover:bg-surface-100 dark:hover:bg-surface-800 rounded transition-colors text-left"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono text-xxs px-1.5 py-0.5 bg-surface-100 dark:bg-surface-800 rounded text-surface-500 shrink-0">
                            {task.key}
                          </span>
                          <span className="truncate">{task.title}</span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0 ml-2">
                          {task._matchType && (
                            <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-300">
                              {task._matchType}
                            </span>
                          )}
                          <span className="text-[10px] text-surface-400 capitalize">
                            {task.status.replace('_', ' ')}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Projects */}
              {searchResults.projects?.length > 0 && (
                <div>
                  <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-surface-400">
                    Projects ({searchResults.projects.length})
                  </div>
                  <div className="space-y-0.5">
                    {searchResults.projects.map((proj) => (
                      <button
                        key={proj._id}
                        onClick={() => {
                          navigate(`/projects/${proj._id}`);
                          onClose();
                        }}
                        className="w-full flex items-center justify-between px-2.5 py-2 text-xs text-surface-800 dark:text-surface-200 hover:bg-surface-100 dark:hover:bg-surface-800 rounded transition-colors text-left"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Folder className="w-3.5 h-3.5 text-brand-500 shrink-0" />
                          <span className="font-medium truncate">{proj.name}</span>
                        </div>
                        <span className="text-[10px] font-mono text-surface-400">{proj.key}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Members */}
              {searchResults.members?.length > 0 && (
                <div>
                  <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-surface-400">
                    Team Members ({searchResults.members.length})
                  </div>
                  <div className="space-y-0.5">
                    {searchResults.members.map((member) => (
                      <div
                        key={member._id}
                        className="flex items-center justify-between px-2.5 py-1.5 text-xs text-surface-800 dark:text-surface-200"
                      >
                        <div className="flex items-center gap-2">
                          <Users className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                          <span>{member.name}</span>
                          <span className="text-xxs text-surface-400">({member.email})</span>
                        </div>
                        <span className="text-[10px] text-surface-400">{member.title}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {searchResults.tasks?.length === 0 &&
                searchResults.projects?.length === 0 &&
                searchResults.members?.length === 0 && (
                  <div className="py-6 text-center text-xs text-surface-400">
                    No matching results for "{query}"
                  </div>
                )}
            </>
          )}
        </div>

        {/* Footer info */}
        <div className="px-3 py-2 bg-surface-50 dark:bg-surface-950 border-t border-surface-200 dark:border-surface-800 flex items-center justify-between text-[11px] text-surface-400">
          <div>Press <span className="font-semibold text-brand-600 dark:text-brand-400">Start</span> or <kbd className="font-mono bg-surface-200 dark:bg-surface-800 px-1 py-0.5 rounded">Ctrl+K</kbd> anytime to open • <span className="font-semibold text-surface-600 dark:text-surface-300">End</span> to close</div>
          <div>Task Manager</div>
        </div>
      </div>
    </div>
  );
};
