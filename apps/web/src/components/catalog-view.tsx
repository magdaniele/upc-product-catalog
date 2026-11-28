'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { listCategoryTree, listProducts } from '@/lib/api';
import { clearHighlightedProduct, peekHighlightedProduct, showToast } from '@/lib/feedback';
import { formatCount, formatDate, normalizeText } from '@/lib/format';
import type { Product } from '@/lib/types';
import type { Resource } from '@/lib/use-api-resource';
import { useApiResource } from '@/lib/use-api-resource';
import { DeleteProductDialog, type DeleteOutcome } from './delete-product-dialog';
import { ChevronLeftIcon, ChevronRightIcon, PackageIcon, PlusIcon, RefreshIcon, SearchIcon, XIcon } from './icons';
import { ProductTable } from './product-table';
import { canManageProducts, useSession } from './session-context';
import { TableSkeleton } from './skeletons';
import { StatTile } from './stat-tile';
import { Alert, Button, ButtonLink, cx, EmptyState, ErrorPanel, PageHeader } from './ui';

const PAGE_SIZE = 20;

function tileStatus<T>(resource: Resource<T>): 'loading' | 'ready' | 'error' {
  return resource.status === 'success' ? 'ready' : resource.status;
}

/** Pantalla de productos: contadores, búsqueda, filtro por categoría y tabla (HU-02, HU-04). */
export function CatalogView() {
  const session = useSession();
  const canManage = canManageProducts(session);
  const products = useApiResource(listProducts);
  const categories = useApiResource(listCategoryTree);

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const [page, setPage] = useState<number | null>(null);
  // Producto recién guardado: el listado abre en su página y lo resalta (HU-02 #7).
  const [focusId, setFocusId] = useState<string | null>(peekHighlightedProduct);
  const [toDelete, setToDelete] = useState<Product | null>(null);

  useEffect(() => clearHighlightedProduct(), []);

  const all = products.status === 'success' ? products.data : [];
  const search = normalizeText(query.trim());
  const compactSearch = search.replace(/\s+/g, '');
  const visible = all.filter(
    (product) =>
      (category === null || product.categoryCode === category) &&
      (search === '' ||
        product.upcCode.includes(compactSearch) ||
        normalizeText(product.upcDescription ?? '').includes(search)),
  );

  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const focusIndex = focusId === null ? -1 : visible.findIndex((product) => product.id === focusId);
  const currentPage = Math.min(
    page ?? (focusIndex >= 0 ? Math.floor(focusIndex / PAGE_SIZE) + 1 : 1),
    pageCount,
  );
  const firstIndex = (currentPage - 1) * PAGE_SIZE;
  const pageItems = visible.slice(firstIndex, firstIndex + PAGE_SIZE);

  const countByCategory = new Map<string, number>();
  for (const product of all) {
    countByCategory.set(product.categoryCode, (countByCategory.get(product.categoryCode) ?? 0) + 1);
  }
  const categoryCodes =
    categories.status === 'success'
      ? categories.data.map((item) => item.code)
      : [...countByCategory.keys()].sort();
  const lastChange = all.reduce<string | null>(
    (latest, product) => (latest === null || product.updatedDate > latest ? product.updatedDate : latest),
    null,
  );
  const subcategoryCount =
    categories.status === 'success'
      ? categories.data.reduce((total, item) => total + item.subcategories.length, 0)
      : null;
  const refreshing =
    (products.status === 'success' && products.refreshing) ||
    (categories.status === 'success' && categories.refreshing);

  function changeQuery(value: string) {
    setQuery(value);
    setPage(null);
    setFocusId(null);
  }

  function changeCategory(code: string | null) {
    setCategory(code);
    setPage(null);
    setFocusId(null);
  }

  function goToPage(next: number) {
    setPage(next);
    setFocusId(null);
    const results = document.getElementById('catalog-results');
    if (results && results.getBoundingClientRect().top < 0) {
      results.scrollIntoView({ block: 'start' });
    }
  }

  function refresh() {
    products.reload();
    categories.reload();
  }

  function handleDeleteDone(product: Product, outcome: DeleteOutcome) {
    setToDelete(null);
    products.update((list) => list.filter((item) => item.id !== product.id));
    if (outcome === 'deleted') {
      showToast('success', `Producto ${product.upcCode} eliminado del catálogo.`);
    } else {
      showToast('error', `El producto ${product.upcCode} ya no existe (404); se quitó del listado.`);
    }
  }

  let content: ReactNode;
  if (products.status === 'loading') {
    content = <TableSkeleton />;
  } else if (products.status === 'error') {
    content = (
      <div className="p-4">
        <ErrorPanel error={products.error} onRetry={products.reload} title="No se pudo cargar el catálogo" />
      </div>
    );
  } else if (all.length === 0) {
    content = (
      <EmptyState
        icon={<PackageIcon className="size-6" />}
        title="Aún no hay productos en el catálogo"
        description={
          canManage
            ? 'Registra el primero o ejecuta la carga inicial con pnpm catalog:load.'
            : 'Cuando un administrador registre productos, aparecerán aquí.'
        }
        action={
          canManage && (
            <ButtonLink href="/products/new" icon={<PlusIcon />}>
              Nuevo producto
            </ButtonLink>
          )
        }
      />
    );
  } else if (visible.length === 0) {
    content = (
      <EmptyState
        icon={<SearchIcon className="size-6" />}
        title="Sin resultados"
        description={
          search
            ? `Ningún producto coincide con “${query.trim()}”${category ? ` en la categoría ${category}` : ''}.`
            : `No hay productos en la categoría ${category}.`
        }
        action={
          <Button
            variant="secondary"
            onClick={() => {
              changeQuery('');
              changeCategory(null);
            }}
          >
            Limpiar filtros
          </Button>
        }
      />
    );
  } else {
    content = (
      <>
        <div aria-busy={products.refreshing} className={cx('transition-opacity', products.refreshing && 'opacity-60')}>
          <ProductTable
            products={pageItems}
            canManage={canManage}
            highlightId={focusId}
            onDelete={setToDelete}
          />
        </div>
        <Pagination
          page={currentPage}
          pageCount={pageCount}
          from={firstIndex + 1}
          to={firstIndex + pageItems.length}
          total={visible.length}
          onChange={goToPage}
        />
      </>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Productos"
        description="Catálogo de productos identificados por su código UPC de 12 dígitos."
        actions={
          <>
            <Button
              variant="secondary"
              icon={<RefreshIcon className={cx('size-4', refreshing && 'animate-spin')} />}
              onClick={refresh}
              disabled={products.status === 'loading' || refreshing}
            >
              Actualizar
            </Button>
            {canManage && (
              <ButtonLink href="/products/new" icon={<PlusIcon />}>
                Nuevo producto
              </ButtonLink>
            )}
          </>
        }
      />

      {!canManage && (
        <Alert tone="info" title="Acceso de solo lectura">
          Con el rol manager puedes consultar el catálogo y el detalle de cada producto. Crear, editar y eliminar está
          reservado al rol admin.
        </Alert>
      )}

      {/* El total de productos pesa más: primera columna más ancha desde sm. */}
      <section aria-label="Resumen del catálogo" className="grid grid-cols-3 gap-2 sm:grid-cols-[1.3fr_1fr_1fr] sm:gap-3">
        <StatTile
          label="Productos"
          status={tileStatus(products)}
          value={products.status === 'success' ? all.length : null}
          hint={lastChange ? `Último cambio: ${formatDate(lastChange)}` : 'Sin productos registrados'}
        />
        <StatTile
          label="Categorías"
          status={tileStatus(categories)}
          value={categories.status === 'success' ? categories.data.length : null}
          hint={categories.status === 'success' ? categories.data.map((item) => item.code).join(' · ') : undefined}
        />
        <StatTile
          label="Subcategorías"
          status={tileStatus(categories)}
          value={subcategoryCount}
          hint={
            categories.status === 'success'
              ? `En ${formatCount(categories.data.length)} ${categories.data.length === 1 ? 'categoría' : 'categorías'}`
              : undefined
          }
        />
      </section>

      <section
        id="catalog-results"
        aria-label="Listado de productos"
        className="scroll-mt-24 overflow-hidden rounded-xl border border-line bg-surface shadow-panel"
      >
        <div className="flex flex-col gap-3 border-b border-line px-3 py-3 sm:px-4 lg:flex-row lg:items-center lg:justify-between">
          <SearchBox value={query} onChange={changeQuery} />
          {products.status === 'success' && all.length > 0 && (
            <CategoryFilter
              codes={categoryCodes}
              counts={countByCategory}
              total={all.length}
              selected={category}
              onChange={changeCategory}
            />
          )}
        </div>
        {content}
      </section>

      <DeleteProductDialog
        key={toDelete?.id ?? 'none'}
        product={toDelete}
        onCancel={() => setToDelete(null)}
        onDone={handleDeleteDone}
      />
    </div>
  );
}

function SearchBox({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <div className="relative w-full lg:max-w-sm">
      <label htmlFor="catalog-search" className="sr-only">
        Buscar por UPC o descripción
      </label>
      <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-subtle" />
      <input
        id="catalog-search"
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Buscar por UPC o descripción"
        autoComplete="off"
        spellCheck={false}
        className="block h-10 w-full rounded-lg border border-control bg-canvas pr-9 pl-9 text-sm text-fg-strong transition placeholder:text-fg-subtle focus:border-accent focus:ring-3 focus:ring-accent/25 focus:outline-none [&::-webkit-search-cancel-button]:appearance-none"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Limpiar búsqueda"
          className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1 text-fg-subtle hover:bg-overlay hover:text-fg-strong focus-visible:outline-2 focus-visible:outline-accent"
        >
          <XIcon />
        </button>
      )}
    </div>
  );
}

function CategoryFilter({
  codes,
  counts,
  total,
  selected,
  onChange,
}: {
  codes: readonly string[];
  counts: ReadonlyMap<string, number>;
  total: number;
  selected: string | null;
  onChange: (code: string | null) => void;
}) {
  return (
    // Control segmentado; en pantallas estrechas se desplaza dentro de su propia fila.
    <div className="-mx-1 overflow-x-auto px-1 py-1">
      <div
        role="group"
        aria-label="Filtrar por categoría"
        className="flex w-max gap-0.5 rounded-lg border border-line bg-canvas p-0.5"
      >
        <FilterChip label="Todas" count={total} active={selected === null} onClick={() => onChange(null)} />
        {codes.map((code) => (
          <FilterChip
            key={code}
            label={code}
            count={counts.get(code) ?? 0}
            active={selected === code}
            onClick={() => onChange(code)}
          />
        ))}
      </div>
    </div>
  );
}

function FilterChip({
  label,
  count,
  active,
  onClick,
}: {
  label: string;
  count: number;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={`${label}: ${formatCount(count)} ${count === 1 ? 'producto' : 'productos'}`}
      onClick={onClick}
      className={cx(
        'inline-flex h-8 shrink-0 items-center gap-2 rounded-md border px-2.5 text-sm font-medium outline-accent transition-colors focus-visible:outline-2 focus-visible:outline-offset-2',
        active ? 'border-accent-line bg-accent-soft text-accent' : 'border-transparent text-fg-muted hover:bg-raised hover:text-fg',
      )}
    >
      {label}
      <span className={cx('font-mono text-xs tabular-nums', active ? 'text-accent' : 'text-fg-subtle')}>
        {formatCount(count)}
      </span>
    </button>
  );
}

function Pagination({
  page,
  pageCount,
  from,
  to,
  total,
  onChange,
}: {
  page: number;
  pageCount: number;
  from: number;
  to: number;
  total: number;
  onChange: (page: number) => void;
}) {
  return (
    <nav
      aria-label="Paginación del catálogo"
      className="flex flex-col gap-3 border-t border-line px-4 py-3 text-sm text-fg-muted sm:flex-row sm:items-center sm:justify-between"
    >
      <p>
        Mostrando{' '}
        <span className="font-medium text-fg-strong tabular-nums">
          {from}–{to}
        </span>{' '}
        de <span className="font-medium text-fg-strong tabular-nums">{formatCount(total)}</span>{' '}
        {total === 1 ? 'producto' : 'productos'}
      </p>
      {pageCount > 1 && (
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onChange(page - 1)}
            disabled={page <= 1}
            aria-label="Página anterior"
          >
            <ChevronLeftIcon />
          </Button>
          <span className="min-w-28 text-center tabular-nums">
            Página {page} de {pageCount}
          </span>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onChange(page + 1)}
            disabled={page >= pageCount}
            aria-label="Página siguiente"
          >
            <ChevronRightIcon />
          </Button>
        </div>
      )}
    </nav>
  );
}
