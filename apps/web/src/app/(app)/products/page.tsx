import type { Metadata } from 'next';
import { CatalogRoute } from '@/components/product-routes';

export const metadata: Metadata = {
  title: 'Productos',
};

export default function ProductsPage() {
  return <CatalogRoute />;
}
