import type { Page } from '@playwright/test';
import { expect, STORAGE_STATE, test, waitForCatalog } from './support/fixtures';

/**
 * Capturas de referencia (escritorio) en los dos temas: el claro conserva los nombres
 * originales y el oscuro añade «-oscuro». Detectan regresiones visuales en refactorizaciones
 * que no deben cambiar la interfaz. Solo se regeneran a propósito, tras revisarlas, con
 * `pnpm --filter web test:e2e:snapshots`.
 */

/** Instante fijo para las fechas de auditoría del formulario (en el pasado: no invalida la sesión). */
const AUDIT_NOW = new Date('2026-01-15T10:30:00Z');
const AUDIT_NOW_LABEL = '15 ene 2026, 10:30 UTC';

async function openCatalog(page: Page): Promise<void> {
  await page.goto('/products');
  await waitForCatalog(page);
  await expect(page.locator('table tbody tr')).toHaveCount(20);
}

for (const [colorScheme, suffix] of [
  ['light', ''],
  ['dark', '-oscuro'],
] as const) {
  test.describe(`tema ${colorScheme === 'light' ? 'claro' : 'oscuro'}`, () => {
    test.use({ colorScheme });

    test.describe('admin', () => {
      test.use({ storageState: STORAGE_STATE.admin });

      test('catálogo del admin @visual', async ({ page }) => {
        await openCatalog(page);
        await expect(page).toHaveScreenshot(`catalogo-admin${suffix}.png`);
      });

      test('formulario de producto @visual', async ({ page }) => {
        // Las fechas de alta y de modificación son la hora actual del navegador: con el reloj
        // fijo se ven como el usuario las vería y la captura es estable, sin máscaras.
        await page.clock.setFixedTime(AUDIT_NOW);
        await page.goto('/products/new');
        const audit = page.getByRole('region', { name: 'Auditoría' });
        await expect(audit.locator('dd').nth(0)).toHaveText(AUDIT_NOW_LABEL);
        await expect(audit.locator('dd').nth(2)).toHaveText(AUDIT_NOW_LABEL);
        await expect(page).toHaveScreenshot(`formulario-producto${suffix}.png`);
      });
    });

    test.describe('manager', () => {
      test.use({ storageState: STORAGE_STATE.manager });

      test('catálogo del manager @visual', async ({ page }) => {
        await openCatalog(page);
        await expect(page).toHaveScreenshot(`catalogo-manager${suffix}.png`);
      });
    });
  });
}
