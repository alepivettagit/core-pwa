import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export interface ToastOptions {
  id?: string;
  message: string;
  type?: 'info' | 'success' | 'danger';
  duration?: number;
  onUndo?: () => void;
}

interface ToastContextValue {
  showToast: (options: ToastOptions) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastOptions[]>([]);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const removeToast = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const showToast = useCallback(
    ({ message, type = 'info', duration = 5000, onUndo }: ToastOptions) => {
      const id = Math.random().toString(36).substring(2, 9);
      const newToast: ToastOptions = { id, message, type, duration, onUndo };

      setToasts((prev) => [...prev, newToast]);

      const timer = setTimeout(() => {
        timersRef.current.delete(id);
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, duration);
      timersRef.current.set(id, timer);
    },
    []
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {/* Contenitore toast accessibile con aria-live */}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="fixed safe-bottom-toast left-4 right-4 sm:left-auto sm:w-96 z-50 flex flex-col gap-2 pointer-events-none"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className="pointer-events-auto relative overflow-hidden bg-surface-1 text-text-main border border-border-strong rounded-xl p-3.5 shadow-card flex items-center justify-between gap-3 animate-in fade-in slide-in-from-bottom-4 duration-150"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {toast.type === 'success' && (
                <CheckCircle2 className="w-4 h-4 text-success shrink-0" aria-hidden="true" />
              )}
              {toast.type === 'danger' && (
                <AlertCircle className="w-4 h-4 text-danger shrink-0" aria-hidden="true" />
              )}
              {toast.type === 'info' && (
                <Info className="w-4 h-4 text-primary-text shrink-0" aria-hidden="true" />
              )}
              <span className="text-xs sm:text-sm font-medium leading-tight truncate">
                {toast.message}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {toast.onUndo && (
                <button
                  onClick={() => {
                    toast.onUndo?.();
                    if (toast.id) removeToast(toast.id);
                  }}
                  className="text-xs font-semibold text-primary-text hover:underline px-2 py-1 rounded-md"
                >
                  Annulla
                </button>
              )}
              <button
                onClick={() => toast.id && removeToast(toast.id)}
                aria-label="Chiudi notifica"
                className="text-text-muted hover:text-text-main p-1 rounded-md hover:bg-surface-2 transition-colors"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            {/* Barra visiva di scadenza */}
            <div
              className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary/40 origin-left"
              style={{
                animation: `toastCountdown ${toast.duration || 5000}ms linear forwards`,
              }}
              aria-hidden="true"
            />
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = (): ToastContextValue => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast deve essere utilizzato all\'interno di un ToastProvider');
  }
  return context;
};
