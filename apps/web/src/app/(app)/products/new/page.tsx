import type { Metadata } from 'next';
import { NewProductRoute } from '@/components/product-routes';

export const metadata: Metadata = {
  title: 'Nuevo producto',
};

export default function NewProductPage() {
  return <NewProductRoute />;
}
