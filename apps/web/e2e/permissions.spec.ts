import type { ApiProduct, E2eApi } from './support/api-client';
import { apiAs, expect, STORAGE_STATE, test, waitForCatalog } from './support/fixtures';
import { E2E_MARKER, removeTestProducts, TEST_UPC } from './support/test-data';

/**
 * HU-04: el manager consulta pero no ve ni puede usar crear, editar ni eliminar. Los
 * intentos de escritura van contra un producto de prueba, nunca contra datos originales.
 */

test.use({ storageState: STORAGE_STATE.manager });

let admin: E2eApi;
let manager: E2eApi;
let guarded: ApiProduct;

test.beforeAll(async () => {
  admin = await apiAs('admin');
  manager = await apiAs('manager');
  await removeTestProducts(admin);
  const [category] = await admin.listCategories();
  const [subcategory] = await admin.listSubcategories(category.code);
  guarded = await admin.createProduct({
    upcCode: TEST_UPC.guarded,
    upcDescription: `${E2E_MARKER} Producto protegido`,
    categoryCode: category.code,
    subCategoryCode: subcategory.code,
  });
});

test.afterAll(async () => {
  await removeTestProducts(admin);
});

test('el catálogo no muestra crear, editar ni eliminar (HU-04 #3)', async ({ page }) => {
  await page.goto('/products');
  await waitForCatalog(page);

  await expect(page.getByText('Acceso de solo lectura')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Nuevo producto' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: /^Editar el producto / })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Eliminar el producto / })).toHaveCount(0);
  await expect(page.getByRole('link', { name: /^Ver el producto / }).first()).toBeVisible();
});

test('el detalle se consulta sin acciones de escritura (HU-04 #2)', async ({ page }) => {
  await page.goto(`/products/${guarded.id}`);
  await expect(page.getByRole('heading', { name: guarded.upcDescription! })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Editar', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Eliminar', exact: true })).toHaveCount(0);
});

test('abrir la creación o la edición por URL muestra "Acceso restringido"', async ({ page }) => {
  for (const path of ['/products/new', `/products/${guarded.id}/edit`]) {
    await page.goto(path);
    await expect(page.getByRole('heading', { name: 'Acceso restringido' })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Crear producto|^Guardar cambios/ })).toHaveCount(0);
  }
});

test('la API responde 403 a las escrituras del manager (HU-04 #4)', async () => {
  const body = {
    upcCode: guarded.upcCode,
    upcDescription: `${E2E_MARKER} Cambio no permitido`,
    categoryCode: guarded.categoryCode,
    subCategoryCode: guarded.subCategoryCode,
  };
  const attempts = [
    await manager.request('POST', '/products', { ...body, upcCode: TEST_UPC.rejected }),
    await manager.request('PUT', `/products/${guarded.id}`, body),
    await manager.request('PATCH', `/products/${guarded.id}`, body),
    await manager.request('DELETE', `/products/${guarded.id}`),
    await manager.request('GET', `/products/${guarded.id}/delete`),
  ];

  for (const attempt of attempts) {
    expect(attempt.status).toBe(403);
    expect(attempt.body).toMatchObject({ message: 'Tu rol no permite crear, editar ni eliminar productos' });
  }
  expect((await admin.getProduct(guarded.id)).body).toEqual(guarded);
  expect(await admin.findByUpc(TEST_UPC.rejected)).toBeUndefined();
});
