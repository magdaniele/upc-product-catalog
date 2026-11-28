import path from 'node:path';
import { test as base, expect, type ConsoleMessage, type Locator, type Page, type TestInfo } from '@playwright/test';
import { E2eApi } from './api-client';
import { credentials, e2eConfig, type E2eRole } from './env';

/** Sesiones guardadas por auth.setup.ts tras iniciar sesión desde la pantalla de login. */
export const STORAGE_STATE: Record<E2eRole, string> = {
  admin: path.join(__dirname, '..', '.auth', 'admin.json'),
  manager: path.join(__dirname, '..', '.auth', 'manager.json'),
};

/**
 * El navegador registra en consola cada respuesta HTTP de error. Se toleran las de la API que las
 * pruebas provocan a propósito (validación, sesión, permisos, no encontrado, conflicto); cualquier
 * otro estado o recurso (un 500, o JS, CSS, imágenes y páginas del front) cuenta como error salvo
 * que la prueba lo declare con expectHttpError().
 */
const EXPECTED_API_STATUSES = ['400', '401', '403', '404', '409'];
const FAILED_RESOURCE = /^Failed to load resource: the server responded with a status of (\d{3})\b/;
const EXPECTED_HTTP_ERROR = 'expected-http-error';

function isExpectedHttpError(message: ConsoleMessage, testInfo: TestInfo): boolean {
  const status = FAILED_RESOURCE.exec(message.text())?.[1];
  if (status === undefined) {
    return false;
  }
  const declared = testInfo.annotations.some(
    ({ type, description }) => type === EXPECTED_HTTP_ERROR && description === status,
  );
  return declared || (EXPECTED_API_STATUSES.includes(status) && message.location().url.startsWith(`${e2eConfig.apiUrl}/`));
}

/** Declara un estado HTTP de error que la prueba provoca a propósito (se anota en el informe). */
export function expectHttpError(status: number): void {
  test.info().annotations.push({ type: EXPECTED_HTTP_ERROR, description: String(status) });
}

/** Toda prueba falla si la página registra errores inesperados en la consola. */
export const test = base.extend<{ consoleErrors: string[] }>({
  consoleErrors: [
    async ({ page }, provide, testInfo) => {
      const errors: string[] = [];
      page.on('console', (message) => {
        if (message.type() === 'error' && !isExpectedHttpError(message, testInfo)) {
          const text = message.text();
          errors.push(FAILED_RESOURCE.test(text) ? `${text} → ${message.location().url}` : text);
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
