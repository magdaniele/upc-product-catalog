import type { ReactNode } from 'react';
import { formatCount } from '@/lib/format';
import { Skeleton } from './ui';

interface StatTileProps {
  label: string;
  value: number | null;
  status: 'loading' | 'ready' | 'error';
  hint?: string;
  icon: ReactNode;
}

/** Contador del panel: etiqueta, cifra y una nota breve; sin gráfico. */
export function StatTile({ label, value, status, hint, icon }: StatTileProps) {
  return (
    <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="truncate text-xs font-medium text-slate-600 sm:text-sm">{label}</p>
        <span className="hidden size-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 sm:flex">
          {icon}
        </span>
      </div>
      {status === 'loading' ? (
        <Skeleton className="mt-2 h-8 w-16 sm:h-9 sm:w-20" />
      ) : (
        <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 sm:mt-2 sm:text-3xl">
          {status === 'ready' && value !== null ? formatCount(value) : '—'}
        </p>
      )}
      <p className="mt-1 hidden truncate text-xs text-slate-500 sm:block" title={hint}>
        {status === 'error' ? 'No disponible' : (hint ?? ' ')}
      </p>
    </div>
  );
}
