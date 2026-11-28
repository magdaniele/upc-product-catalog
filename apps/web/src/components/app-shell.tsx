'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { onUnauthorized } from '@/lib/api';
import { showToast } from '@/lib/feedback';
import { ROLE_LABELS } from '@/lib/format';
import {
  clearSession,
  getSession,
  takeSessionEndReason,
  useStoredSession,
  type Session,
} from '@/lib/session';
import { Brand } from './brand';
import { LogOutIcon } from './icons';
import { SessionContext } from './session-context';
import { Badge, Button, Skeleton } from './ui';

/**
 * Layout de las vistas privadas (HU-03): sin sesión vuelve al login y ante un 401 la cierra.
 * Siempre renderiza la vista hija; cada vista espera la sesión con SessionBoundary.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const session = useStoredSession();
  const router = useRouter();

  useEffect(() => {
    if (session !== null) {
      return;
    }
    const reason = takeSessionEndReason();
    const current = `${window.location.pathname}${window.location.search}`;
    router.replace(reason === 'logout' ? '/login' : `/login?next=${encodeURIComponent(current)}`);
  }, [session, router]);

  useEffect(
    () =>
      onUnauthorized(() => {
        if (!getSession()) {
          return;
        }
        showToast('error', 'Tu sesión no es válida o expiró. Inicia sesión de nuevo.');
        clearSession('invalid');
      }),
    [],
  );

  return (
    <SessionContext value={session ?? null}>
      <div className="flex min-h-dvh flex-col">
        <AppHeader session={session ?? null} />
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </SessionContext>
  );
}

function AppHeader({ session }: { session: Session | null }) {
  function logout() {
    clearSession('logout');
    showToast('info', 'Cerraste sesión.');
  }

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          href="/products"
          className="rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-600"
        >
          <Brand />
        </Link>
        {session ? (
          <div className="flex min-w-0 items-center gap-3">
            <div className="hidden min-w-0 text-right sm:block">
              <p className="truncate text-sm font-medium text-slate-900">{session.username}</p>
              <p className="text-xs text-slate-500">{session.role === 'admin' ? 'Acceso completo' : 'Solo lectura'}</p>
            </div>
            <Badge tone={session.role === 'admin' ? 'indigo' : 'amber'}>{ROLE_LABELS[session.role]}</Badge>
            <Button variant="secondary" size="sm" icon={<LogOutIcon />} onClick={logout} aria-label="Cerrar sesión">
              <span className="hidden sm:inline">Cerrar sesión</span>
            </Button>
          </div>
        ) : (
          <Skeleton className="h-8 w-40" />
        )}
      </div>
    </header>
  );
}
