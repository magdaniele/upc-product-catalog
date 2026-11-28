import { ButtonLink } from '@/components/ui';

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 text-center">
      <p className="font-mono text-sm font-medium text-accent">404</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-fg-strong">Página no encontrada</h1>
      <p className="mt-2 text-sm text-fg-muted">La dirección que abriste no existe en el catálogo.</p>
      <ButtonLink href="/products" className="mt-6">
        Ir al catálogo
      </ButtonLink>
    </main>
  );
}
