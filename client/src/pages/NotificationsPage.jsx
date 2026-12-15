import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuthStore } from '../store/authStore';
import { Button } from '../components/ui/Button';
import { Avatar } from '../components/ui/Avatar';
import { useToast } from '../components/ui/Toast';
import {
  Bell,
  Check,
  CheckCheck,
  Filter,
  Inbox,
  MessageSquare,
  Zap,
  Tag,
  AlertCircle,
  ExternalLink,
} from 'lucide-react';
import { formatDistanceToNow, format } from 'date-fns';
import { cn } from '../utils/cn';

export const NotificationsPage = () => {
  const { user } = useAuthStore();
  const isViewer = user?.role === 'viewer';
  const [filter, setFilter] = useState('all'); // 'all' | 'unread' | 'read'
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const toast = useToast();

  const { data, isLoading } = useQuery({
    queryKey: ['notifications', 'full-list'],
    queryFn: async () => {
      const res = await api.get('/notifications?limit=50');
      return res.data;
    },
  });

  const notifications = data?.data || [];
  const unreadCount = data?.unreadCount || 0;

  const markAllReadMutation = useMutation({
    mutationFn: async () => {
      await api.put('/notifications/read-all');
    },
    onSuccess: () => {
      toast.success('All notifications marked as read');
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const markReadMutation = useMutation({
    mutationFn: async (id) => {
      await api.put(`/notifications/${id}/read`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const filteredNotifications = notifications.filter((item) => {
    if (filter === 'unread') return !item.isRead;
    if (filter === 'read') return item.isRead;
    return true;
  });

  const handleNotificationClick = (item) => {
    if (!item.isRead && !isViewer) {
      markReadMutation.mutate(item._id);
    }
    if (item.link) {
      navigate(item.link);
    }
  };

  const getTypeIcon = (type) => {
    switch (type) {
      case 'comment_added':
      case 'mentioned':
        return <MessageSquare className="w-4 h-4 text-blue-500" />;
      case 'sprint_started':
      case 'sprint_completed':
        return <Zap className="w-4 h-4 text-amber-500" />;
      case 'task_overdue':
      case 'deadline_approaching':
        return <AlertCircle className="w-4 h-4 text-rose-500" />;
      default:
        return <Tag className="w-4 h-4 text-indigo-500" />;
    }
  };

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Bell className="w-4 h-4 text-blue-600" /> Notifications & Activity Stream
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Real-time updates, task assignments, and mentions across team projects
          </p>
        </div>

        <div className="flex items-center gap-2">
          {unreadCount > 0 && !isViewer && (
            <Button
              size="sm"
              variant="outline"
              leftIcon={<CheckCheck className="w-3.5 h-3.5" />}
              onClick={() => markAllReadMutation.mutate()}
              isLoading={markAllReadMutation.isPending}
            >
              Mark all as read
            </Button>
          )}
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-900/60 p-1 rounded-xl w-fit border border-slate-200 dark:border-slate-800">
        <button
          onClick={() => setFilter('all')}
          className={cn(
            'px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer',
            filter === 'all'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
          )}
        >
          All ({notifications.length})
        </button>
        <button
          onClick={() => setFilter('unread')}
          className={cn(
            'px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5',
            filter === 'unread'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
          )}
        >
          Unread
          {unreadCount > 0 && (
            <span className="px-1.5 py-0.2 text-[10px] rounded-full bg-blue-600 text-white font-mono font-bold">
              {unreadCount}
            </span>
          )}
        </button>
        <button
          onClick={() => setFilter('read')}
          className={cn(
            'px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer',
            filter === 'read'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
          )}
        >
          Read
        </button>
      </div>

      {/* Notifications List */}
      {isLoading ? (
        <div className="py-12 text-center text-xs text-slate-400">Loading notifications...</div>
      ) : filteredNotifications.length === 0 ? (
        <div className="p-12 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl bg-white dark:bg-slate-900/40">
          <Inbox className="w-8 h-8 text-slate-400 mx-auto mb-2" />
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            {filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            You're all caught up! New notifications and team mentions will appear here instantly.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filteredNotifications.map((item) => (
            <div
              key={item._id}
              onClick={() => handleNotificationClick(item)}
              className={cn(
                'p-4 bg-white dark:bg-slate-900 border rounded-2xl transition-all flex items-start gap-3.5 group cursor-pointer shadow-2xs',
                item.isRead
                  ? 'border-slate-200/80 dark:border-slate-800/80 hover:border-slate-300 dark:hover:border-slate-700 opacity-90'
                  : 'border-blue-200 dark:border-blue-900/60 bg-blue-50/20 dark:bg-blue-950/20 hover:border-blue-400'
              )}
            >
              {/* Type / Avatar Icon */}
              <div className="relative shrink-0 mt-0.5">
                {item.senderId ? (
                  <Avatar src={item.senderId.avatar} name={item.senderId.name} size="md" />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-950 flex items-center justify-center">
                    {getTypeIcon(item.type)}
                  </div>
                )}
                {!item.isRead && (
                  <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-blue-600 rounded-full ring-2 ring-white dark:ring-slate-900" />
                )}
              </div>

              {/* Notification Content */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <h4 className={cn(
                    'text-xs font-semibold text-slate-900 dark:text-white',
                    !item.isRead && 'text-blue-700 dark:text-blue-300'
                  )}>
                    {item.title}
                  </h4>
                  <span className="text-[11px] text-slate-400 font-mono shrink-0">
                    {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
                  </span>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                  {item.message}
                </p>

                {item.link && (
                  <div className="mt-2 flex items-center gap-1 text-xxs font-semibold text-blue-600 dark:text-blue-400 group-hover:underline">
                    <span>View details</span>
                    <ExternalLink className="w-3 h-3" />
                  </div>
                )}
              </div>

              {/* Quick Mark Read Action */}
              {!item.isRead && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    markReadMutation.mutate(item._id);
                  }}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors opacity-0 group-hover:opacity-100"
                  title="Mark as read"
                >
                  <Check className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
