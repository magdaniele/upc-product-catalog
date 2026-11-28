'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useState, type ReactNode } from 'react';
import { getProduct } from '@/lib/api';
import { showToast } from '@/lib/feedback';
import { formatDateTime } from '@/lib/format';
import type { Product } from '@/lib/types';
import { useApiResource } from '@/lib/use-api-resource';
import { DeleteProductDialog, type DeleteOutcome } from './delete-product-dialog';
import { PencilIcon, TrashIcon } from './icons';
import { ProductNotFound } from './product-states';
import { canManageProducts, useSession } from './session-context';
import { PageSkeleton } from './skeletons';
import { Badge, Button, ButtonLink, Card, ErrorPanel, PageHeader } from './ui';

/** HU-02 #2 y HU-04 #2: toda la información del producto. */
export function ProductDetail({ productId }: { productId: string }) {
  const session = useSession();
  const canManage = canManageProducts(session);
  const router = useRouter();
  const loadProduct = useCallback(() => getProduct(productId), [productId]);
  const product = useApiResource(loadProduct);
  const [confirming, setConfirming] = useState(false);

  if (product.status === 'loading') {
    return <PageSkeleton />;
  }
  if (product.status === 'error') {
    if (product.error.status === 404) {
      return <ProductNotFound message={product.error.messages.join(' ')} />;
    }
    return (
      <div className="space-y-6">
        <PageHeader
          breadcrumb={[{ label: 'Productos', href: '/products' }, { label: 'Detalle' }]}
          title="Detalle del producto"
        />
        <ErrorPanel error={product.error} onRetry={product.reload} />
      </div>
    );
  }

  const item = product.data;

  function handleDeleteDone(deleted: Product, outcome: DeleteOutcome) {
    setConfirming(false);
    if (outcome === 'deleted') {
      showToast('success', `Producto ${deleted.upcCode} eliminado del catálogo.`);
    } else {
      showToast('error', `El producto ${deleted.upcCode} ya no existe (404).`);
    }
    router.replace('/products');
  }

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumb={[
          { label: 'Productos', href: '/products' },
          { label: <span className="font-mono">{item.upcCode}</span> },
        ]}
        title={item.upcDescription ?? <span className="text-slate-400 italic">Sin descripción</span>}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-mono">UPC {item.upcCode}</span>
            <Badge tone="indigo">{item.categoryCode}</Badge>
            <Badge>{item.subCategoryCode}</Badge>
          </span>
        }
        actions={
          canManage && (
            <>
              <ButtonLink variant="secondary" href={`/products/${item.id}/edit`} icon={<PencilIcon />}>
                Editar
              </ButtonLink>
              <Button variant="danger" icon={<TrashIcon />} onClick={() => setConfirming(true)}>
                Eliminar
              </Button>
            </>
          )
        }
      />

      <div className="grid gap-6 lg:grid-cols-3 lg:items-start">
        <Card title="Información del producto" className="lg:col-span-2">
          <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
            <Detail label="Código UPC">
              <span className="font-mono text-base tabular-nums">{item.upcCode}</span>
            </Detail>
            <Detail label="Descripción">{item.upcDescription ?? <Muted>Sin descripción</Muted>}</Detail>
            <Detail label="Categoría">{item.categoryCode}</Detail>
            <Detail label="Subcategoría">{item.subCategoryCode}</Detail>
            <Detail label="Identificador">
              <span className="font-mono text-xs break-all">{item.id}</span>
            </Detail>
            <Detail label="Id de origen (CSV)">{item.sourceId ?? <Muted>No aplica</Muted>}</Detail>
          </dl>
        </Card>

        <Card title="Auditoría" description="Fechas en UTC (ISO 8601).">
          <dl className="space-y-5">
            <Detail label="Fecha de alta">
              <DateValue iso={item.dateAdded} />
            </Detail>
            <Detail label="Registrado por">{item.addedBy}</Detail>
            <Detail label="Fecha de modificación">
              <DateValue iso={item.updatedDate} />
            </Detail>
            <Detail label="Modificado por">{item.modifiedBy}</Detail>
          </dl>
        </Card>
      </div>

      <DeleteProductDialog
        key={confirming ? item.id : 'none'}
        product={confirming ? item : null}
        onCancel={() => setConfirming(false)}
        onDone={handleDeleteDone}
      />
    </div>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd className="mt-1 text-sm break-words text-slate-900">{children}</dd>
    </div>
  );
}

function Muted({ children }: { children: ReactNode }) {
  return <span className="text-slate-400 italic">{children}</span>;
}

function DateValue({ iso }: { iso: string }) {
  return (
    <time dateTime={iso}>
      <span className="block">{formatDateTime(iso)}</span>
      <span className="block font-mono text-xs text-slate-500">{iso}</span>
    </time>
  );
}
