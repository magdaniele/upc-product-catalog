import { useCallback, useEffect, useState } from 'react';
import { type ApiError, toApiError } from './api';

export type Resource<T> =
  | { status: 'loading' }
  | { status: 'success'; data: T; refreshing: boolean }
  | { status: 'error'; error: ApiError };

interface Settled<T> {
  load: () => Promise<T>;
  attempt: number;
  result: { ok: true; data: T } | { ok: false; error: ApiError };
}

/**
 * Carga datos de la API en el navegador. `load` debe ser estable (una función del módulo
 * o un useCallback). Al recargar la misma fuente conserva los datos en pantalla
 * (refreshing) en lugar de volver al estado de carga.
 */
export function useApiResource<T>(load: () => Promise<T>) {
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<Settled<T> | null>(null);

  useEffect(() => {
    let active = true;
    load().then(
      (data) => {
        if (active) {
          setSettled({ load, attempt, result: { ok: true, data } });
        }
      },
      (error: unknown) => {
        if (active) {
          setSettled({ load, attempt, result: { ok: false, error: toApiError(error) } });
        }
      },
    );
    return () => {
      active = false;
    };
  }, [load, attempt]);

  const reload = useCallback(() => setAttempt((value) => value + 1), []);

  /** Ajusta los datos en memoria sin volver a pedirlos (p. ej. tras eliminar). */
  const update = useCallback((change: (data: T) => T) => {
    setSettled((previous) =>
      previous?.result.ok
        ? { ...previous, result: { ok: true, data: change(previous.result.data) } }
        : previous,
    );
  }, []);

  let resource: Resource<T> = { status: 'loading' };
  if (settled && settled.load === load) {
    const current = settled.attempt === attempt;
    if (settled.result.ok) {
      resource = { status: 'success', data: settled.result.data, refreshing: !current };
    } else if (current) {
      resource = { status: 'error', error: settled.result.error };
    }
  }
  return { ...resource, reload, update };
}
