import type { ApiCategory, ApiProduct, ApiSubcategory, E2eApi } from './support/api-client';
import { credentials } from './support/env';
import {
  apiAs,
  expect,
  productField,
  recordApiCalls,
  sessionToken,
  STORAGE_STATE,
  test,
  waitForCatalog,
} from './support/fixtures';
import { E2E_MARKER, removeTestProducts, TEST_UPC } from './support/test-data';

/**
 * HU-02: validaciones del formulario, selectores dependientes, UPC duplicado, alta, edición
 * (PATCH y PUT), detalle y borrado con confirmación, contra la API real. Solo se crea,
 * edita y borra el producto de prueba; los datos originales solo se leen.
 */

test.use({ storageState: STORAGE_STATE.admin });
test.describe.configure({ mode: 'serial' });

const UPC = TEST_UPC.crud;
const ISO_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

let api: E2eApi;
let category: ApiCategory;
let subcategories: ApiSubcategory[];
let created: ApiProduct;

test.beforeAll(async () => {
  api = await apiAs('admin');
  await removeTestProducts(api);
  const categories = await api.listCategories();
  category = categories[0];
  subcategories = await api.listSubcategories(category.code);
  expect(subcategories.length, `la categoría ${category.code} necesita dos subcategorías`).toBeGreaterThanOrEqual(2);
});

test.afterAll(async () => {
  await removeTestProducts(api);
});

test('valida el formulario antes de enviar (HU-02 #4)', async ({ page }) => {
  const calls = recordApiCalls(page);
  await page.goto('/products/new');
  await expect(productField(page, 'Subcategoría')).toBeDisabled();

  await page.getByRole('button', { name: 'Crear producto' }).click();
  await expect(page.getByText('El UPC (upcCode) es obligatorio.')).toBeVisible();
  await expect(page.getByText('La categoría (categoryCode) es obligatoria.')).toBeVisible();
  await expect(page.getByText('La subcategoría (subCategoryCode) es obligatoria.')).toBeVisible();
  await expect(productField(page, 'Código UPC')).toBeFocused();

  await productField(page, 'Código UPC').fill('abc12');
  await expect(productField(page, 'Código UPC')).toHaveValue('12');
  await productField(page, 'Código UPC').fill('12345');
  await productField(page, 'Código UPC').blur();
  await expect(page.locator('#upcCode-error')).toHaveText('El UPC debe tener exactamente 12 dígitos numéricos.');

  expect(calls.filter((call) => call.method !== 'GET')).toHaveLength(0);
});

test('avisa de inmediato si el UPC ya existe (HU-02 #5)', async ({ page }) => {
  const [existing] = await api.listProducts();
  await page.goto('/products/new');
  await productField(page, 'Código UPC').fill(existing.upcCode);
  await expect(page.locator('#upcCode-error')).toHaveText(`El UPC ${existing.upcCode} ya existe en el catálogo.`);
});

test('la subcategoría depende de la categoría elegida (HU-02 #6)', async ({ page }) => {
  const categories = await api.listCategories();
  await page.goto('/products/new');
  await expect(productField(page, 'Categoría').locator('option:not([disabled])')).toHaveText(categories.map((c) => c.code));

  for (const current of categories.slice(0, 2)) {
    const expected = await api.listSubcategories(current.code);
    await productField(page, 'Categoría').selectOption(current.code);
    await expect(productField(page, 'Subcategoría')).toBeEnabled();
    await expect(productField(page, 'Subcategoría').locator('option:not([disabled])')).toHaveText(expected.map((s) => s.code));
    await productField(page, 'Subcategoría').selectOption(expected[0].code);
  }

  await productField(page, 'Categoría').selectOption(categories[0].code);
  await expect(productField(page, 'Subcategoría')).toHaveValue('');
});

test('crea el producto con POST y lo muestra resaltado en el listado (HU-02 #7 y #9)', async ({ page }) => {
  const admin = credentials('admin');
  const calls = recordApiCalls(page);
  await page.goto('/products/new');

  await productField(page, 'Código UPC').fill(UPC);
  await productField(page, 'Descripción').fill(`${E2E_MARKER} Producto de prueba`);
  await productField(page, 'Categoría').selectOption(category.code);
  await expect(productField(page, 'Subcategoría')).toBeEnabled();
  await productField(page, 'Subcategoría').selectOption(subcategories[0].code);
  await expect(page.getByRole('region', { name: 'Auditoría' })).toContainText(admin.username);

  const response = page.waitForResponse((r) => r.url().endsWith('/products') && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Crear producto' }).click();
  expect((await response).status()).toBe(201);
  created = (await (await response).json()) as ApiProduct;

  const post = calls.find((call) => call.method === 'POST');
  const token = await sessionToken(page);
  expect(post?.headers.authorization).toBeUndefined();
  expect(post?.headers['x-jwt-secret']).toBeTruthy();
  expect(post?.body).toMatchObject({
    token,
    upcCode: UPC,
    upcDescription: `${E2E_MARKER} Producto de prueba`,
    categoryCode: category.code,
    subCategoryCode: subcategories[0].code,
    addedBy: admin.username,
    modifiedBy: admin.username,
  });
  expect(post?.body?.dateAdded).toMatch(ISO_UTC);
  expect(post?.body?.updatedDate).toMatch(ISO_UTC);

  await expect(page).toHaveURL(/\/products$/);
  await expect(page.getByRole('status').filter({ hasText: `Producto ${UPC} creado.` })).toBeVisible();
  await expect(page.locator('table tbody tr.row-highlight')).toContainText(UPC);
  expect(created).toMatchObject({ upcCode: UPC, sourceId: null, addedBy: admin.username });
});

test('editar solo la descripción usa PATCH y conserva la fecha de alta', async ({ page }) => {
  const calls = recordApiCalls(page);
  await page.goto(`/products/${created.id}/edit`);
  await expect(productField(page, 'Subcategoría')).toHaveValue(subcategories[0].code);
  await expect(page.getByRole('button', { name: 'Guardar cambios' })).toBeDisabled();
  await expect(page.getByText('No hay cambios por guardar.')).toBeVisible();

  await productField(page, 'Descripción').fill(`${E2E_MARKER} Producto de prueba editado`);
  const response = page.waitForResponse((r) => r.url().endsWith(`/products/${created.id}`) && r.request().method() === 'PATCH');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  expect((await response).status()).toBe(200);

  const patch = calls.find((call) => call.method === 'PATCH');
  expect(patch?.body).toMatchObject({ token: await sessionToken(page), dateAdded: created.dateAdded, addedBy: created.addedBy });
  await expect(page.getByRole('status').filter({ hasText: `Producto ${UPC} actualizado.` })).toBeVisible();
  expect((await api.getProduct(created.id)).body).toMatchObject({
    upcDescription: `${E2E_MARKER} Producto de prueba editado`,
    dateAdded: created.dateAdded,
  });
});

test('cambiar la subcategoría usa PUT', async ({ page }) => {
  await page.goto(`/products/${created.id}/edit`);
  await expect(productField(page, 'Subcategoría')).toBeEnabled();
  await productField(page, 'Subcategoría').selectOption(subcategories[1].code);

  const response = page.waitForResponse((r) => r.url().endsWith(`/products/${created.id}`) && r.request().method() === 'PUT');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  expect((await response).status()).toBe(200);
  expect(((await (await response).json()) as ApiProduct).subCategoryCode).toBe(subcategories[1].code);
  await expect(page).toHaveURL(/\/products$/);
});

test('el detalle muestra toda la información (HU-02 #2)', async ({ page }) => {
  const product = (await api.getProduct(created.id)).body;
  await page.goto(`/products/${created.id}`);

  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { level: 1 })).toHaveText(product.upcDescription!);
  for (const text of [
    product.upcCode,
    product.categoryCode,
    product.subCategoryCode,
    product.id,
    product.dateAdded,
    product.updatedDate,
    product.addedBy,
    product.modifiedBy,
  ]) {
    await expect(main).toContainText(text);
  }
  await expect(main.getByRole('link', { name: 'Editar', exact: true })).toBeVisible();
  await expect(main.getByRole('button', { name: 'Eliminar', exact: true })).toBeVisible();
});

test('eliminar pide confirmación y borra con DELETE (HU-02 #8)', async ({ page }) => {
  const calls = recordApiCalls(page);
  await page.goto('/products');
  await waitForCatalog(page);
  await page.getByLabel('Buscar por UPC o descripción').fill(UPC);
  await expect(page.locator('table tbody tr')).toHaveCount(1);

  await page.getByRole('button', { name: `Eliminar el producto ${UPC}` }).click();
  const dialog = page.getByRole('dialog', { name: '¿Eliminar este producto?' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Cancelar' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('table tbody tr')).toHaveCount(1);
  expect(calls.filter((call) => call.method === 'DELETE')).toHaveLength(0);

  await page.getByRole('button', { name: `Eliminar el producto ${UPC}` }).click();
  const response = page.waitForResponse((r) => r.url().endsWith(`/products/${created.id}`) && r.request().method() === 'DELETE');
  await dialog.getByRole('button', { name: 'Eliminar' }).click();
  expect((await response).status()).toBe(200);

  const deletion = calls.find((call) => call.method === 'DELETE');
  expect(deletion?.body).toEqual({ token: await sessionToken(page) });
  await expect(page.getByRole('status').filter({ hasText: `Producto ${UPC} eliminado del catálogo.` })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Sin resultados' })).toBeVisible();
  expect((await api.getProduct(created.id)).status).toBe(404);
});

test('tras borrarlo, el detalle y la edición informan que no existe (HU-02 #3)', async ({ page }) => {
  for (const path of [`/products/${created.id}`, `/products/${created.id}/edit`]) {
    await page.goto(path);
    await expect(page.getByRole('heading', { name: 'Producto no encontrado' })).toBeVisible();
    await expect(page.getByText(`El producto ${created.id} no existe (HTTP 404)`)).toBeVisible();
  }
});
