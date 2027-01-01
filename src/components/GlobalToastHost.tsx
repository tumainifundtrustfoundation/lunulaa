import React, { useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';
import { AppToastPayload, getAppToastEventName } from '../utils/appToast';

const TOAST_STYLES = {
  success: 'bg-emerald-950/95 border-emerald-500/40 text-emerald-50',
  error: 'bg-red-950/95 border-red-500/40 text-red-50',
  warning: 'bg-amber-950/95 border-amber-500/40 text-amber-50',
  info: 'bg-slate-900/95 border-slate-600/50 text-white',
} as const;

export default function GlobalToastHost() {
  const [toasts, setToasts] = useState<AppToastPayload[]>([]);

  useEffect(() => {
    const eventName = getAppToastEventName();
    const timers = new Map<string, number>();

    const handleToast = (event: Event) => {
      const detail = (event as CustomEvent<AppToastPayload>).detail;
      if (!detail || !detail.message) return;
      setToasts((prev) => [...prev.slice(-2), detail]);
      const timeoutId = window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== detail.id));
        timers.delete(detail.id);
      }, detail.durationMs || 4500);
      timers.set(detail.id, timeoutId);
    };

    window.addEventListener(eventName, handleToast);
    return () => {
      window.removeEventListener(eventName, handleToast);
      timers.forEach((id) => window.clearTimeout(id));
      timers.clear();
    };
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[120] flex flex-col gap-2 w-[calc(100%-2rem)] max-w-md pointer-events-none"
      role="status"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.type === 'success'
            ? CheckCircle2
            : toast.type === 'error'
            ? AlertCircle
            : toast.type === 'warning'
            ? AlertTriangle
            : Info;
        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border px-4 py-3 shadow-lg backdrop-blur-sm text-xs sm:text-sm font-medium leading-snug ${TOAST_STYLES[toast.type]}`}
          >
            <Icon size={17} className="shrink-0 mt-0.5 opacity-90" />
            <p className="flex-1 whitespace-pre-line">{toast.message}</p>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((item) => item.id !== toast.id))}
              className="shrink-0 opacity-70 hover:opacity-100 p-0.5 cursor-pointer"
              aria-label="Funga ujumbe"
            >
              <X size={15} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
