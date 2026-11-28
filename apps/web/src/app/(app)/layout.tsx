import type { ReactNode } from 'react';
import { AppShell } from '@/components/app-shell';

/** Vistas privadas: requieren sesión (HU-03). */
export default function PrivateLayout({ children }: { children: ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
