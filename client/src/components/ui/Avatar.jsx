import React from 'react';
import { cn } from '../../utils/cn';

export const Avatar = ({ src, name = 'User', size = 'md', className, showStatus = false, isOnline = false }) => {
  const [imgError, setImgError] = React.useState(false);

  const getInitials = (str) => {
    if (!str) return 'U';
    const parts = str.trim().split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return str.slice(0, 2).toUpperCase();
  };

  const getBgColor = (str) => {
    const colors = [
      'bg-slate-600',
      'bg-blue-600',
      'bg-indigo-600',
      'bg-violet-600',
      'bg-emerald-600',
      'bg-amber-600',
      'bg-rose-600',
      'bg-cyan-600',
    ];
    let hash = 0;
    for (let i = 0; i < (str || '').length; i++) {
      hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    return colors[Math.abs(hash) % colors.length];
  };

  const sizes = {
    xxs: 'w-4 h-4 text-[8px]',
    xs: 'w-5 h-5 text-[9px]',
    sm: 'w-6 h-6 text-xxs',
    md: 'w-7 h-7 text-xs',
    lg: 'w-9 h-9 text-sm',
    xl: 'w-12 h-12 text-base',
  };
  const sizeClass = sizes[size] || sizes.md;

  return (
    <div className="relative inline-flex shrink-0">
      {src && !imgError ? (
        <img
          src={src}
          alt={name}
          onError={() => setImgError(true)}
          className={cn('rounded-full object-cover shrink-0', sizeClass, className)}
        />
      ) : (
        <div
          className={cn(
            'rounded-full flex items-center justify-center font-semibold text-white select-none shrink-0',
            getBgColor(name),
            sizeClass,
            className
          )}
          title={name}
        >
          {getInitials(name)}
        </div>
      )}
      {showStatus && (
        <span
          className={cn(
            'absolute bottom-0 right-0 rounded-full ring-2 ring-white dark:ring-slate-900 transition-all duration-300',
            size === 'xs' ? 'w-1.5 h-1.5' : size === 'sm' ? 'w-2 h-2' : 'w-2.5 h-2.5',
            isOnline ? 'bg-emerald-500 shadow-xs' : 'bg-slate-300 dark:bg-slate-600'
          )}
          title={isOnline ? 'Online now' : 'Offline'}
        >
          {isOnline && (
            <span className="absolute inset-0 rounded-full bg-emerald-400 animate-ping opacity-75" />
          )}
        </span>
      )}
    </div>
  );
};

export const AvatarGroup = ({ users = [], max = 4, size = 'sm', className }) => {
  const visible = users.slice(0, max);
  const remaining = users.length - max;

  return (
    <div className={cn('flex items-center -space-x-1.5 overflow-hidden', className)}>
      {visible.map((user, idx) => (
        <Avatar
          key={user?._id || idx}
          src={user?.avatar}
          name={user?.name || 'User'}
          size={size}
          className="ring-2 ring-white dark:ring-surface-900"
        />
      ))}
      {remaining > 0 && (
        <div
          className={cn(
            'rounded-full bg-surface-200 dark:bg-surface-800 text-surface-600 dark:text-surface-300 font-semibold flex items-center justify-center ring-2 ring-white dark:ring-surface-900 select-none shrink-0',
            size === 'xs' ? 'w-5 h-5 text-[9px]' : 'w-6 h-6 text-xxs'
          )}
        >
          +{remaining}
        </div>
      )}
    </div>
  );
};
