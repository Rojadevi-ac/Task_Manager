import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import api from '../services/api';
import { useAuthStore } from '../store/authStore';
import { useThemeStore } from '../store/themeStore';
import { Avatar } from '../components/ui/Avatar';
import { Tooltip } from '../components/ui/Tooltip';
import { cn } from '../utils/cn';
import {
  Home,
  CheckSquare,
  FolderKanban,
  Zap,
  Calendar,
  BarChart2,
  Bell,
  Users,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

export const Sidebar = ({ isCollapsed, onToggleCollapse }) => {
  const location = useLocation();
  const { user } = useAuthStore();
  const { theme } = useThemeStore();

  const isDarkMode = theme === 'dark';

  const { data: notificationData } = useQuery({
    queryKey: ['notifications'],
    queryFn: async () => {
      const res = await api.get('/notifications?limit=15');
      return res.data;
    },
    enabled: !!user?._id,
  });

  const unreadCount = notificationData?.unreadCount || 0;

  const navItems = [
    { label: 'Home', icon: <Home className="w-4 h-4" />, path: '/' },
    { label: 'My Tasks', icon: <CheckSquare className="w-4 h-4" />, path: '/tasks' },
    { label: 'Projects', icon: <FolderKanban className="w-4 h-4" />, path: '/projects' },
    { label: 'Sprints', icon: <Zap className="w-4 h-4" />, path: '/sprints' },
    { label: 'Calendar', icon: <Calendar className="w-4 h-4" />, path: '/calendar' },
    { label: 'Reports', icon: <BarChart2 className="w-4 h-4" />, path: '/reports' },
    { label: 'Notifications', icon: <Bell className="w-4 h-4" />, path: '/notifications', badge: unreadCount > 0 ? unreadCount : null },
    { label: 'Team', icon: <Users className="w-4 h-4" />, path: '/teams' },
  ];


  return (
    <aside
      className={cn(
        'h-screen flex flex-col border-r border-slate-200/80 dark:border-slate-800 bg-[#f8fafc] dark:bg-[#0b132b] transition-all duration-200 select-none shrink-0 z-20',
        isCollapsed ? 'w-16' : 'w-56'
      )}
    >
      {/* Brand Header */}
      <div className="h-16 flex items-center justify-between px-4 shrink-0">
        {!isCollapsed ? (
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-md shadow-blue-500/20 shrink-0">
              <CheckSquare className="w-4 h-4" />
            </div>
            <span className="text-sm font-bold tracking-tight text-slate-900 dark:text-white truncate">
              TaskManager
            </span>
          </div>
        ) : (
          <div className="mx-auto w-7 h-7 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-md shadow-blue-500/20">
            <CheckSquare className="w-4 h-4" />
          </div>
        )}

        <button
          onClick={onToggleCollapse}
          className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg transition-colors shrink-0 cursor-pointer"
          title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
        >
          {isCollapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Main Navigation links */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-2 space-y-1">
        {navItems.map((item) => {
          const isActive = location.pathname === item.path || (item.path !== '/' && location.pathname.startsWith(item.path));
          const linkContent = (
            <NavLink
              key={item.path}
              to={item.path}
              className={cn(
                'flex items-center justify-between rounded-xl text-xs font-medium transition-all duration-150',
                isActive
                  ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/20 font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white',
                isCollapsed ? 'w-10 h-10 justify-center mx-auto p-0' : 'w-full px-3 py-2.5'
              )}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className={cn('shrink-0 flex items-center justify-center', isActive ? 'text-white' : 'text-slate-500 dark:text-slate-400')}>
                  {item.icon}
                </span>
                {!isCollapsed && <span className="truncate">{item.label}</span>}
              </div>

              {!isCollapsed && item.badge && (
                <span className={cn(
                  'text-[10px] font-bold px-1.5 py-0.2 rounded-full font-mono',
                  isActive ? 'bg-white text-blue-600' : 'bg-red-500 text-white'
                )}>
                  {item.badge}
                </span>
              )}
            </NavLink>
          );

          return isCollapsed ? (
            <Tooltip key={item.path} content={item.label} position="right">
              {linkContent}
            </Tooltip>
          ) : (
            linkContent
          );
        })}
      </div>

      {/* Bottom Profile & Botanical Brand element */}
      {!isCollapsed && (
        <div className="p-3 border-t border-slate-200/60 dark:border-slate-800/80 shrink-0 space-y-3">
          {/* User Profile info */}
          <div className="flex items-center gap-2.5 px-1 py-1">
            <Avatar src={user?.avatar} name={user?.name || 'Roja'} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                {user?.name || 'Roja'}
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                {user?.title || 'Product Designer'}
              </div>
            </div>
          </div>

          {/* Botanical brand artwork matching reference image */}
          <div className="relative pt-2 pb-1 px-2 text-center select-none overflow-hidden">
            {/* SVG Leaves illustration */}
            <svg className="w-16 h-12 text-teal-600 dark:text-cyan-400 opacity-80 inline-block mb-1" viewBox="0 0 60 40" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M10,35 Q20,20 35,25 Q50,15 45,5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              <path d="M22,25 Q15,18 20,10 Q28,15 22,25 Z" fill="currentColor" fillOpacity="0.3" stroke="currentColor" strokeWidth="1" />
              <path d="M32,23 Q40,16 42,8 Q34,12 32,23 Z" fill="currentColor" fillOpacity="0.4" stroke="currentColor" strokeWidth="1" />
              <path d="M12,32 Q5,28 8,20 Q15,24 12,32 Z" fill="currentColor" fillOpacity="0.25" stroke="currentColor" strokeWidth="1" />
            </svg>

            <div className="text-xs italic font-serif text-slate-600 dark:text-slate-300 tracking-wide font-medium">
              {isDarkMode ? 'Better Together' : 'Small steps.\nBig progress.'}
            </div>

            {/* Little curved arrow */}
            <svg className="w-6 h-4 mx-auto mt-0.5 text-slate-400 dark:text-slate-500 opacity-70" viewBox="0 0 24 14" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M3,4 Q12,12 21,5 M17,2 L21,5 L16,8" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        </div>
      )}
    </aside>
  );
};
