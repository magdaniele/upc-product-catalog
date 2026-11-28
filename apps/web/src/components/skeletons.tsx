import { Skeleton } from './ui';

export function TableSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Cargando productos" className="divide-y divide-line">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-6 px-4 py-4">
          <Skeleton className="h-4 flex-1" />
          <Skeleton className="hidden h-4 w-28 md:block" />
          <Skeleton className="hidden h-5 w-12 md:block" />
          <Skeleton className="hidden h-4 w-16 lg:block" />
          <Skeleton className="hidden h-4 w-24 lg:block" />
          <Skeleton className="h-4 w-16" />
        </div>
      ))}
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div role="status" aria-label="Cargando" className="space-y-6">
      <div className="space-y-3">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-8 w-72" />
      </div>
      <div className="rounded-xl border border-line bg-surface p-5 shadow-panel">
        <div className="grid gap-5 sm:grid-cols-2">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="space-y-2">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-5 w-full max-w-xs" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function FormSkeleton() {
  return (
    <div role="status" aria-label="Cargando formulario" className="space-y-6 rounded-xl border border-line bg-surface p-6 shadow-panel">
      <div className="grid gap-6 md:grid-cols-2">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="space-y-2">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-10 w-full" />
          </div>
        ))}
      </div>
      <Skeleton className="h-28 w-full" />
      <div className="flex justify-end gap-3">
        <Skeleton className="h-10 w-24" />
        <Skeleton className="h-10 w-36" />
      </div>
    </div>
  );
}

function TitleSkeleton() {
  return (
    <div className="space-y-3">
      <Skeleton className="h-4 w-40" />
      <Skeleton className="h-8 w-72" />
    </div>
  );
}

/** Catálogo mientras el navegador lee la sesión o llegan los datos. */
export function CatalogSkeleton() {
  return (
    <div role="status" aria-label="Cargando catálogo" className="space-y-6">
      <TitleSkeleton />
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-[1.3fr_1fr_1fr] sm:gap-3">
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="space-y-3 rounded-xl border border-line bg-surface p-3 shadow-panel sm:px-5 sm:py-4">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-8 w-14" />
          </div>
        ))}
      </div>
      <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-panel">
        <div className="border-b border-line px-3 py-3 sm:px-4">
          <Skeleton className="h-10 w-full max-w-sm" />
        </div>
        <TableSkeleton />
      </div>
    </div>
  );
}

/** Formulario de producto mientras el navegador lee la sesión. */
export function EditorSkeleton() {
  return (
    <div className="space-y-6">
      <TitleSkeleton />
      <FormSkeleton />
    </div>
  );
}
