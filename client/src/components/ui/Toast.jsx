import React, { createContext, useContext, useState, useCallback } from 'react';
import { cn } from '../../utils/cn';
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';

const ToastContext = createContext(null);

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);

  const addToast = useCallback(({ title, message, type = 'info', duration = 4000 }) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, title, message, type }]);

    if (duration > 0) {
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, duration);
    }
  }, []);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = {
    success: (msg, title) => addToast({ message: msg, title, type: 'success' }),
    error: (msg, title) => addToast({ message: msg, title, type: 'error' }),
    info: (msg, title) => addToast({ message: msg, title, type: 'info' }),
    warning: (msg, title) => addToast({ message: msg, title, type: 'warning' }),
  };

  const icons = {
    success: <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />,
    error: <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />,
    warning: <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />,
    info: <Info className="w-4 h-4 text-brand-500 shrink-0" />,
  };

  return (
    <ToastContext.Provider value={toast}>
      {children}
      {/* Toast container */}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cn(
              'pointer-events-auto flex items-start gap-2.5 p-3 rounded-lg border shadow-lg bg-white dark:bg-surface-900 border-surface-200 dark:border-surface-800 animate-in slide-in-from-bottom-2 duration-150'
            )}
          >
            {icons[t.type]}
            <div className="flex-1">
              {t.title && (
                <div className="text-xs font-semibold text-surface-900 dark:text-surface-100">
                  {t.title}
                </div>
              )}
              <div className="text-xs text-surface-600 dark:text-surface-300">{t.message}</div>
            </div>
            <button
              onClick={() => removeToast(t.id)}
              className="text-surface-400 hover:text-surface-600 dark:hover:text-surface-200 p-0.5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};
