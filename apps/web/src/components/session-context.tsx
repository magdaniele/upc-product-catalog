'use client';

import { createContext, Fragment, use, type ReactNode } from 'react';
import type { Session } from '@/lib/session';

/** Sesión que AppShell lee de localStorage; null en el servidor o si no hay sesión. */
export const SessionContext = createContext<Session | null>(null);

/**
 * Muestra la vista solo con sesión; mientras el navegador la lee (o si no la hay y AppShell
 * está redirigiendo al login) muestra el fallback. Otra sesión parte de un estado limpio.
 */
export function SessionBoundary({ fallback, children }: { fallback: ReactNode; children: ReactNode }) {
  const session = use(SessionContext);
  return session ? <Fragment key={session.token}>{children}</Fragment> : fallback;
}

/** Sesión de las vistas privadas; solo dentro de SessionBoundary. */
export function useSession(): Session {
  const session = use(SessionContext);
  if (!session) {
    throw new Error('useSession debe usarse dentro de SessionBoundary.');
  }
  return session;
}

/** HU-04: admin consulta, crea, edita y elimina; manager solo consulta. */
export function canManageProducts(session: Session): boolean {
  return session.role === 'admin';
}
