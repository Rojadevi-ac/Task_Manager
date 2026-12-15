import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { useThemeStore } from '../store/themeStore';
import { useTimerStore } from '../store/timerStore';
import { WorkspaceSwitcher } from '../components/common/WorkspaceSwitcher';
import { NotificationDropdown } from '../components/common/NotificationDropdown';
import { Dropdown, DropdownItem, DropdownDivider } from '../components/ui/Dropdown';
import { Avatar } from '../components/ui/Avatar';
import { Tooltip } from '../components/ui/Tooltip';
import api from '../services/api';
import { useToast } from '../components/ui/Toast';
import {
  Search,
  Moon,
  Sun,
  Clock,
  Square,
  User,
  LogOut,
  Sliders,
  Shield,
  Trophy,
} from 'lucide-react';

export const Header = ({ onOpenCommandPalette, onOpenAiCopilot }) => {
  const { user, logout } = useAuthStore();
  const { theme, toggleTheme } = useThemeStore();
  const { activeTimer, elapsedSeconds, stopTimerState } = useTimerStore();
  const navigate = useNavigate();
  const toast = useToast();

  const isViewer = user?.role === 'viewer' || user?.email?.startsWith('viewer@');
  const isDarkMode = theme === 'dark';

  const handleStopTimer = async () => {
    try {
      await api.post('/time-tracking/stop');
      stopTimerState();
      toast.success('Time log saved');
    } catch (err) {
      toast.error('Failed to stop timer');
    }
  };

  const formatTimer = (secs) => {
    const hrs = Math.floor(secs / 3600);
    const mins = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    return `${hrs > 0 ? `${hrs}h ` : ''}${String(mins).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
  };

  const handleLogout = async () => {
    try {
      await api.post('/auth/logout');
    } catch (e) {
      // Ignore network failure on logout
    }
    logout();
    navigate('/login');
  };

  return (
    <header className="h-16 border-b border-slate-200/80 dark:border-slate-800 bg-[#f8fafc]/90 dark:bg-[#0b132b]/90 backdrop-blur-md px-6 flex items-center justify-between shrink-0 select-none z-30 transition-colors">
      {/* Left: Workspace Selector */}
      <div className="flex items-center gap-3">
        <WorkspaceSwitcher />
      </div>

      {/* Center: Search Command Bar matching reference image */}
      <div className="flex-1 max-w-lg mx-6">
        <button
          onClick={onOpenCommandPalette}
          className="w-full h-9 px-4 bg-slate-200/50 hover:bg-slate-200/80 dark:bg-[#162032] dark:hover:bg-slate-800/80 text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 border border-slate-300/50 dark:border-slate-700/60 rounded-full flex items-center justify-between transition-all duration-150 shadow-2xs group cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Search className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-500 transition-colors" />
            <span className="text-xs text-slate-500 dark:text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200 truncate">
              Search tasks, projects, people...
            </span>
          </div>

          <div className="flex items-center gap-1">
            <span className="text-[10px] font-semibold tracking-wide uppercase px-2 py-0.5 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-300/60 dark:border-slate-700 rounded-md shadow-2xs font-mono">
              ⌘ K
            </span>
          </div>
        </button>
      </div>

      {/* Right: AI Copilot, Theme Toggle & Controls */}
      <div className="flex items-center gap-3">
        <button
          onClick={onOpenAiCopilot}
          className="flex items-center px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-full text-xs font-semibold shadow-sm shadow-blue-500/20 transition-all cursor-pointer"
          title="Open AI Copilot (Ctrl+Shift+A)"
        >
          <span>AI Copilot</span>
        </button>

        {/* Active Timer Pill */}
        {activeTimer && (
          <div className="flex items-center gap-1.5 px-3 py-1 bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-900 rounded-full text-blue-700 dark:text-blue-300 animate-pulse text-xs font-mono">
            <Clock className="w-3.5 h-3.5 text-blue-500" />
            <span>{formatTimer(elapsedSeconds)}</span>
            <button
              onClick={handleStopTimer}
              className="p-0.5 hover:bg-blue-200/60 dark:hover:bg-blue-900 rounded-full text-red-500 transition-colors cursor-pointer ml-1"
              title="Stop timer"
            >
              <Square className="w-3 h-3 fill-current" />
            </button>
          </div>
        )}

        {/* Theme Pill Toggle matching the reference design */}
        <button
          onClick={toggleTheme}
          className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-[#162032] border border-slate-300/50 dark:border-slate-700/60 rounded-full text-xs transition-colors cursor-pointer"
          title={`Switch to ${isDarkMode ? 'Light' : 'Dark'} Mode`}
        >
          <div className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium transition-all ${
            !isDarkMode ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-400'
          }`}>
            <Sun className="w-3.5 h-3.5 text-amber-500" />
            <span className="hidden sm:inline">Light</span>
          </div>
          <div className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium transition-all ${
            isDarkMode ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-400'
          }`}>
            <Moon className="w-3.5 h-3.5 text-white" />
            <span className="hidden sm:inline">Dark</span>
          </div>
        </button>

        {/* Notifications Dropdown */}
        <NotificationDropdown />

        {/* User Profile Dropdown */}
        <Dropdown
          align="right"
          width="w-56"
          trigger={
            <button className="flex items-center gap-1.5 p-0.5 rounded-full hover:ring-2 hover:ring-blue-400 dark:hover:ring-blue-500 transition-all cursor-pointer">
              <Avatar src={user?.avatar} name={user?.name || 'Roja'} size="sm" />
            </button>
          }
        >
          <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900">
            <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
              {user?.name}
            </div>
            <div className="text-[10px] text-slate-400 truncate">{user?.email}</div>
            <div className="mt-1 text-[10px] text-blue-600 dark:text-blue-400 font-semibold uppercase tracking-wider font-mono">
              {user?.role?.replace('_', ' ')}
            </div>
          </div>

          {!isViewer && (
            <DropdownItem
              icon={<User className="w-3.5 h-3.5 text-blue-500" />}
              onClick={() => navigate('/settings/profile')}
            >
              Profile Settings
            </DropdownItem>
          )}

          {!isViewer && (
            <DropdownItem
              icon={<Sliders className="w-3.5 h-3.5 text-indigo-500" />}
              onClick={() => navigate('/settings/workspace')}
            >
              Workspace Settings
            </DropdownItem>
          )}

          <DropdownDivider />

          <DropdownItem
            icon={<LogOut className="w-3.5 h-3.5" />}
            onClick={handleLogout}
            danger
          >
            Sign Out
          </DropdownItem>
        </Dropdown>
      </div>
    </header>
  );
};
