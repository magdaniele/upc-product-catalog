import { createHmac } from 'node:crypto';
import { credentials } from './support/env';
import { expect, recordApiCalls, STORAGE_STATE, test } from './support/fixtures';

/** HU-03: login, sesión en localStorage, rutas protegidas y logout. Sin sesión previa. */

const SESSION_KEYS = ['upc-catalog.token', 'upc-catalog.role', 'upc-catalog.username'] as const;

function storedSession(page: import('@playwright/test').Page) {
  return page.evaluate((keys) => keys.map((key) => localStorage.getItem(key)), [...SESSION_KEYS]);
}

async function submitLogin(page: import('@playwright/test').Page, username: string, password: string) {
  await page.getByLabel('Correo electrónico').fill(username);
  await page.getByLabel('Contraseña', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Ingresar' }).click();
}

test.describe('sin sesión', () => {
  test('una vista privada redirige al login y conserva la ruta pedida', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/login\?next=%2Fproducts$/);

    await page.goto('/products/new');
    await expect(page).toHaveURL(/\/login\?next=%2Fproducts%2Fnew$/);
    await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible();
  });

  test('el login valida los campos antes de llamar a la API', async ({ page }) => {
    const calls = recordApiCalls(page);
    await page.goto('/login');

    await page.getByRole('button', { name: 'Ingresar' }).click();
    await expect(page.getByText('Ingresa tu correo electrónico.')).toBeVisible();
    await expect(page.getByText('Ingresa tu contraseña.')).toBeVisible();

    await page.getByLabel('Correo electrónico').fill('no-es-un-correo');
    await page.getByRole('button', { name: 'Ingresar' }).click();
    await expect(page.getByText('Ingresa un correo electrónico válido.')).toBeVisible();
    expect(calls.filter((call) => call.path.startsWith('/auth/login'))).toHaveLength(0);
  });

  test('el login muestra los 401 de la API y usa GET /auth/login con X-Jwt-Secret', async ({ page }) => {
    const calls = recordApiCalls(page);
    const admin = credentials('admin');
    await page.goto('/login');

    await submitLogin(page, admin.username, `${admin.password}-incorrecta`);
    await expect(page.getByRole('alert').filter({ hasText: 'La contraseña es incorrecta' })).toBeVisible();

    await submitLogin(page, 'usuario-inexistente@prueba.local', 'cualquiera');
    await expect(page.getByRole('alert').filter({ hasText: 'El usuario no existe' })).toBeVisible();

    const login = calls.find((call) => call.path.startsWith('/auth/login?'));
    expect(login?.method).toBe('GET');
    expect(login?.path).toMatch(/^\/auth\/login\?username=.+&password=.+$/);
    expect(login?.headers['x-jwt-secret']).toBeTruthy();
    expect(login?.headers.authorization).toBeUndefined();
    await expect(page).toHaveURL(/\/login$/);
  });
});

test.describe('inicio de sesión', () => {
  test('admin entra a la ruta pedida y guarda token, rol y usuario', async ({ page }) => {
    const admin = credentials('admin');
    await page.goto('/products/new');
    await expect(page).toHaveURL(/\/login\?next=/);

    await submitLogin(page, admin.username, admin.password);
    await expect(page).toHaveURL(/\/products\/new$/);
    await expect(page.getByRole('heading', { name: 'Nuevo producto' })).toBeVisible();

    const [token, role, username] = await storedSession(page);
    expect(token).toMatch(/^[\w-]+\.[\w-]+\.[\w-]+$/);
    expect(role).toBe('admin');
    expect(username).toBe(admin.username);
    await expect(page.getByRole('banner')).toContainText('Administrador');
  });

  test('manager entra al catálogo en modo solo lectura', async ({ page }) => {
    const manager = credentials('manager');
    await page.goto('/login');
    await submitLogin(page, manager.username, manager.password);

    await expect(page).toHaveURL(/\/products$/);
    await expect(page.getByRole('banner')).toContainText('Manager');
    await expect(page.getByText('Acceso de solo lectura')).toBeVisible();
    expect((await storedSession(page))[1]).toBe('manager');
  });
});

test.describe('sesión iniciada', () => {
  test.use({ storageState: STORAGE_STATE.admin });

  test('la sesión persiste al recargar y en otra pestaña', async ({ page, context }) => {
    const admin = credentials('admin');
    await page.goto('/products');
    await expect(page.getByRole('banner')).toContainText(admin.username);

    await page.reload();
    await expect(page).toHaveURL(/\/products$/);
    await expect(page.getByRole('banner')).toContainText(admin.username);

    const otherTab = await context.newPage();
    await otherTab.goto('/products/new');
    await expect(otherTab.getByRole('heading', { name: 'Nuevo producto' })).toBeVisible();
    await otherTab.close();
  });

  test('cerrar sesión descarta token y rol y vuelve al login (HU-03 #6)', async ({ page }) => {
    await page.goto('/products');
    await page.getByRole('button', { name: 'Cerrar sesión' }).click();

    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('status').filter({ hasText: 'Cerraste sesión.' })).toBeVisible();
    expect(await storedSession(page)).toEqual([null, null, null]);

    await page.goto('/products');
    await expect(page).toHaveURL(/\/login\?next=%2Fproducts$/);
  });

  test('un token que la API rechaza (401) cierra la sesión y avisa', async ({ page }) => {
    const admin = credentials('admin');
    const forged = forgeToken({ sub: '00000000-0000-0000-0000-000000000000', username: admin.username, role: 'admin' });
    await page.goto('/login');
    await page.evaluate(
      ([token, username]) => {
        localStorage.setItem('upc-catalog.token', token);
        localStorage.setItem('upc-catalog.role', 'admin');
        localStorage.setItem('upc-catalog.username', username);
      },
      [forged, admin.username],
    );

    await page.goto('/products');
    await expect(page).toHaveURL(/\/login\?next=%2Fproducts$/);
    await expect(page.getByRole('alert').filter({ hasText: 'Tu sesión no es válida o expiró' })).toBeVisible();
    expect(await storedSession(page)).toEqual([null, null, null]);
  });
});

test.describe('sesión de manager', () => {
  test.use({ storageState: STORAGE_STATE.manager });

  test('un rol alterado en localStorage invalida la sesión', async ({ page }) => {
    await page.goto('/products');
    await expect(page.getByText('Acceso de solo lectura')).toBeVisible();

    await page.evaluate(() => localStorage.setItem('upc-catalog.role', 'admin'));
    await page.goto('/products');
    await expect(page).toHaveURL(/\/login\?next=%2Fproducts$/);
  });
});

/** JWT HS256 con un secreto distinto del que usa el Front: la API debe rechazarlo. */
function forgeToken(payload: Record<string, unknown>): string {
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const unsigned = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ ...payload, iat: Math.floor(Date.now() / 1000) })}`;
  const signature = createHmac('sha256', 'secreto-distinto-al-del-front').update(unsigned).digest('base64url');
  return `${unsigned}.${signature}`;
}
