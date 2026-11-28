import type { Metadata } from 'next';
import { Brand } from '@/components/brand';
import { CheckCircleIcon } from '@/components/icons';
import { LoginRoute } from '@/components/login-form';

export const metadata: Metadata = {
  title: 'Iniciar sesión',
};

const HIGHLIGHTS = [
  'Búsqueda por código UPC o descripción',
  'Categorías y subcategorías validadas',
  'Permisos por rol: administrador y manager',
];

// Código de barras decorativo del panel: ancho de cada barra y separación fija.
const BARS = [3, 1, 2, 1, 4, 1, 1, 3, 2, 1, 1, 2, 3, 1, 2, 4, 1, 1, 2, 1, 3, 1, 1, 2, 2, 1, 4, 1, 2, 1].reduce<
  { x: number; width: number }[]
>((bars, units) => {
  const previous = bars.at(-1);
  return [...bars, { x: previous ? previous.x + previous.width + 6 : 0, width: units * 4 }];
}, []);
const BARCODE_WIDTH = (BARS.at(-1)?.x ?? 0) + (BARS.at(-1)?.width ?? 0);

function BarcodeArt() {
  return (
    <svg
      viewBox={`0 0 ${BARCODE_WIDTH} 120`}
      aria-hidden="true"
      className="pointer-events-none absolute -right-10 bottom-10 w-[28rem] fill-white opacity-[0.07]"
    >
      {BARS.map((bar) => (
        <rect key={bar.x} x={bar.x} y={0} width={bar.width} height={120} rx={1} />
      ))}
    </svg>
  );
}

export default function LoginPage() {
  return (
    <main className="grid min-h-dvh lg:grid-cols-2">
      <section className="relative hidden overflow-hidden bg-linear-to-br from-indigo-600 via-indigo-700 to-indigo-900 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <BarcodeArt />
        <Brand inverted />
        <div className="relative max-w-md">
          <h1 className="text-3xl font-semibold tracking-tight text-balance">Catálogo de Productos UPC</h1>
          <p className="mt-4 text-base leading-relaxed text-indigo-100">
            Consulta, registra y mantén al día los productos del catálogo, identificados por su código UPC de 12
            dígitos.
          </p>
          <ul className="mt-8 space-y-3 text-sm text-indigo-50">
            {HIGHLIGHTS.map((item) => (
              <li key={item} className="flex items-center gap-3">
                <CheckCircleIcon className="size-5 shrink-0 text-indigo-200" />
                {item}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-indigo-200">NestJS · Next.js · PostgreSQL</p>
      </section>

      <section className="flex items-center justify-center px-4 py-12 sm:px-6">
        <div className="w-full max-w-sm">
          <Brand className="mb-10 lg:hidden" />
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Iniciar sesión</h2>
          <p className="mt-2 mb-8 text-sm text-slate-600">Ingresa con tu correo y tu contraseña.</p>
          <LoginRoute />
        </div>
      </section>
    </main>
  );
}
