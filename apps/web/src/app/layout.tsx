import type { Metadata } from 'next';
import localFont from 'next/font/local';
import { ThemeScript } from '@/components/theme-script';
import { Toaster } from '@/components/toaster';
import './globals.css';

// IBM Plex (SIL OFL 1.1, ver fonts/LICENSE.txt): archivos oficiales de IBM sin modificar,
// subconjunto Latin-1. Solo los pesos que usa la interfaz: 400, 500 y 600; Mono 400 y 500.
const plexSans = localFont({
  src: [
    { path: './fonts/IBMPlexSans-Regular-Latin1.woff2', weight: '400', style: 'normal' },
    { path: './fonts/IBMPlexSans-Medium-Latin1.woff2', weight: '500', style: 'normal' },
    { path: './fonts/IBMPlexSans-SemiBold-Latin1.woff2', weight: '600', style: 'normal' },
  ],
  variable: '--font-plex-sans',
  display: 'swap',
});

const plexMono = localFont({
  src: [
    { path: './fonts/IBMPlexMono-Regular-Latin1.woff2', weight: '400', style: 'normal' },
    { path: './fonts/IBMPlexMono-Medium-Latin1.woff2', weight: '500', style: 'normal' },
  ],
  variable: '--font-plex-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'Catálogo de Productos UPC',
    template: '%s · Catálogo UPC',
  },
  description: 'Consulta y gestión del catálogo de productos UPC.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    // El script de <head> añade .dark a <html> antes de hidratar; de ahí suppressHydrationWarning.
    <html lang="es" className={`h-full ${plexSans.variable} ${plexMono.variable}`} suppressHydrationWarning>
      <head>
        <ThemeScript />
      </head>
      <body className="min-h-full bg-canvas font-sans text-fg antialiased">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
