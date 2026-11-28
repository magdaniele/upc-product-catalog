import type { Metadata } from 'next';
import { Toaster } from '@/components/toaster';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'Catálogo de Productos UPC',
    template: '%s · Catálogo UPC',
  },
  description: 'Consulta y gestión del catálogo de productos UPC.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="es" className="h-full">
      <body className="min-h-full bg-slate-50 text-slate-900 antialiased">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
