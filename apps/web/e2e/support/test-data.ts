import { createHash } from 'node:crypto';
import type { ApiProduct, E2eApi } from './api-client';

/** Marca de la descripción de los productos que crean las pruebas. */
export const E2E_MARKER = '[E2E]';

/**
 * UPC reservados para las pruebas. La limpieza solo borra productos con uno de estos UPC,
 * sin id de origen del CSV y con la marca [E2E]: los registros originales nunca cumplen
 * las tres condiciones.
 */
export const TEST_UPC = {
  crud: '000000999901',
  race: '000000999902',
  guarded: '000000999903',
  rejected: '000000999904',
} as const;

const RESERVED_UPCS = new Set<string>(Object.values(TEST_UPC));

export function isTestProduct(product: ApiProduct): boolean {
  return (
    RESERVED_UPCS.has(product.upcCode) &&
    product.sourceId === null &&
    (product.upcDescription ?? '').startsWith(E2E_MARKER)
  );
}

/** Borra los productos de prueba que queden; se detiene si un UPC reservado es un dato real. */
export async function removeTestProducts(api: E2eApi): Promise<number> {
  const products = await api.listProducts();
  const foreign = products.filter((product) => RESERVED_UPCS.has(product.upcCode) && !isTestProduct(product));
  if (foreign.length > 0) {
    throw new Error(
      `Los UPC reservados para las pruebas pertenecen a datos reales (${foreign
        .map((product) => product.upcCode)
        .join(', ')}). No se modifica nada: cambia TEST_UPC en e2e/support/test-data.ts.`,
    );
  }
  const leftovers = products.filter(isTestProduct);
  for (const product of leftovers) {
    await api.deleteProduct(product.id);
  }
  return leftovers.length;
}

export interface CatalogFingerprint {
  hash: string;
  products: number;
  categories: number;
  subcategories: number;
}

/** Huella de los datos que expone la API: productos, categorías y subcategorías completos. */
export async function catalogFingerprint(api: E2eApi): Promise<CatalogFingerprint> {
  const products = [...(await api.listProducts())].sort((a, b) => a.id.localeCompare(b.id));
  const categories = await api.listCategories();
  const subcategories = (await Promise.all(categories.map((category) => api.listSubcategories(category.code)))).flat();
  const hash = createHash('sha256').update(JSON.stringify({ products, categories, subcategories })).digest('hex');
  return { hash, products: products.length, categories: categories.length, subcategories: subcategories.length };
}
