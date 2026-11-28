import type { Page, Route } from '@playwright/test';
import type { ApiSubcategory, E2eApi } from './support/api-client';
import { e2eConfig } from './support/env';
import { apiAs, expect, expectHttpError, productField, STORAGE_STATE, test } from './support/fixtures';
import { E2E_MARKER, removeTestProducts, TEST_UPC } from './support/test-data';

/**
 * Errores reales de la API en el formulario. El Front valida antes de enviar, así que para
 * provocar 400, 403 y 500 se altera la petición que sale del navegador; la respuesta es
 * siempre la de la API real (no hay respuestas simuladas). Ninguno de estos envíos escribe.
 */

test.use({ storageState: STORAGE_STATE.admin });

const UPC = TEST_UPC.rejected;

let admin: E2eApi;
let subcategory: ApiSubcategory;
let foreignSubcategory: ApiSubcategory;

test.beforeAll(async () => {
  admin = await apiAs('admin');
  await removeTestProducts(admin);
  const [first, second] = await admin.listCategories();
  [subcategory] = await admin.listSubcategories(first.code);
  [foreignSubcategory] = await admin.listSubcategories(second.code);
});

test.afterAll(async () => {
  await removeTestProducts(admin);
});

test.afterEach(async () => {
  expect(await admin.findByUpc(UPC), 'un envío rechazado no debe crear el producto').toBeUndefined();
});

/** Rellena un producto válido; el Front lo enviaría sin errores. */
async function fillValidProduct(page: Page, upcCode: string = UPC): Promise<void> {
  await page.goto('/products/new');
  await productField(page, 'Código UPC').fill(upcCode);
  await productField(page, 'Descripción').fill(`${E2E_MARKER} Envío rechazado`);
  await productField(page, 'Categoría').selectOption(subcategory.categoryCode);
  await expect(productField(page, 'Subcategoría')).toBeEnabled();
  await productField(page, 'Subcategoría').selectOption(subcategory.code);
}

/** Cambia el cuerpo del POST antes de que llegue a la API real. */
async function alterCreateRequest(page: Page, change: (body: Record<string, unknown>) => Record<string, unknown>) {
  await page.route(`${e2eConfig.apiUrl}/products`, async (route: Route) => {
    const request = route.request();
    if (request.method() !== 'POST') {
      return route.continue();
    }
    const body = request.postDataJSON() as Record<string, unknown>;
    return route.continue({ postData: JSON.stringify(change(body)) });
  });
}

async function submitAndWait(page: Page, status: number) {
  const response = page.waitForResponse((r) => r.url().endsWith('/products') && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Crear producto' }).click();
  expect((await response).status()).toBe(status);
  return response;
}

test('409: otro cliente registra el mismo UPC antes de guardar', async ({ page }) => {
  await fillValidProduct(page, TEST_UPC.race);
  const other = await admin.createProduct({
    upcCode: TEST_UPC.race,
    upcDescription: `${E2E_MARKER} Alta concurrente`,
    categoryCode: subcategory.categoryCode,
    subCategoryCode: subcategory.code,
  });

  await submitAndWait(page, 409);
  await expect(page.locator('#upcCode-error')).toHaveText(`El UPC ${TEST_UPC.race} ya existe`);
  await expect(page).toHaveURL(/\/products\/new$/);
  expect((await admin.getProduct(other.id)).body).toEqual(other);
  await admin.deleteProduct(other.id);
});

test('400: la API rechaza un UPC con formato inválido y el error aparece en su campo', async ({ page }) => {
  await fillValidProduct(page);
  await alterCreateRequest(page, (body) => ({ ...body, upcCode: '12345' }));

  await submitAndWait(page, 400);
  await expect(page.locator('#upcCode-error')).toHaveText('upcCode debe tener exactamente 12 dígitos');
});

test('400: la API rechaza una subcategoría de otra categoría y el error aparece en su campo', async ({ page }) => {
  await fillValidProduct(page);
  await alterCreateRequest(page, (body) => ({ ...body, subCategoryCode: foreignSubcategory.code }));

  await submitAndWait(page, 400);
  await expect(page.locator('#subCategoryCode-error')).toHaveText(
    `La subcategoría ${foreignSubcategory.code} no pertenece a la categoría ${subcategory.categoryCode}`,
  );
});

test('403: la API rechaza una escritura firmada con el token del manager', async ({ page }) => {
  const manager = await apiAs('manager');
  await fillValidProduct(page);
  await alterCreateRequest(page, (body) => ({ ...body, token: manager.token }));

  await submitAndWait(page, 403);
  const alert = page.getByRole('alert').filter({ hasText: 'Sin permisos para esta acción' });
  await expect(alert).toBeVisible();
  await expect(alert).toContainText('Tu rol no permite crear, editar ni eliminar productos');
});

test('500: un error inesperado de la API se muestra con su mensaje (HU-02 #10)', async ({ page }) => {
  expectHttpError(500);
  await fillValidProduct(page);
  // PostgreSQL no admite el carácter NUL en un texto: la API responde 500 sin escribir nada.
  await alterCreateRequest(page, (body) => ({ ...body, upcDescription: `${E2E_MARKER} \u0000` }));

  const response = await submitAndWait(page, 500);
  const alert = page.getByRole('alert').filter({ hasText: 'Error inesperado de la API' });
  await expect(alert).toBeVisible();
  await expect(alert).toContainText('Error interno del servidor');

  const { detail } = (await response.json()) as { detail?: string };
  const toggle = alert.getByText('Detalle técnico para soporte');
  if (detail) {
    await toggle.click();
    await expect(alert).toContainText(detail.split('\n')[0]);
  } else {
    // La API solo expone el detalle con EXPOSE_ERROR_DETAILS=true.
    await expect(toggle).toHaveCount(0);
  }
});
