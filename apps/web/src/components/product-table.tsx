import Link from 'next/link';
import { formatDate, formatDateTime, formatTime } from '@/lib/format';
import type { Product } from '@/lib/types';
import { EyeIcon, PencilIcon, TrashIcon } from './icons';
import { Badge, cx, IconButton, IconLink } from './ui';

interface ProductTableProps {
  products: readonly Product[];
  canManage: boolean;
  /** Producto recién creado o editado: se resalta y se desplaza a la vista. */
  highlightId: string | null;
  onDelete: (product: Product) => void;
}

function revealRow(node: HTMLElement | null) {
  node?.scrollIntoView({ block: 'nearest' });
}

/** HU-02 #1 y HU-04 #1: descripción, UPC, categoría, subcategoría y fechas de alta y modificación. */
export function ProductTable({ products, canManage, highlightId, onDelete }: ProductTableProps) {
  return (
    <>
      <div className="hidden lg:block">
        <table className="w-full table-fixed text-sm">
          <caption className="sr-only">Productos del catálogo</caption>
          {/* Anchos fijos: las columnas no cambian de tamaño al pasar de página o filtrar. */}
          <colgroup>
            <col />
            <col className="w-36" />
            <col className="w-24" />
            <col className="w-28" />
            <col className="w-36" />
            <col className="w-36" />
            <col className={canManage ? 'w-36' : 'w-16'} />
          </colgroup>
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-left text-xs font-medium tracking-wide text-slate-500 uppercase">
              <th scope="col" className="px-4 py-3 font-medium">
                Descripción
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                UPC
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Categoría
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Subcategoría
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Fecha de alta
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Modificación
              </th>
              <th scope="col" className="px-4 py-3">
                <span className="sr-only">Acciones</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {products.map((product) => {
              const highlighted = product.id === highlightId;
              return (
                <tr
                  key={product.id}
                  ref={highlighted ? revealRow : undefined}
                  className={cx('transition-colors hover:bg-slate-50/80', highlighted && 'row-highlight scroll-mt-24')}
                >
                  <td className="px-4 py-3 break-words">
                    <DescriptionLink product={product} />
                  </td>
                  <td className="px-4 py-3 font-mono whitespace-nowrap text-slate-700 tabular-nums">
                    {product.upcCode}
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone="indigo">{product.categoryCode}</Badge>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-slate-600">{product.subCategoryCode}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <DateCell iso={product.dateAdded} />
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <DateCell iso={product.updatedDate} />
                  </td>
                  <td className="px-4 py-3">
                    <RowActions product={product} canManage={canManage} onDelete={onDelete} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <ul className="divide-y divide-slate-100 lg:hidden" aria-label="Productos del catálogo">
        {products.map((product) => {
          const highlighted = product.id === highlightId;
          return (
            <li
              key={product.id}
              ref={highlighted ? revealRow : undefined}
              className={cx('px-4 py-4', highlighted && 'row-highlight scroll-mt-24')}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <DescriptionLink product={product} />
                  <p className="mt-0.5 font-mono text-sm text-slate-500 tabular-nums">{product.upcCode}</p>
                </div>
                <RowActions product={product} canManage={canManage} onDelete={onDelete} />
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-slate-500">
                <span className="flex gap-1.5">
                  <Badge tone="indigo">{product.categoryCode}</Badge>
                  <Badge>{product.subCategoryCode}</Badge>
                </span>
                <span>
                  Alta{' '}
                  <time dateTime={product.dateAdded} title={formatDateTime(product.dateAdded)}>
                    {formatDate(product.dateAdded)}
                  </time>
                </span>
                <span>
                  Modificación{' '}
                  <time dateTime={product.updatedDate} title={formatDateTime(product.updatedDate)}>
                    {formatDate(product.updatedDate)}
                  </time>
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function DescriptionLink({ product }: { product: Product }) {
  return (
    <Link
      href={`/products/${product.id}`}
      prefetch={false}
      className="rounded font-medium text-slate-900 underline-offset-4 hover:text-indigo-600 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
    >
      {product.upcDescription ?? <span className="font-normal text-slate-400 italic">Sin descripción</span>}
    </Link>
  );
}

function DateCell({ iso }: { iso: string }) {
  return (
    <time dateTime={iso} title={formatDateTime(iso)} className="block leading-tight">
      <span className="block text-slate-700">{formatDate(iso)}</span>
      <span className="block text-xs text-slate-400 tabular-nums">{formatTime(iso)}</span>
    </time>
  );
}

function RowActions({
  product,
  canManage,
  onDelete,
}: {
  product: Product;
  canManage: boolean;
  onDelete: (product: Product) => void;
}) {
  return (
    <div className="flex items-center justify-end gap-1">
      <IconLink href={`/products/${product.id}`} prefetch={false} label={`Ver el producto ${product.upcCode}`}>
        <EyeIcon />
      </IconLink>
      {canManage && (
        <>
          <IconLink
            href={`/products/${product.id}/edit`}
            prefetch={false}
            label={`Editar el producto ${product.upcCode}`}
          >
            <PencilIcon />
          </IconLink>
          <IconButton tone="danger" label={`Eliminar el producto ${product.upcCode}`} onClick={() => onDelete(product)}>
            <TrashIcon />
          </IconButton>
        </>
      )}
    </div>
  );
}
