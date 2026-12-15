import React, { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { useToast } from '../ui/Toast';
import {
  X,
  Send,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  Wrench,
  Loader2,
} from 'lucide-react';

const STARTER_PROMPTS = [
  'What tasks are overdue and why?',
  'Who has capacity for a new task?',
  'Create a high priority bug for OAuth timeout in WEB',
];

export const AICopilotDrawer = ({ isOpen, onClose, initialPrompt = '' }) => {
  const { accessToken, activeWorkspace } = useAuthStore();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const toast = useToast();

  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamStage, setStreamStage] = useState('');
  const [approvingId, setApprovingId] = useState(null);
  const endRef = useRef(null);

  const { data: aiStatus } = useQuery({
    queryKey: ['ai-status', activeWorkspace?._id],
    queryFn: async () => {
      const res = await api.get('/ai/status');
      return res.data.data;
    },
    enabled: isOpen && !!activeWorkspace?._id,
  });

  useEffect(() => {
    if (isOpen && initialPrompt) {
      setInput(initialPrompt);
    }
  }, [isOpen, initialPrompt]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamStage]);

  const handleSend = async (promptText) => {
    const text = String(promptText ?? input).trim();
    if (!text || isStreaming) return;

    setInput('');
    const userMsgId = `u-${Date.now()}`;
    const assistantMsgId = `a-${Date.now() + 1}`;

    setMessages((prev) => [
      ...prev,
      { id: userMsgId, role: 'user', text },
      { id: assistantMsgId, role: 'assistant', text: '', citations: [], toolTrace: [], pendingAction: null },
    ]);
    setIsStreaming(true);
    setStreamStage('Connecting to AI Copilot...');

    try {
      const apiBase = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');
      const res = await fetch(`${apiBase}/ai/agent/stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
          'X-Workspace-ID': activeWorkspace?._id || '',
        },
        body: JSON.stringify({ message: text }),
      });

      if (!res.ok || !res.body) {
        throw new Error(`Request failed (${res.status})`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const frames = buffer.split('\n\n');
        buffer = frames.pop() || '';

        for (const frame of frames) {
          const eventMatch = frame.match(/^event:\s*(.+)$/m);
          const dataMatch = frame.match(/^data:\s*(.+)$/m);
          if (!eventMatch || !dataMatch) continue;

          const eventName = eventMatch[1].trim();
          const payload = JSON.parse(dataMatch[1]);

          if (eventName === 'step') {
            setStreamStage(payload.label || '');
          } else if (eventName === 'token') {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId ? { ...m, text: m.text + (payload.chunk || '') } : m
              )
            );
          } else if (eventName === 'done') {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? {
                      ...m,
                      text: payload.reply || m.text,
                      citations: payload.citations || [],
                      toolTrace: payload.toolTrace || [],
                      pendingAction: payload.pendingAction || null,
                      provider: payload.provider,
                      latencyMs: payload.latencyMs,
                    }
                  : m
              )
            );
          } else if (eventName === 'error') {
            throw new Error(payload.message || 'Streaming error');
          }
        }
      }
      queryClient.invalidateQueries({ queryKey: ['ai-status'] });
    } catch (err) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMsgId
            ? { ...m, text: `Error: ${err.message || 'Failed to query AI Copilot.'}`, isError: true }
            : m
        )
      );
    } finally {
      setIsStreaming(false);
      setStreamStage('');
    }
  };

  const handleApproveAction = async (msgId, action) => {
    setApprovingId(action.id);
    try {
      const res = await api.post('/ai/agent/approve', {
        toolName: action.toolName,
        args: action.args,
      });
      const resultMsg = res.data.data?.message || 'Action executed successfully.';
      toast.success(resultMsg);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgId
            ? {
                ...m,
                pendingAction: { ...m.pendingAction, resolution: 'approved', resultMsg },
              }
            : m
        )
      );
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['workspace-overview'] });
      queryClient.invalidateQueries({ queryKey: ['activities'] });
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      queryClient.invalidateQueries({ queryKey: ['ai-status'] });
    } catch (err) {
      const errMsg = err.response?.data?.message || 'Failed to execute approved action.';
      toast.error(errMsg);
    } finally {
      setApprovingId(null);
    }
  };

  const handleRejectAction = (msgId) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId && m.pendingAction
          ? { ...m, pendingAction: { ...m.pendingAction, resolution: 'rejected' } }
          : m
      )
    );
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs" onClick={onClose} />

      <aside className="relative z-10 w-full max-w-md h-full bg-white dark:bg-[#0f172a] border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">TeamFlow AI Copilot</h2>
            <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
              Hybrid RAG + Zod Tool Agent (HITL)
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close AI Copilot"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Telemetry Status Strip */}
        {aiStatus && (
          <div className="px-4 py-2 bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-[10px] font-mono text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1.5 truncate">
              <span>{aiStatus.provider}</span>
              <span>•</span>
              <span>{aiStatus.indexedTasks} indexed</span>
            </span>
            <span>
              {aiStatus.telemetry?.totalCalls || 0} calls • {aiStatus.telemetry?.avgLatencyMs || 0}ms avg
            </span>
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.length === 0 && (
            <div className="space-y-3 py-4">
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Ask questions grounded in your workspace tasks, check team capacity, or propose task updates with Human-in-the-Loop approval.
              </p>
              <div className="space-y-2">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Try asking
                </div>
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    onClick={() => handleSend(prompt)}
                    className="w-full text-left px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 hover:border-blue-400 dark:hover:border-blue-600 text-xs text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg) => (
            <div key={msg.id} className={msg.role === 'user' ? 'flex justify-end' : 'space-y-2'}>
              {msg.role === 'user' ? (
                <div className="max-w-[85%] px-3.5 py-2 rounded-2xl rounded-tr-sm bg-blue-600 text-white text-xs">
                  {msg.text}
                </div>
              ) : (
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-200 space-y-2.5">
                  {msg.toolTrace?.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {msg.toolTrace.map((t, i) => (
                        <span
                          key={i}
                          className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-900"
                        >
                          <Wrench className="w-2.5 h-2.5" />
                          {t.tool} ({t.status})
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="whitespace-pre-wrap leading-relaxed">{msg.text || '...'}</div>

                  {/* Verified Task Citations */}
                  {msg.citations?.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="text-[10px] text-slate-400 font-mono">Citations:</span>
                      {msg.citations.map((key) => (
                        <button
                          key={key}
                          onClick={() => {
                            navigate(`/tasks?search=${encodeURIComponent(key)}`);
                            onClose();
                          }}
                          className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 hover:underline cursor-pointer"
                        >
                          [{key}]
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Human-in-the-Loop Mutation Approval Card */}
                  {msg.pendingAction && (
                    <div className="p-3 rounded-xl border border-amber-300/70 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 space-y-2">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-800 dark:text-amber-300">
                        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                        <span>Approval Required ({msg.pendingAction.toolName})</span>
                      </div>
                      <p className="text-[11px] text-slate-700 dark:text-slate-300">
                        {msg.pendingAction.summary}
                      </p>

                      {!msg.pendingAction.resolution ? (
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            onClick={() => handleApproveAction(msg.id, msg.pendingAction)}
                            disabled={approvingId === msg.pendingAction.id}
                            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span>{approvingId === msg.pendingAction.id ? 'Executing...' : 'Approve & Execute'}</span>
                          </button>
                          <button
                            onClick={() => handleRejectAction(msg.id)}
                            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold cursor-pointer"
                          >
                            <XCircle className="w-3 h-3" />
                            <span>Reject</span>
                          </button>
                        </div>
                      ) : msg.pendingAction.resolution === 'approved' ? (
                        <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                          Executed: {msg.pendingAction.resultMsg}
                        </div>
                      ) : (
                        <div className="text-[11px] font-semibold text-slate-500">
                          Proposal rejected.
                        </div>
                      )}
                    </div>
                  )}

                  {msg.latencyMs !== undefined && (
                    <div className="text-[10px] font-mono text-slate-400">
                      {msg.provider} • {msg.latencyMs}ms
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}

          {isStreaming && streamStage && (
            <div className="flex items-center gap-2 text-[11px] font-mono text-blue-600 dark:text-blue-400">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>{streamStage}</span>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask AI Copilot or command a task action..."
            className="flex-1 h-9 px-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
          />
          <button
            type="submit"
            disabled={isStreaming || !input.trim()}
            aria-label="Send to AI Copilot"
            className="h-9 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center disabled:opacity-50 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </aside>
    </div>
  );
};
