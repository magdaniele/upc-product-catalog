import { formatCount } from '@/lib/format';
import { Skeleton } from './ui';

interface StatTileProps {
  label: string;
  value: number | null;
  status: 'loading' | 'ready' | 'error';
  hint?: string;
}

/** Indicador del resumen: etiqueta, cifra y una nota breve; sin gráfico ni icono decorativo. */
export function StatTile({ label, value, status, hint }: StatTileProps) {
  return (
    <div className="min-w-0 rounded-xl border border-line bg-surface p-3 shadow-panel sm:px-5 sm:py-4">
      {/* La etiqueta va envuelta: la cifra debe ser el primer <p> directo del indicador. */}
      <div>
        <p className="truncate text-xs font-medium text-fg-subtle sm:tracking-label sm:uppercase">{label}</p>
      </div>
      {status === 'loading' ? (
        <Skeleton className="mt-2 h-8 w-16 sm:h-9 sm:w-20" />
      ) : (
        <p className="mt-1 text-2xl font-semibold tracking-tight text-fg-strong tabular-nums sm:mt-2 sm:text-3xl">
          {status === 'ready' && value !== null ? formatCount(value) : '—'}
        </p>
      )}
      <p className="mt-1 hidden truncate text-xs text-fg-muted sm:block" title={hint}>
        {status === 'error' ? 'No disponible' : (hint ?? ' ')}
      </p>
    </div>
  );
}
