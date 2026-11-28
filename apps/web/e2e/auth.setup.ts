import { expect, test as setup } from '@playwright/test';
import { credentials, type E2eRole } from './support/env';
import { STORAGE_STATE } from './support/fixtures';

// Inicia sesión desde la pantalla real y guarda la sesión (localStorage) para el resto de pruebas.
for (const role of ['admin', 'manager'] as const satisfies readonly E2eRole[]) {
  setup(`inicia sesión como ${role}`, async ({ page }) => {
    const { username, password } = credentials(role);
    await page.goto('/login');
    await page.getByLabel('Correo electrónico').fill(username);
    await page.getByLabel('Contraseña', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Ingresar' }).click();
    await expect(page).toHaveURL(/\/products$/);
    await expect(page.getByRole('banner')).toContainText(username);
    await page.context().storageState({ path: STORAGE_STATE[role] });
  });
}
