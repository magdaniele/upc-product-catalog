import { expect, expectHttpError, STORAGE_STATE, test } from './support/fixtures';

/** Rutas: redirección inicial, página 404 e identificadores de producto inexistentes. */

test.use({ storageState: STORAGE_STATE.admin });

test('con sesión, la raíz lleva al catálogo', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/products$/);
  await expect(page.getByRole('heading', { name: 'Productos', level: 1 })).toBeVisible();
});

test('una ruta inexistente muestra la página 404 con enlace al catálogo', async ({ page }) => {
  expectHttpError(404);
  const response = await page.goto('/ruta-que-no-existe');
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'Página no encontrada' })).toBeVisible();

  await page.getByRole('link', { name: 'Ir al catálogo' }).click();
  await expect(page).toHaveURL(/\/products$/);
});

for (const id of ['00000000-0000-4000-8000-000000000000', 'id-que-no-es-uuid']) {
  test(`un producto inexistente (${id}) responde "no encontrado" en detalle y edición`, async ({ page }) => {
    for (const path of [`/products/${id}`, `/products/${id}/edit`]) {
      await page.goto(path);
      await expect(page.getByRole('heading', { name: 'Producto no encontrado' })).toBeVisible();
      await expect(page.getByText(`El producto ${id} no existe (HTTP 404)`)).toBeVisible();
      await page.getByRole('link', { name: 'Volver al catálogo' }).click();
      await expect(page).toHaveURL(/\/products$/);
    }
  });
}
