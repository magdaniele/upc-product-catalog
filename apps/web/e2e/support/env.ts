import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parseEnv } from 'node:util';

/*
 * Configuración de las pruebas E2E. Reutiliza los valores del Front y de la API para no
 * duplicar secretos ni credenciales en el código:
 * - apps/web/.env(.local): NEXT_PUBLIC_API_URL y NEXT_PUBLIC_JWT_SECRET, los mismos con los
 *   que se compila el Front.
 * - apps/api/.env: SEED_* (usuarios iniciales que crea `pnpm catalog:load`).
 * Las variables de entorno tienen prioridad: E2E_WEB_URL, E2E_API_URL, NEXT_PUBLIC_*,
 * E2E_ADMIN_USERNAME, E2E_ADMIN_PASSWORD, E2E_MANAGER_USERNAME y E2E_MANAGER_PASSWORD.
 */

const WEB_ROOT = path.resolve(__dirname, '..', '..');
const API_ENV_FILE = path.resolve(WEB_ROOT, '..', 'api', '.env');

function readEnvFile(file: string): Record<string, string | undefined> {
  return existsSync(file) ? parseEnv(readFileSync(file, 'utf8')) : {};
}

const webEnv = {
  ...readEnvFile(path.join(WEB_ROOT, '.env')),
  ...readEnvFile(path.join(WEB_ROOT, '.env.local')),
};
const apiEnv = readEnvFile(API_ENV_FILE);

function firstValue(...values: (string | undefined)[]): string | undefined {
  return values.find((value) => value !== undefined && value.trim() !== '');
}

function withoutTrailingSlash(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

export const e2eConfig = {
  webUrl: withoutTrailingSlash(firstValue(process.env.E2E_WEB_URL) ?? 'http://localhost:3001'),
  apiUrl: withoutTrailingSlash(
    firstValue(process.env.E2E_API_URL, process.env.NEXT_PUBLIC_API_URL, webEnv.NEXT_PUBLIC_API_URL) ??
      'http://localhost:3000',
  ),
};

export type E2eRole = 'admin' | 'manager';

export interface Credentials {
  username: string;
  password: string;
}

/** Secreto que el Front envía en X-Jwt-Secret; las pruebas usan el mismo. */
export function jwtSecret(): string {
  const secret = firstValue(process.env.NEXT_PUBLIC_JWT_SECRET, webEnv.NEXT_PUBLIC_JWT_SECRET);
  if (!secret) {
    throw new Error('Falta NEXT_PUBLIC_JWT_SECRET: defínela en apps/web/.env.local o en el entorno.');
  }
  return secret.trim();
}

/** Credenciales reales de cada rol, nunca escritas en el código. */
export function credentials(role: E2eRole): Credentials {
  const prefix = role.toUpperCase();
  const username = firstValue(process.env[`E2E_${prefix}_USERNAME`], apiEnv[`SEED_${prefix}_USERNAME`]);
  const password = firstValue(process.env[`E2E_${prefix}_PASSWORD`], apiEnv[`SEED_${prefix}_PASSWORD`]);
  if (!username || !password) {
    throw new Error(
      `Faltan las credenciales de ${role}: define E2E_${prefix}_USERNAME y E2E_${prefix}_PASSWORD, ` +
        `o SEED_${prefix}_USERNAME y SEED_${prefix}_PASSWORD en apps/api/.env.`,
    );
  }
  return { username: username.trim(), password };
}
