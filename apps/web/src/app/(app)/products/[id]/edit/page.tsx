import type { Metadata } from 'next';
import { Suspense } from 'react';
import { EditProductRoute } from '@/components/product-routes';
import { EditorSkeleton } from '@/components/skeletons';

export const metadata: Metadata = {
  title: 'Editar producto',
};

// El id solo se conoce al navegar: useParams necesita un límite de Suspense (cacheComponents).
export default function EditProductPage() {
  return (
    <Suspense fallback={<EditorSkeleton />}>
      <EditProductRoute />
    </Suspense>
  );
}
