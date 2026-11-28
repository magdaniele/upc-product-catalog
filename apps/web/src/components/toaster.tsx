'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { dismissToast, getServerToasts, getToasts, subscribeToasts, type Toast } from '@/lib/feedback';
import { AlertCircleIcon, CheckCircleIcon, InfoIcon, XIcon } from './icons';
import { cx } from './ui';

const TONES = {
  success: { icon: CheckCircleIcon, color: 'text-emerald-500' },
  error: { icon: AlertCircleIcon, color: 'text-rose-500' },
  info: { icon: InfoIcon, color: 'text-indigo-500' },
};

export function Toaster() {
  const toasts = useSyncExternalStore(subscribeToasts, getToasts, getServerToasts);
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4 sm:inset-x-auto sm:right-4 sm:items-end"
    >
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} />
      ))}
    </div>
  );
}

function ToastItem({ toast }: { toast: Toast }) {
  useEffect(() => {
    const timer = window.setTimeout(() => dismissToast(toast.id), 5000);
    return () => window.clearTimeout(timer);
  }, [toast.id]);

  const { icon: Icon, color } = TONES[toast.tone];
  return (
    <div
      role={toast.tone === 'error' ? 'alert' : 'status'}
      className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl bg-white p-4 text-sm text-slate-700 shadow-lg ring-1 ring-slate-900/10"
    >
      <Icon className={cx('mt-0.5 size-5 shrink-0', color)} />
      <p className="flex-1 leading-relaxed">{toast.message}</p>
      <button
        type="button"
        onClick={() => dismissToast(toast.id)}
        aria-label="Cerrar aviso"
        className="-m-1 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
      >
        <XIcon />
      </button>
    </div>
  );
}
