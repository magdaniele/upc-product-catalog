'use client';

import { useSyncExternalStore } from 'react';
import { getTheme, setTheme, subscribeTheme, type Theme } from '@/lib/theme';
import { MoonIcon, SunIcon } from './icons';
import { cx } from './ui';

function getServerTheme(): undefined {
  return undefined;
}

/**
 * Alterna entre el tema claro y el oscuro. El icono lo decide la clase .dark, así que es el
 * correcto desde el primer pintado; aria-pressed refleja el tema aplicado en cuanto hidrata.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const theme = useSyncExternalStore<Theme | undefined>(subscribeTheme, getTheme, getServerTheme);
  const dark = theme === 'dark';
  return (
    <button
      type="button"
      aria-label="Tema oscuro"
      title="Tema oscuro"
      aria-pressed={theme === undefined ? undefined : dark}
      onClick={() => setTheme(dark ? 'light' : 'dark')}
      className={cx(
        'inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-fg-muted transition-colors hover:bg-raised hover:text-fg-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
        className,
      )}
    >
      {/* Luna en el tema claro (pasar a oscuro) y sol en el oscuro (volver al claro). */}
      <MoonIcon className="size-4 dark:hidden" />
      <SunIcon className="hidden size-4 dark:block" />
    </button>
  );
}
