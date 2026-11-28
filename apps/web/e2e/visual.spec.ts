import type { Page } from '@playwright/test';
import { expect, STORAGE_STATE, test, waitForCatalog } from './support/fixtures';

/**
 * Capturas de referencia (escritorio). Detectan regresiones visuales en refactorizaciones
 * que no deben cambiar la interfaz. Se regeneran con `pnpm --filter web test:e2e:snapshots`.
 */

async function openCatalog(page: Page): Promise<void> {
  await page.goto('/products');
  await waitForCatalog(page);
  await expect(page.locator('table tbody tr')).toHaveCount(20);
}

test.describe('admin', () => {
  test.use({ storageState: STORAGE_STATE.admin });

  test('catálogo del admin @visual', async ({ page }) => {
    await openCatalog(page);
    await expect(page).toHaveScreenshot('catalogo-admin.png');
  });

  test('formulario de producto @visual', async ({ page }) => {
    await page.goto('/products/new');
    const audit = page.getByRole('region', { name: 'Auditoría' });
    await expect(audit).not.toContainText('—');
    await expect(page).toHaveScreenshot('formulario-producto.png', {
      // Fecha de alta y de modificación: la hora actual cambia en cada ejecución.
      mask: [audit.locator('dd').nth(0), audit.locator('dd').nth(2)],
    });
  });
});

test.describe('manager', () => {
  test.use({ storageState: STORAGE_STATE.manager });

  test('catálogo del manager @visual', async ({ page }) => {
    await openCatalog(page);
    await expect(page).toHaveScreenshot('catalogo-manager.png');
  });
});
