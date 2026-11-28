'use client';

import { useParams, useRouter } from 'next/navigation';
import { CatalogView } from './catalog-view';
import { ProductDetail } from './product-detail';
import { ProductEditor } from './product-editor';
import { SessionBoundary } from './session-context';
import { CatalogSkeleton, EditorSkeleton, PageSkeleton } from './skeletons';

/*
 * Vistas privadas. Next.js 16 conserva el estado de las rutas visitadas (Activity): con
 * bfcacheId como key, una navegación nueva (push o replace) parte de un estado limpio y
 * atrás/adelante restaura el anterior.
 */

export function CatalogRoute() {
  const { bfcacheId } = useRouter();
  return (
    <SessionBoundary fallback={<CatalogSkeleton />}>
      <CatalogView key={bfcacheId} />
    </SessionBoundary>
  );
}

export function NewProductRoute() {
  const { bfcacheId } = useRouter();
  return (
    <SessionBoundary fallback={<EditorSkeleton />}>
      <ProductEditor key={bfcacheId} productId={null} />
    </SessionBoundary>
  );
}

export function ProductDetailRoute() {
  const { bfcacheId } = useRouter();
  const { id } = useParams<{ id: string }>();
  return (
    <SessionBoundary fallback={<PageSkeleton />}>
      <ProductDetail key={bfcacheId} productId={id} />
    </SessionBoundary>
  );
}

export function EditProductRoute() {
  const { bfcacheId } = useRouter();
  const { id } = useParams<{ id: string }>();
  return (
    <SessionBoundary fallback={<EditorSkeleton />}>
      <ProductEditor key={bfcacheId} productId={id} />
    </SessionBoundary>
  );
}
