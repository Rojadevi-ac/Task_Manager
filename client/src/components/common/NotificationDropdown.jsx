import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { Dropdown } from '../ui/Dropdown';
import { Bell, Check, ExternalLink } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { cn } from '../../utils/cn';

export const NotificationDropdown = () => {
  const { user } = useAuthStore();
  const isViewer = user?.role === 'viewer';
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data } = useQuery({
    queryKey: ['notifications'],
    queryFn: async () => {
      const res = await api.get('/notifications?limit=15');
      return res.data;
    },
    refetchInterval: 30000,
  });

  const notifications = data?.data || [];
  const unreadCount = data?.unreadCount || 0;

  const markAllReadMutation = useMutation({
    mutationFn: async () => {
      await api.put('/notifications/read-all');
    },
    onSuccess: () => {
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

  const handleNotificationClick = (item) => {
    if (!item.isRead && !isViewer) {
      markReadMutation.mutate(item._id);
    }
    if (item.link) {
      navigate(item.link);
    }
  };

  return (
    <Dropdown
      width="w-80"
      align="right"
      trigger={
        <button
          className="relative p-1.5 text-surface-500 hover:text-surface-700 dark:hover:text-surface-200 hover:bg-surface-100 dark:hover:bg-surface-800 rounded-md transition-colors"
          title="Notifications"
        >
          <Bell className="w-4 h-4" />
          {unreadCount > 0 && !isViewer && (
            <span className="absolute top-1 right-1 w-2 h-2 bg-brand-500 rounded-full ring-2 ring-white dark:ring-surface-900" />
          )}
        </button>
      }
    >
      <div className="flex items-center justify-between px-3 py-2 border-b border-surface-200 dark:border-surface-800">
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-semibold text-surface-900 dark:text-surface-100">
            Notifications
          </span>
          {unreadCount > 0 && !isViewer && (
            <span className="px-1.5 py-0.2 text-[10px] font-mono bg-brand-100 dark:bg-brand-950/60 text-brand-600 dark:text-brand-300 rounded-full font-semibold">
              {unreadCount}
            </span>
          )}
        </div>
        {unreadCount > 0 && !isViewer && (
          <button
            onClick={() => markAllReadMutation.mutate()}
            className="text-[11px] text-brand-600 dark:text-brand-400 hover:underline flex items-center gap-1 font-medium"
          >
            <Check className="w-3 h-3" /> Mark all read
          </button>
        )}
      </div>

      <div className="max-h-72 overflow-y-auto divide-y divide-surface-100 dark:divide-surface-800">
        {notifications.length === 0 ? (
          <div className="py-6 text-center text-xs text-surface-400">
            No notifications
          </div>
        ) : (
          notifications.map((item) => (
            <div
              key={item._id}
              onClick={() => handleNotificationClick(item)}
              className={cn(
                'p-2.5 hover:bg-surface-50 dark:hover:bg-surface-800/60 cursor-pointer transition-colors text-left flex gap-2.5 items-start',
                !item.isRead && 'bg-brand-50/40 dark:bg-brand-950/20'
              )}
            >
              <span
                className={cn(
                  'w-1.5 h-1.5 rounded-full mt-1.5 shrink-0',
                  !item.isRead ? 'bg-brand-500' : 'bg-transparent'
                )}
              />
              <div className="flex-1 min-w-0">
                <div className="text-xs font-medium text-surface-900 dark:text-surface-100 truncate">
                  {item.title}
                </div>
                <div className="text-xxs text-surface-600 dark:text-surface-400 line-clamp-2 mt-0.5">
                  {item.message}
                </div>
                <div className="text-[10px] text-surface-400 mt-1">
                  {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </Dropdown>
  );
};
