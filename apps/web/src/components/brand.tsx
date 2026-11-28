import { BarcodeIcon } from './icons';
import { cx } from './ui';

export function BrandMark({ inverted = false }: { inverted?: boolean }) {
  return (
    <span
      className={cx(
        'flex size-9 shrink-0 items-center justify-center rounded-lg text-white shadow-sm',
        inverted ? 'bg-white/15 ring-1 ring-white/30' : 'bg-linear-to-br from-indigo-500 to-indigo-700',
      )}
    >
      <BarcodeIcon className="size-5" />
    </span>
  );
}

export function Brand({ inverted = false, className }: { inverted?: boolean; className?: string }) {
  return (
    <span className={cx('flex items-center gap-2.5', className)}>
      <BrandMark inverted={inverted} />
      <span className="leading-tight">
        <span className={cx('block text-sm font-semibold', inverted ? 'text-white' : 'text-slate-900')}>
          Catálogo UPC
        </span>
        <span className={cx('block text-xs', inverted ? 'text-indigo-100' : 'text-slate-500')}>
          Productos
        </span>
      </span>
    </span>
  );
}
