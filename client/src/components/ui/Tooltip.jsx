import React, { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../../utils/cn';

export const Tooltip = ({ content, children, position = 'top', className }) => {
  const [isVisible, setIsVisible] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0 });
  const triggerRef = useRef(null);

  if (!content) return children;

  const handleMouseEnter = () => {
    if (triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      let top = 0;
      let left = 0;

      if (position === 'right') {
        top = rect.top + rect.height / 2;
        left = rect.right + 8;
      } else if (position === 'left') {
        top = rect.top + rect.height / 2;
        left = rect.left - 8;
      } else if (position === 'bottom') {
        top = rect.bottom + 8;
        left = rect.left + rect.width / 2;
      } else {
        // default top
        top = rect.top - 8;
        left = rect.left + rect.width / 2;
      }

      setCoords({ top, left });
      setIsVisible(true);
    }
  };

  const handleMouseLeave = () => {
    setIsVisible(false);
  };

  const transformClasses = {
    top: '-translate-x-1/2 -translate-y-full',
    bottom: '-translate-x-1/2',
    left: '-translate-x-full -translate-y-1/2',
    right: '-translate-y-1/2',
  };

  return (
    <div
      ref={triggerRef}
      className="inline-flex items-center justify-center w-full"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {children}
      {isVisible &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            style={{
              position: 'fixed',
              top: `${coords.top}px`,
              left: `${coords.left}px`,
            }}
            className={cn(
              'z-[99999] px-2.5 py-1 text-[11px] font-medium text-white bg-surface-900 dark:bg-surface-800 border border-surface-700/60 rounded shadow-xl pointer-events-none whitespace-nowrap animate-in fade-in zoom-in-95 duration-75',
              transformClasses[position],
              className
            )}
          >
            {content}
          </div>,
          document.body
        )}
    </div>
  );
};
