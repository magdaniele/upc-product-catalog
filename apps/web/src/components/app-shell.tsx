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
import { ThemeToggle } from './theme-toggle';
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
    <header className="sticky top-0 z-30 border-b border-line bg-canvas text-fg">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-4 self-stretch">
          <Link
            href="/products"
            className="rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
          >
            <Brand />
          </Link>
          {/* Única sección de la aplicación: es la actual en todas las vistas privadas. */}
          <nav aria-label="Principal" className="hidden self-stretch border-l border-line pl-4 sm:flex">
            <Link
              href="/products"
              aria-current="true"
              className="flex items-center border-y-2 border-t-transparent border-b-accent px-0.5 text-sm font-medium text-fg-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              Productos
            </Link>
          </nav>
        </div>
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          {session ? (
            <>
              <div className="hidden min-w-0 text-right sm:block">
                <p className="truncate text-sm font-medium text-fg">{session.username}</p>
                <p className="text-xs text-fg-subtle">{session.role === 'admin' ? 'Acceso completo' : 'Solo lectura'}</p>
              </div>
              <Badge>{ROLE_LABELS[session.role]}</Badge>
            </>
          ) : (
            <Skeleton className="h-8 w-40" />
          )}
          <ThemeToggle />
          {session && (
            <>
              <span aria-hidden="true" className="hidden h-5 w-px bg-line sm:block" />
              <Button
                variant="ghost"
                size="sm"
                icon={<LogOutIcon />}
                onClick={logout}
                aria-label="Cerrar sesión"
                className="max-sm:size-9 max-sm:bg-raised max-sm:px-0 max-sm:ring-1 max-sm:ring-line-strong"
              >
                <span className="hidden sm:inline">Cerrar sesión</span>
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
