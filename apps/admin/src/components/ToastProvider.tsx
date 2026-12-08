import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';

export type ToastVariant = 'success' | 'error' | 'warning' | 'info';

interface ToastItem {
  id: number;
  message: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  showToast: (message: string, variant?: ToastVariant, durationMs?: number) => void;
  success: (message: string, durationMs?: number) => void;
  error: (message: string, durationMs?: number) => void;
  warning: (message: string, durationMs?: number) => void;
  info: (message: string, durationMs?: number) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const VARIANT_STYLES: Record<
  ToastVariant,
  {
    container: string;
    icon: React.ComponentType<{ className?: string }>;
    iconClass: string;
  }
> = {
  success: {
    container:
      'bg-emerald-50 dark:bg-emerald-950/95 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100',
    icon: CheckCircle2,
    iconClass: 'text-emerald-600 dark:text-emerald-400',
  },
  error: {
    container:
      'bg-red-50 dark:bg-red-950/95 border-red-200 dark:border-red-800 text-red-900 dark:text-red-100',
    icon: AlertCircle,
    iconClass: 'text-red-600 dark:text-red-400',
  },
  warning: {
    container:
      'bg-amber-50 dark:bg-amber-950/95 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-100',
    icon: AlertTriangle,
    iconClass: 'text-amber-600 dark:text-amber-400',
  },
  info: {
    container:
      'bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100',
    icon: Info,
    iconClass: 'text-sage-700 dark:text-sage-400',
  },
};

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextIdRef = useRef(1);
  const timersRef = useRef<Map<number, number>>(new Map());

  const dismissToast = useCallback((id: number) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, variant: ToastVariant = 'info', durationMs = 4200) => {
      const id = nextIdRef.current++;
      setToasts((prev) => [...prev.slice(-4), { id, message, variant }]);

      const timer = window.setTimeout(() => {
        dismissToast(id);
      }, durationMs);
      timersRef.current.set(id, timer);
    },
    [dismissToast],
  );

  useEffect(() => {
    return () => {
      timersRef.current.forEach((timer) => window.clearTimeout(timer));
      timersRef.current.clear();
    };
  }, []);

  const value: ToastContextValue = {
    showToast,
    success: useCallback((msg, ms) => showToast(msg, 'success', ms), [showToast]),
    error: useCallback((msg, ms) => showToast(msg, 'error', ms), [showToast]),
    warning: useCallback((msg, ms) => showToast(msg, 'warning', ms), [showToast]),
    info: useCallback((msg, ms) => showToast(msg, 'info', ms), [showToast]),
  };

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="fixed bottom-4 right-4 left-4 sm:left-auto z-[100] flex flex-col gap-2.5 sm:max-w-sm pointer-events-none"
      >
        {toasts.map((toast) => {
          const style = VARIANT_STYLES[toast.variant];
          const Icon = style.icon;
          return (
            <div
              key={toast.id}
              role="status"
              className={`pointer-events-auto flex items-start gap-2.5 px-4 py-3 rounded-2xl border shadow-lg backdrop-blur-md transition-all ${style.container}`}
            >
              <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${style.iconClass}`} />
              <p className="text-xs font-medium leading-relaxed flex-1 break-words">{toast.message}</p>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="p-0.5 rounded-lg opacity-60 hover:opacity-100 transition shrink-0"
                aria-label="Yopish"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}
