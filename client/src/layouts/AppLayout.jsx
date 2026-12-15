import React, { useState, useEffect } from 'react';
import { Outlet, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { CommandPalette } from '../components/ui/CommandPalette';
import { QuickTaskModal } from '../components/common/QuickTaskModal';
import { AICopilotDrawer } from '../components/common/AICopilotDrawer';
import { TaskDetailModal } from '../features/tasks/TaskDetailModal';
import { useAuthStore } from '../store/authStore';
import { useToast } from '../components/ui/Toast';
import { connectSocket, disconnectSocket, getSocket } from '../services/socket';


export const AppLayout = () => {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isCmdOpen, setIsCmdOpen] = useState(false);
  const [isAiOpen, setIsAiOpen] = useState(false);
  const [aiInitialPrompt, setAiInitialPrompt] = useState('');
  const [isQuickTaskOpen, setIsQuickTaskOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();

  const { user, activeWorkspace } = useAuthStore();
  const queryClient = useQueryClient();
  const toast = useToast();
  const selectedTaskId = searchParams.get('task');

  // Socket connection lifecycle & real-time notification reception
  useEffect(() => {
    if (user?._id && activeWorkspace?._id) {
      const socket = connectSocket(user._id, activeWorkspace._id);

      const handleNewNotification = (notification) => {
        // Invalidate notification queries to immediately refresh count & list
        queryClient.invalidateQueries({ queryKey: ['notifications'] });
        queryClient.invalidateQueries({ queryKey: ['workspace-overview'] });

        // Show instant real-time toast alert
        if (notification?.title) {
          toast.info(`${notification.title}: ${notification.message || ''}`);
        }
      };

      const handleTaskUpdated = (data) => {
        queryClient.invalidateQueries({ queryKey: ['tasks'] });
        if (data?.taskId || data?._id) {
          queryClient.invalidateQueries({ queryKey: ['task', data.taskId || data._id] });
        }
      };

      const handleCommentCreated = (data) => {
        if (data?.taskId) {
          queryClient.invalidateQueries({ queryKey: ['task', data.taskId] });
        }
      };

      const handleAiDigestCreated = () => {
        queryClient.invalidateQueries({ queryKey: ['ai-digest'] });
      };

      socket.on('notification:new', handleNewNotification);
      socket.on('task:updated', handleTaskUpdated);
      socket.on('task:created', handleTaskUpdated);
      socket.on('task:moved', handleTaskUpdated);
      socket.on('comment:created', handleCommentCreated);
      socket.on('ai:digest_created', handleAiDigestCreated);

      return () => {
        socket.off('notification:new', handleNewNotification);
        socket.off('task:updated', handleTaskUpdated);
        socket.off('task:created', handleTaskUpdated);
        socket.off('task:moved', handleTaskUpdated);
        socket.off('comment:created', handleCommentCreated);
        socket.off('ai:digest_created', handleAiDigestCreated);
        disconnectSocket();
      };
    }
  }, [user?._id, activeWorkspace?._id, queryClient, toast]);


  // Global Ctrl+K and Ctrl+Shift+A shortcut listeners
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCmdOpen((prev) => !prev);
      } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setIsAiOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleCloseTaskModal = () => {
    searchParams.delete('task');
    setSearchParams(searchParams);
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-white dark:bg-surface-950 text-surface-900 dark:text-surface-100 font-sans">
      {/* Sidebar */}
      <Sidebar
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
        onOpenQuickTask={() => setIsQuickTaskOpen(true)}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        <Header
          onOpenCommandPalette={() => setIsCmdOpen(true)}
          onOpenAiCopilot={() => {
            setAiInitialPrompt('');
            setIsAiOpen(true);
          }}
          onOpenQuickTask={() => setIsQuickTaskOpen(true)}
        />

        {(user?.role === 'viewer' || user?.email?.startsWith('viewer@')) && (
          <div className="bg-amber-500/10 border-b border-amber-500/20 px-3 py-1.5 flex items-center justify-between text-xs text-amber-700 dark:text-amber-300 font-medium shrink-0 select-none">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
              <span><strong>Read-Only Viewer:</strong> You are exploring Task Manager in view-only demonstration mode.</span>
            </div>
            <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-amber-500/20 uppercase font-semibold">
              Read-Only Mode
            </span>
          </div>
        )}

        <main className="flex-1 overflow-y-auto bg-surface-50/40 dark:bg-surface-950/40 p-4 md:p-6">
          <Outlet />
        </main>
      </div>

      {/* Global Modals & Gamification Layer */}
      <CommandPalette
        isOpen={isCmdOpen}
        onClose={() => setIsCmdOpen(false)}
        onOpenQuickTask={() => setIsQuickTaskOpen(true)}
        onAskAi={(prompt) => {
          setAiInitialPrompt(prompt);
          setIsAiOpen(true);
        }}
      />

      <AICopilotDrawer
        isOpen={isAiOpen}
        onClose={() => setIsAiOpen(false)}
        initialPrompt={aiInitialPrompt}
      />

      <QuickTaskModal
        isOpen={isQuickTaskOpen}
        onClose={() => setIsQuickTaskOpen(false)}
      />

      {selectedTaskId && (
        <TaskDetailModal
          taskId={selectedTaskId}
          isOpen={!!selectedTaskId}
          onClose={handleCloseTaskModal}
        />
      )}
    </div>
  );
};
