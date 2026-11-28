import { lowContrastTexts } from './support/contrast';
import { expect, expectNoHorizontalOverflow, productField, STORAGE_STATE, statValues, test } from './support/fixtures';

/** Proyecto "mobile" (Pixel 7): el catálogo pasa a tarjetas y ninguna vista desborda. */

test.use({ colorScheme: 'light' });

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

  for (const [colorScheme, suffix] of [
    ['light', ''],
    ['dark', '-oscuro'],
  ] as const) {
    test.describe(`tema ${colorScheme === 'light' ? 'claro' : 'oscuro'}`, () => {
      test.use({ colorScheme });

      test('la cabecera incluye el selector de tema; catálogo legible y sin desbordamiento', async ({ page }) => {
        await page.goto('/products');
        await expect(statValues(page)).toHaveText([/^\d+$/, /^\d+$/, /^\d+$/]);
        const toggle = page.getByRole('banner').getByRole('button', { name: 'Tema oscuro' });
        await expect(toggle).toHaveAttribute('aria-pressed', String(colorScheme === 'dark'));
        await expectNoHorizontalOverflow(page);
        expect(await lowContrastTexts(page)).toEqual([]);
      });

      test('vista móvil del catálogo @visual', async ({ page }) => {
        await page.goto('/products');
        await expect(statValues(page)).toHaveText([/^\d+$/, /^\d+$/, /^\d+$/]);
        await expect(page.getByRole('list', { name: 'Productos del catálogo' }).getByRole('listitem')).toHaveCount(20);
        await expect(page).toHaveScreenshot(`catalogo-movil${suffix}.png`);
      });
    });
  }
});

test('el login no desborda en móvil', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByRole('button', { name: 'Ingresar' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});
