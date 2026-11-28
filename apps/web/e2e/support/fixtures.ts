import path from 'node:path';
import { test as base, expect, type Locator, type Page } from '@playwright/test';
import { E2eApi } from './api-client';
import { credentials, e2eConfig, type E2eRole } from './env';

/** Sesiones guardadas por auth.setup.ts tras iniciar sesión desde la pantalla de login. */
export const STORAGE_STATE: Record<E2eRole, string> = {
  admin: path.join(__dirname, '..', '.auth', 'admin.json'),
  manager: path.join(__dirname, '..', '.auth', 'manager.json'),
};

/** El navegador registra en consola las respuestas HTTP de error; las provocadas a propósito no cuentan. */
const EXPECTED_HTTP_ERRORS = /Failed to load resource: the server responded with a status of (400|401|403|404|409|500)/;

/** Toda prueba falla si la página registra errores inesperados en la consola. */
export const test = base.extend<{ consoleErrors: string[] }>({
  consoleErrors: [
    async ({ page }, provide) => {
      const errors: string[] = [];
      page.on('console', (message) => {
        if (message.type() === 'error' && !EXPECTED_HTTP_ERRORS.test(message.text())) {
          errors.push(message.text());
        }
      });
      page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
      await provide(errors);
      expect(errors, 'errores inesperados en la consola del navegador').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

export function apiAs(role: E2eRole): Promise<E2eApi> {
  return E2eApi.login(credentials(role));
}

export interface ApiCall {
  method: string;
  path: string;
  headers: Record<string, string>;
  body: Record<string, unknown> | null;
}

/** Registra las peticiones del navegador a la API (sin las OPTIONS de CORS). */
export function recordApiCalls(page: Page): ApiCall[] {
  const calls: ApiCall[] = [];
  page.on('request', (request) => {
    if (!request.url().startsWith(e2eConfig.apiUrl) || request.method() === 'OPTIONS') {
      return;
    }
    const raw = request.postData();
    calls.push({
      method: request.method(),
      path: request.url().slice(e2eConfig.apiUrl.length),
      headers: request.headers(),
      body: raw ? (JSON.parse(raw) as Record<string, unknown>) : null,
    });
  });
  return calls;
}

export function sessionToken(page: Page): Promise<string | null> {
  return page.evaluate(() => localStorage.getItem('upc-catalog.token'));
}

export function statValues(page: Page): Locator {
  return page.getByRole('region', { name: 'Resumen del catálogo' }).locator(':scope > div > p:first-of-type');
}

/** Espera a que el catálogo tenga productos y los tres contadores. */
export async function waitForCatalog(page: Page): Promise<void> {
  await expect(page.getByText(/^Mostrando \d+–\d+ de \d+ productos?$/)).toBeVisible();
  await expect(statValues(page)).toHaveText([/^\d+$/, /^\d+$/, /^\d+$/]);
}

/** Igual que la búsqueda del catálogo: minúsculas y sin tildes. */
export function normalize(value: string): string {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export type ProductFieldName = 'Código UPC' | 'Descripción' | 'Categoría' | 'Subcategoría';

/** Campos del formulario de producto por su nombre accesible (el asterisco es aria-hidden). */
export function productField(page: Page, name: ProductFieldName): Locator {
  const role = name === 'Categoría' || name === 'Subcategoría' ? 'combobox' : 'textbox';
  return page.getByRole(role, { name, exact: true });
}

/** La página no se puede desplazar en horizontal. */
export async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, 'desbordamiento horizontal en píxeles').toBeLessThanOrEqual(0);
}
