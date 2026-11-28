import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 text-center">
      <p className="text-sm font-semibold text-indigo-600">404</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">Página no encontrada</h1>
      <p className="mt-2 text-sm text-slate-600">La dirección que abriste no existe en el catálogo.</p>
      <Link
        href="/products"
        className="mt-6 inline-flex h-10 items-center rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white shadow-sm hover:bg-indigo-500"
      >
        Ir al catálogo
      </Link>
    </main>
  );
}
