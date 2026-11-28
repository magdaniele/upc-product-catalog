import type { ApiProduct, E2eApi } from './support/api-client';
import {
  apiAs,
  expect,
  normalize,
  recordApiCalls,
  sessionToken,
  statValues,
  STORAGE_STATE,
  test,
  waitForCatalog,
} from './support/fixtures';

/** HU-02 #1 y HU-04 #1: contadores, tabla, búsqueda, filtros y paginación con datos reales. */

test.use({ storageState: STORAGE_STATE.admin });

let api: E2eApi;
let products: ApiProduct[];

test.beforeAll(async () => {
  api = await apiAs('admin');
  products = await api.listProducts();
});

test.beforeEach(async ({ page }) => {
  await page.goto('/products');
  await waitForCatalog(page);
});

function rows(page: import('@playwright/test').Page) {
  return page.locator('table tbody tr');
}

test('los contadores coinciden con la API', async ({ page }) => {
  const categories = await api.listCategories();
  const subcategories = (await Promise.all(categories.map((category) => api.listSubcategories(category.code)))).flat();

  await expect(statValues(page)).toHaveText([
    String(products.length),
    String(categories.length),
    String(subcategories.length),
  ]);
});

test('la tabla muestra las columnas de HU-02 y pagina de 20 en 20', async ({ page }) => {
  await expect(page.locator('table thead th')).toHaveText([
    'Descripción',
    'UPC',
    'Categoría',
    'Subcategoría',
    'Fecha de alta',
    'Modificación',
    'Acciones',
  ]);
  await expect(rows(page)).toHaveCount(Math.min(20, products.length));
  await expect(page.getByText(`Mostrando 1–20 de ${products.length} productos`)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Página anterior' })).toBeDisabled();

  await page.getByRole('button', { name: 'Página siguiente' }).click();
  await expect(page.getByText(`Mostrando 21–40 de ${products.length} productos`)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Página anterior' })).toBeEnabled();
});

test('las consultas llevan Bearer y X-Jwt-Secret, sin token en el body', async ({ page }) => {
  const calls = recordApiCalls(page);
  await page.reload();
  await waitForCatalog(page);
  const token = await sessionToken(page);

  const reads = calls.filter((call) => call.method === 'GET');
  expect(reads.map((call) => call.path)).toEqual(expect.arrayContaining(['/products', '/categories']));
  for (const call of reads) {
    expect(call.headers.authorization).toBe(`Bearer ${token}`);
    expect(call.headers['x-jwt-secret']).toBeTruthy();
    expect(call.body).toBeNull();
  }
  expect(calls.every((call) => call.method === 'GET')).toBe(true);
});

test('busca por descripción, por fragmento de UPC y sin distinguir tildes', async ({ page }) => {
  const search = page.getByLabel('Buscar por UPC o descripción');
  // Mismo criterio que el catálogo: UPC que contiene el texto o descripción normalizada que lo contiene.
  const matching = (term: string) => {
    const normalized = normalize(term.trim());
    return products.filter(
      (product) =>
        product.upcCode.includes(normalized.replace(/\s+/g, '')) ||
        normalize(product.upcDescription ?? '').includes(normalized),
    );
  };
  const expectTotal = (count: number) =>
    expect(page.getByText(`de ${count} ${count === 1 ? 'producto' : 'productos'}`)).toBeVisible();

  const sample = products.find((product) => /\p{L}{4,}/u.test(product.upcDescription ?? ''));
  expect(sample, 'se necesita un producto con descripción en los datos').toBeTruthy();
  const word = sample!.upcDescription!.match(/\p{L}{4,}/u)![0].toUpperCase();
  await search.fill(word);
  await expectTotal(matching(word).length);
  for (const text of await rows(page).allInnerTexts()) {
    expect(normalize(text)).toContain(normalize(word));
  }

  const fragment = products[0].upcCode.slice(2, 9);
  await search.fill(fragment);
  await expectTotal(matching(fragment).length);
  await expect(rows(page).filter({ hasText: products[0].upcCode })).toHaveCount(1);

  const accented = products.find((product) => /[áéíóúñ]/i.test(product.upcDescription ?? ''));
  if (accented) {
    const withoutAccents = normalize(accented.upcDescription!);
    await search.fill(withoutAccents);
    await expectTotal(matching(withoutAccents).length);
    await expect(rows(page).filter({ hasText: accented.upcCode })).toHaveCount(1);
  }
});

test('sin resultados muestra el estado vacío y "Limpiar filtros" lo restablece', async ({ page }) => {
  await page.getByLabel('Buscar por UPC o descripción').fill('zzzz-sin-coincidencias');
  await expect(page.getByRole('heading', { name: 'Sin resultados' })).toBeVisible();
  await expect(rows(page)).toHaveCount(0);

  await page.getByRole('button', { name: 'Limpiar filtros' }).click();
  await expect(rows(page)).toHaveCount(Math.min(20, products.length));
  await expect(page.getByLabel('Buscar por UPC o descripción')).toHaveValue('');
});

test('filtra por categoría con los conteos reales', async ({ page }) => {
  const [category] = await api.listCategories();
  const expected = products.filter((product) => product.categoryCode === category.code);
  const label = `${category.code}: ${expected.length} ${expected.length === 1 ? 'producto' : 'productos'}`;

  await page.getByRole('button', { name: label }).click();
  await expect(page.getByRole('button', { name: label })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText(`de ${expected.length} ${expected.length === 1 ? 'producto' : 'productos'}`)).toBeVisible();
  for (const text of await rows(page).allInnerTexts()) {
    expect(text).toContain(category.code);
  }

  await page.getByRole('button', { name: /^Todas:/ }).click();
  await expect(page.getByText(`de ${products.length} productos`)).toBeVisible();
});

test('el admin ve las acciones de crear, editar y eliminar', async ({ page }) => {
  await expect(page.getByRole('link', { name: 'Nuevo producto' })).toBeVisible();
  await expect(page.getByRole('link', { name: /^Editar el producto / })).toHaveCount(Math.min(20, products.length));
  await expect(page.getByRole('button', { name: /^Eliminar el producto / })).toHaveCount(Math.min(20, products.length));
  await expect(page.getByText('Acceso de solo lectura')).toHaveCount(0);
});
