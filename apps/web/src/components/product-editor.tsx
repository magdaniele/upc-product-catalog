'use client';

import { useRouter } from 'next/navigation';
import { useCallback, type ReactNode } from 'react';
import { getProduct, listCategories, listProducts } from '@/lib/api';
import { highlightProduct, showToast } from '@/lib/feedback';
import type { Product } from '@/lib/types';
import { useApiResource } from '@/lib/use-api-resource';
import { ProductForm } from './product-form';
import { AccessDenied, ProductNotFound } from './product-states';
import { canManageProducts, useSession } from './session-context';
import { FormSkeleton } from './skeletons';
import { Alert, ErrorPanel, PageHeader } from './ui';

/** Crear (productId null) o editar un producto. Solo el rol admin (HU-04). */
export function ProductEditor({ productId }: { productId: string | null }) {
  const session = useSession();
  if (!canManageProducts(session)) {
    return (
      <div className="space-y-6">
        <PageHeader
          breadcrumb={[{ label: 'Productos', href: '/products' }, { label: productId ? 'Editar' : 'Nuevo' }]}
          title={productId ? 'Editar producto' : 'Nuevo producto'}
        />
        <AccessDenied />
      </div>
    );
  }
  return <EditorContent productId={productId} username={session.username} />;
}

function EditorContent({ productId, username }: { productId: string | null; username: string }) {
  const router = useRouter();
  const loadProduct = useCallback(
    () => (productId ? getProduct(productId) : Promise.resolve(null)),
    [productId],
  );
  const product = useApiResource(loadProduct);
  const categories = useApiResource(listCategories);
  // HU-02 #5: el Front obtiene el listado completo para avisar de un UPC repetido antes de enviar.
  const catalog = useApiResource(listProducts);

  const original = product.status === 'success' ? product.data : null;

  function handleSaved(saved: Product) {
    highlightProduct(saved.id);
    showToast('success', original ? `Producto ${saved.upcCode} actualizado.` : `Producto ${saved.upcCode} creado.`);
    router.replace('/products');
  }

  let body: ReactNode;
  if (product.status === 'error') {
    body =
      product.error.status === 404 ? (
        <ProductNotFound message={product.error.messages.join(' ')} />
      ) : (
        <ErrorPanel error={product.error} onRetry={product.reload} />
      );
  } else if (categories.status === 'error') {
    body = (
      <ErrorPanel title="No se pudieron cargar las categorías" error={categories.error} onRetry={categories.reload} />
    );
  } else if (product.status === 'loading' || categories.status === 'loading' || catalog.status === 'loading') {
    body = <FormSkeleton />;
  } else {
    const takenUpcs =
      catalog.status === 'success'
        ? new Set(catalog.data.filter((item) => item.id !== original?.id).map((item) => item.upcCode))
        : null;
    body = (
      <>
        {catalog.status === 'error' && (
          <Alert tone="warning" title="No se pudo cargar el listado de productos">
            El aviso inmediato de UPC repetido no está disponible; la API lo validará al guardar.
          </Alert>
        )}
        <ProductForm
          original={original}
          categories={categories.data}
          takenUpcs={takenUpcs}
          username={username}
          cancelHref={original ? `/products/${original.id}` : '/products'}
          onSaved={handleSaved}
        />
      </>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumb={[
          { label: 'Productos', href: '/products' },
          ...(original
            ? [{ label: <span className="font-mono">{original.upcCode}</span>, href: `/products/${original.id}` }]
            : []),
          { label: productId ? 'Editar' : 'Nuevo' },
        ]}
        title={productId ? 'Editar producto' : 'Nuevo producto'}
        description={
          productId
            ? 'Actualiza los datos del producto. El UPC debe seguir siendo único en el catálogo.'
            : 'Registra un producto con su código UPC, su categoría y su subcategoría.'
        }
      />
      {body}
    </div>
  );
}
