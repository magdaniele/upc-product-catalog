import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ProductDetailRoute } from '@/components/product-routes';
import { PageSkeleton } from '@/components/skeletons';

export const metadata: Metadata = {
  title: 'Detalle del producto',
};

// El id solo se conoce al navegar: useParams necesita un límite de Suspense (cacheComponents).
export default function ProductDetailPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ProductDetailRoute />
    </Suspense>
  );
}
