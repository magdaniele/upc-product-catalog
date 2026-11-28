import { BarcodeIcon } from './icons';
import { cx } from './ui';

/** Grafito y señal: tesela neutra, barras atenuadas y la línea de escaneo en el acento. */
export function BrandMark() {
  return (
    <span className="relative flex size-7 shrink-0 items-center justify-center rounded-lg bg-raised text-fg-muted ring-1 ring-line-strong">
      <BarcodeIcon className="size-4" />
      <span aria-hidden="true" className="absolute inset-x-1 top-1/2 h-px -translate-y-1/2 bg-accent" />
    </span>
  );
}

/** La sección activa la muestra la navegación de la barra superior, no la marca. */
export function Brand({ className }: { className?: string }) {
  return (
    <span className={cx('flex items-center gap-2.5', className)}>
      <BrandMark />
      <span className="text-sm leading-tight font-semibold text-fg-strong">Catálogo UPC</span>
    </span>
  );
}
