import React from 'react';
import { cn } from '../../utils/cn';
import { Loader2 } from 'lucide-react';

export const Button = React.forwardRef(
  (
    {
      className,
      variant = 'primary',
      size = 'md',
      isLoading = false,
      disabled = false,
      leftIcon,
      rightIcon,
      children,
      ...props
    },
    ref
  ) => {
    const baseStyles =
      'inline-flex items-center justify-center font-medium transition-all duration-150 rounded-md focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed select-none active:scale-[0.98]';

    const variants = {
      primary:
        'bg-brand-600 hover:bg-brand-700 text-white shadow-xs dark:bg-brand-500 dark:hover:bg-brand-600',
      secondary:
        'bg-surface-100 hover:bg-surface-200 text-surface-800 dark:bg-surface-800 dark:hover:bg-surface-700 dark:text-surface-100 border border-surface-300 dark:border-surface-700',
      outline:
        'bg-transparent hover:bg-surface-100 dark:hover:bg-surface-800/60 text-surface-700 dark:text-surface-200 border border-surface-300 dark:border-surface-700',
      ghost:
        'bg-transparent hover:bg-surface-100 dark:hover:bg-surface-800/60 text-surface-600 dark:text-surface-300',
      danger:
        'bg-red-600 hover:bg-red-700 text-white shadow-xs dark:bg-red-600 dark:hover:bg-red-700',
      dangerOutline:
        'bg-transparent hover:bg-red-50 dark:hover:bg-red-950/30 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900',
      subtle:
        'bg-surface-100 hover:bg-surface-200/80 text-surface-600 dark:bg-surface-800/40 dark:hover:bg-surface-800 dark:text-surface-300',
    };

    const sizes = {
      xs: 'h-6 px-2 text-xs gap-1',
      sm: 'h-7 px-2.5 text-xs gap-1.5',
      md: 'h-8 px-3 text-xs gap-1.5',
      lg: 'h-9 px-4 text-sm gap-2',
      icon: 'h-8 w-8 p-0',
      iconSm: 'h-7 w-7 p-0',
      iconXs: 'h-6 w-6 p-0',
    };

    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={cn(baseStyles, variants[variant], sizes[size], className)}
        {...props}
      >
        {isLoading ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <>
            {leftIcon && <span className="shrink-0">{leftIcon}</span>}
            {children}
            {rightIcon && <span className="shrink-0">{rightIcon}</span>}
          </>
        )}
      </button>
    );
  }
);

Button.displayName = 'Button';
