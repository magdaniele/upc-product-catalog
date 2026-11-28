import path from 'node:path';
import { defineConfig, devices } from '@playwright/test';
import { e2eConfig } from './e2e/support/env';

/**
 * Pruebas E2E contra la API y PostgreSQL reales. Los datos son compartidos, así que la
 * ejecución es en serie. Si la API (3000) o el Front (3001) ya están levantados se
 * reutilizan; si no, se inician. PostgreSQL debe estar en marcha con la carga inicial hecha.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  timeout: 60_000,
  expect: {
    timeout: 10_000,
    toHaveScreenshot: {
      animations: 'disabled',
      caret: 'hide',
      scale: 'css',
      maxDiffPixelRatio: 0.01,
      stylePath: path.join(__dirname, 'e2e', 'support', 'screenshot.css'),
    },
  },
  // Las capturas de referencia dependen de las fuentes del sistema: una por plataforma. Solo se
  // crean o actualizan a propósito, tras revisarlas: `pnpm --filter web test:e2e:snapshots`.
  updateSnapshots: 'none',
  snapshotPathTemplate: '{testDir}/__screenshots__/{testFileName}/{arg}-{projectName}-{platform}{ext}',
  reporter: [['list'], ['html', { open: 'never' }]],
  globalSetup: './e2e/global-setup.ts',
  use: {
    baseURL: e2eConfig.webUrl,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'setup', testMatch: /auth\.setup\.ts$/ },
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 900 } },
      dependencies: ['setup'],
      testIgnore: /responsive\.spec\.ts$/,
    },
    {
      name: 'mobile',
      use: { ...devices['Pixel 7'] },
      dependencies: ['setup'],
      testMatch: /responsive\.spec\.ts$/,
    },
  ],
  webServer: [
    {
      command: 'pnpm --filter api start',
      cwd: path.join(__dirname, '..', '..'),
      url: `${e2eConfig.apiUrl}/categories`,
      reuseExistingServer: true,
      timeout: 120_000,
    },
    {
      command: 'pnpm run build && pnpm run start',
      url: e2eConfig.webUrl,
      reuseExistingServer: true,
      timeout: 300_000,
    },
  ],
});
