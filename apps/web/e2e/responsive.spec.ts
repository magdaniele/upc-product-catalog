import { expect, expectNoHorizontalOverflow, productField, STORAGE_STATE, statValues, test } from './support/fixtures';

/** Proyecto "mobile" (Pixel 7): el catálogo pasa a tarjetas y ninguna vista desborda. */

test.describe('con sesión de admin', () => {
  test.use({ storageState: STORAGE_STATE.admin });

  test('el catálogo se muestra en tarjetas, sin tabla ni desbordamiento', async ({ page }) => {
    await page.goto('/products');
    const cards = page.getByRole('list', { name: 'Productos del catálogo' }).getByRole('listitem');
    await expect(cards.first()).toBeVisible();
    await expect(cards).toHaveCount(20);
    await expect(page.locator('table')).toBeHidden();
    await expect(statValues(page)).toHaveText([/^\d+$/, /^\d+$/, /^\d+$/]);
    await expectNoHorizontalOverflow(page);
  });

  test('la cabecera compacta conserva el rol y el cierre de sesión', async ({ page }) => {
    await page.goto('/products');
    const header = page.getByRole('banner');
    await expect(header.getByText('Administrador')).toBeVisible();
    await expect(header.getByRole('button', { name: 'Cerrar sesión' })).toBeVisible();
    await expect(header.getByText('Acceso completo')).toBeHidden();
  });

  test('formulario y detalle sin desbordamiento horizontal', async ({ page }) => {
    await page.goto('/products/new');
    await expect(productField(page, 'Código UPC')).toBeVisible();
    await expectNoHorizontalOverflow(page);

    await page.goto('/products');
    await page.getByRole('link', { name: /^Ver el producto / }).first().click();
    await expect(page.getByText('Información del producto')).toBeVisible();
    await expectNoHorizontalOverflow(page);
  });

  test('vista móvil del catálogo @visual', async ({ page }) => {
    await page.goto('/products');
    await expect(statValues(page)).toHaveText([/^\d+$/, /^\d+$/, /^\d+$/]);
    await expect(page.getByRole('list', { name: 'Productos del catálogo' }).getByRole('listitem')).toHaveCount(20);
    await expect(page).toHaveScreenshot('catalogo-movil.png');
  });
});

test('el login no desborda en móvil', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByRole('button', { name: 'Ingresar' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});
