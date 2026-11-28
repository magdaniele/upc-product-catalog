import type { Page } from '@playwright/test';
import { lowContrastTexts } from './support/contrast';
import { expect, expectHttpError, STORAGE_STATE, test, waitForCatalog } from './support/fixtures';

/**
 * Temas claro y oscuro: preferencia del sistema, selector accesible, persistencia sin
 * parpadeo y cobertura de todas las pantallas con contraste WCAG suficiente.
 */

const THEME_KEY = 'upc-catalog.theme';
/** Fondo de la página (token canvas) en cada tema. */
const CANVAS = { light: 'rgb(244, 245, 247)', dark: 'rgb(12, 15, 17)' } as const;
type Theme = keyof typeof CANVAS;
const THEMES: readonly Theme[] = ['light', 'dark'];

test.use({ colorScheme: 'light' });

function themeToggle(page: Page) {
  return page.getByRole('button', { name: 'Tema oscuro' });
}

/** El tema aplicado: clase de <html>, fondo pintado y, si hay selector, su estado. */
async function expectTheme(page: Page, theme: Theme, { toggle = true } = {}): Promise<void> {
  await expect(page.locator('html')).toHaveClass(theme === 'dark' ? /\bdark\b/ : /^(?!.*\bdark\b)/);
  await expect(page.locator('body')).toHaveCSS('background-color', CANVAS[theme]);
  if (toggle) {
    await expect(themeToggle(page)).toHaveAttribute('aria-pressed', String(theme === 'dark'));
  }
}

function storedTheme(page: Page): Promise<string | null> {
  return page.evaluate((key) => localStorage.getItem(key), THEME_KEY);
}

for (const theme of THEMES) {
  test(`sin una elección guardada sigue el tema del sistema (${theme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await page.goto('/login');
    await expectTheme(page, theme);
    expect(await storedTheme(page)).toBeNull();
  });
}

test('el selector alterna el tema, lo guarda y lo aplica antes del primer pintado', async ({ page }) => {
  // Anota el tema de <html> en cuanto existe <body>: lo aplica el script de <head>, no React.
  await page.addInitScript(() => {
    new MutationObserver((_, observer) => {
      if (document.body) {
        document.documentElement.dataset.themeAtBody = document.documentElement.classList.contains('dark')
          ? 'dark'
          : 'light';
        observer.disconnect();
      }
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto('/login');
  await expectTheme(page, 'light');

  await themeToggle(page).click();
  await expectTheme(page, 'dark');
  expect(await storedTheme(page)).toBe('dark');

  await page.reload();
  await expectTheme(page, 'dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme-at-body', 'dark');

  await themeToggle(page).click();
  await expectTheme(page, 'light');
  await page.reload();
  await expectTheme(page, 'light');
  await expect(page.locator('html')).toHaveAttribute('data-theme-at-body', 'light');
  expect(await storedTheme(page)).toBe('light');
});

test('la elección guardada prevalece sobre el tema del sistema', async ({ page }) => {
  await page.addInitScript((key) => localStorage.setItem(key, 'light'), THEME_KEY);
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/login');
  await expectTheme(page, 'light');
});

test('el selector se usa con el teclado y muestra el foco', async ({ page }) => {
  await page.goto('/login');
  const toggle = themeToggle(page);
  for (let step = 0; step < 10 && !(await toggle.evaluate((node) => node === document.activeElement)); step++) {
    await page.keyboard.press('Tab');
  }
  await expect(toggle).toBeFocused();
  await expect(toggle).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('Space');
  await expectTheme(page, 'dark');
  await page.keyboard.press('Enter');
  await expectTheme(page, 'light');
});

test('otra pestaña adopta el tema elegido', async ({ context, page }) => {
  await page.goto('/login');
  const other = await context.newPage();
  await other.goto('/login');
  await expectTheme(other, 'light');
  await themeToggle(page).click();
  await expectTheme(other, 'dark');
  await other.close();
});

for (const theme of THEMES) {
  test(`login, 404 y validaciones legibles en tema ${theme}`, async ({ page }) => {
    expectHttpError(404);
    await page.emulateMedia({ colorScheme: theme });
    await page.goto('/login');
    await page.getByRole('button', { name: 'Ingresar' }).click();
    await expect(page.getByText('Ingresa tu correo electrónico.')).toBeVisible();
    await expectTheme(page, theme);
    expect(await lowContrastTexts(page)).toEqual([]);

    await page.goto('/ruta-inexistente-del-tema');
    await expect(page.getByRole('heading', { name: 'Página no encontrada' })).toBeVisible();
    await expectTheme(page, theme, { toggle: false });
    expect(await lowContrastTexts(page)).toEqual([]);
  });
}

test.describe('con sesión de admin', () => {
  test.use({ storageState: STORAGE_STATE.admin });

  for (const theme of THEMES) {
    test(`catálogo, diálogo, detalle y formularios legibles en tema ${theme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme });
      await page.goto('/products');
      await waitForCatalog(page);
      await expectTheme(page, theme);
      expect(await lowContrastTexts(page)).toEqual([]);

      // Diálogo de borrado: se cancela, no se elimina nada.
      await page.getByRole('button', { name: /^Eliminar el producto / }).first().click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      expect(await lowContrastTexts(page)).toEqual([]);
      await dialog.getByRole('button', { name: 'Cancelar' }).click();
      await expect(dialog).toBeHidden();

      await page.getByRole('link', { name: /^Ver el producto / }).first().click();
      await expect(page.getByText('Información del producto')).toBeVisible();
      expect(await lowContrastTexts(page)).toEqual([]);

      await page.getByRole('link', { name: 'Editar', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Guardar cambios' })).toBeVisible();
      expect(await lowContrastTexts(page)).toEqual([]);

      await page.goto('/products/new');
      await page.getByRole('button', { name: 'Crear producto' }).click();
      await expect(page.getByText('El UPC (upcCode) es obligatorio.')).toBeVisible();
      await expect(page.locator('#upcCode')).toHaveCSS('background-color', CANVAS[theme]);
      expect(await lowContrastTexts(page)).toEqual([]);

      await page.goto('/products/00000000-0000-4000-8000-000000000000');
      await expect(page.getByText('Producto no encontrado')).toBeVisible();
      expect(await lowContrastTexts(page)).toEqual([]);
    });
  }

  test('cerrar sesión conserva el tema elegido', async ({ page }) => {
    await page.goto('/products');
    await waitForCatalog(page);
    await themeToggle(page).click();
    await expectTheme(page, 'dark');
    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await expect(page).toHaveURL(/\/login$/);
    await expectTheme(page, 'dark');
    expect(await storedTheme(page)).toBe('dark');
  });
});

test.describe('con sesión de manager', () => {
  test.use({ storageState: STORAGE_STATE.manager });

  for (const theme of THEMES) {
    test(`catálogo y acceso restringido legibles en tema ${theme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme });
      await page.goto('/products');
      await waitForCatalog(page);
      await expectTheme(page, theme);
      expect(await lowContrastTexts(page)).toEqual([]);

      await page.goto('/products/new');
      await expect(page.getByText('Acceso restringido')).toBeVisible();
      expect(await lowContrastTexts(page)).toEqual([]);
    });
  }
});
