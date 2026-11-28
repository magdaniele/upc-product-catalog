'use client';

import { useSyncExternalStore } from 'react';
import { THEME_SCRIPT } from '@/lib/theme';

function subscribe(): () => void {
  return () => {};
}

/**
 * Script de <head> que aplica el tema antes del primer pintado. Solo está en el HTML del
 * servidor y durante la hidratación: React nunca lo crea en el cliente (no se ejecutaría y
 * React 19 lo avisa con un error de consola), por ejemplo al remontar el layout en desarrollo.
 */
export function ThemeScript() {
  const serverRendered = useSyncExternalStore(
    subscribe,
    () => false,
    () => true,
  );
  return serverRendered ? <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} /> : null;
}
