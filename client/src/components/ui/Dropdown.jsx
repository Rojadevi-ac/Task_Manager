import React, { useState, useRef, useEffect } from 'react';
import { cn } from '../../utils/cn';

export const Dropdown = ({ trigger, children, align = 'right', width = 'w-48', className }) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const alignments = {
    left: 'left-0 origin-top-left',
    right: 'right-0 origin-top-right',
    center: 'left-1/2 -translate-x-1/2 origin-top',
  };

  return (
    <div className="relative inline-block text-left" ref={dropdownRef}>
      <div onClick={() => setIsOpen(!isOpen)}>{trigger}</div>

      {isOpen && (
        <div
          className={cn(
            'absolute mt-1.5 z-40 bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-800 rounded-md shadow-lg py-1 animate-in fade-in zoom-in-95 duration-100',
            width,
            alignments[align],
            className
          )}
          onClick={() => setIsOpen(false)}
        >
          {children}
        </div>
      )}
    </div>
  );
};

export const DropdownItem = ({ icon, children, onClick, danger = false, className, disabled = false }) => {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'w-full flex items-center gap-2 px-3 py-1.5 text-xs text-left transition-colors font-medium select-none disabled:opacity-50 disabled:cursor-not-allowed',
        danger
          ? 'text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40'
          : 'text-surface-700 dark:text-surface-200 hover:bg-surface-100 dark:hover:bg-surface-800',
        className
      )}
    >
      {icon && <span className="w-3.5 h-3.5 shrink-0 text-surface-400">{icon}</span>}
      <span className="truncate">{children}</span>
    </button>
  );
};

export const DropdownDivider = () => (
  <div className="h-px my-1 bg-surface-200 dark:bg-surface-800" />
);
