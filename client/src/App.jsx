import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastProvider } from './components/ui/Toast';
import { useAuthStore } from './store/authStore';
import { useThemeStore } from './store/themeStore';
import { useTimerStore } from './store/timerStore';
import api from './services/api';

// Layouts
import { AppLayout } from './layouts/AppLayout';
import { AuthLayout } from './layouts/AuthLayout';
import { LoginPage } from './pages/LoginPage';

// Lazy-loaded feature pages for route-level code splitting
const lazyPage = (importer, exportName) =>
  lazy(() => importer().then((mod) => ({ default: mod[exportName] })));

const DashboardPage = lazyPage(() => import('./pages/DashboardPage'), 'DashboardPage');
const ProjectsPage = lazyPage(() => import('./pages/ProjectsPage'), 'ProjectsPage');
const ProjectDetailPage = lazyPage(() => import('./pages/ProjectDetailPage'), 'ProjectDetailPage');
const TasksPage = lazyPage(() => import('./pages/TasksPage'), 'TasksPage');
const SprintsPage = lazyPage(() => import('./pages/SprintsPage'), 'SprintsPage');
const CalendarPage = lazyPage(() => import('./pages/CalendarPage'), 'CalendarPage');
const BugTrackerPage = lazyPage(() => import('./pages/BugTrackerPage'), 'BugTrackerPage');
const TimeTrackingPage = lazyPage(() => import('./pages/TimeTrackingPage'), 'TimeTrackingPage');
const ReportsPage = lazyPage(() => import('./pages/ReportsPage'), 'ReportsPage');
const WorkspaceSettingsPage = lazyPage(() => import('./pages/WorkspaceSettingsPage'), 'WorkspaceSettingsPage');
const TeamManagementPage = lazyPage(() => import('./pages/TeamManagementPage'), 'TeamManagementPage');
const NotificationsPage = lazyPage(() => import('./pages/NotificationsPage'), 'NotificationsPage');
const ProfilePage = lazyPage(() => import('./pages/ProfilePage'), 'ProfilePage');

const RouteFallback = () => (
  <div className="flex items-center justify-center min-h-[40vh] text-xs font-medium text-slate-500 dark:text-slate-400">
    Loading workspace view...
  </div>
);


const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
      staleTime: 1000 * 60, // 1 minute
    },
  },
});

// Protected Route Wrapper
const ProtectedRoute = ({ children }) => {
  const { isAuthenticated } = useAuthStore();
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return children;
};

export const App = () => {
  const { initTheme } = useThemeStore();
  const { isAuthenticated } = useAuthStore();
  const { setActiveTimer } = useTimerStore();

  useEffect(() => {
    initTheme();
  }, [initTheme]);

  // Sync active running timer from backend on start
  useEffect(() => {
    if (isAuthenticated) {
      api.get('/time-tracking/active')
        .then((res) => {
          if (res.data.data) {
            setActiveTimer(res.data.data);
          }
        })
        .catch(() => {});
    }
  }, [isAuthenticated, setActiveTimer]);

  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <BrowserRouter>
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              {/* Auth Routes */}
              <Route element={<AuthLayout />}>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<Navigate to="/login" replace />} />
              </Route>

              {/* Protected App Routes */}
              <Route
                element={
                  <ProtectedRoute>
                    <AppLayout />
                  </ProtectedRoute>
                }
              >
                <Route path="/" element={<DashboardPage />} />
                <Route path="/projects" element={<ProjectsPage />} />
                <Route path="/projects/:projectId" element={<ProjectDetailPage />} />
                <Route path="/tasks" element={<TasksPage />} />
                <Route path="/sprints" element={<SprintsPage />} />
                <Route path="/calendar" element={<CalendarPage />} />
                <Route path="/bugs" element={<BugTrackerPage />} />
                <Route path="/time" element={<TimeTrackingPage />} />
                <Route path="/reports" element={<ReportsPage />} />
                <Route path="/teams" element={<TeamManagementPage />} />
                <Route path="/notifications" element={<NotificationsPage />} />
                <Route path="/settings/workspace" element={<WorkspaceSettingsPage />} />
                <Route path="/settings/profile" element={<ProfilePage />} />
              </Route>

              {/* 404 Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </ToastProvider>
    </QueryClientProvider>
  );
};

export default App;
