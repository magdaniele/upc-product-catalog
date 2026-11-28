/**
 * Configuración pública del Front (apps/web/.env.local). Next.js incrusta las variables
 * NEXT_PUBLIC_* en el bundle al compilar, por eso se leen con su nombre literal.
 *
 * NEXT_PUBLIC_JWT_SECRET es visible en el navegador por diseño del enunciado (§7): el
 * Front lo envía en X-Jwt-Secret y la API firma y valida con ese valor (ADR-0006 #2).
 */
export const apiUrl = (process.env.NEXT_PUBLIC_API_URL ?? '')
  .trim()
  .replace(/\/+$/, '');

export const jwtSecret = (process.env.NEXT_PUBLIC_JWT_SECRET ?? '').trim();

/** Variables sin valor: el login lo avisa en lugar de fallar en cada petición. */
export const missingConfig: readonly string[] = [
  apiUrl ? null : 'NEXT_PUBLIC_API_URL',
  jwtSecret ? null : 'NEXT_PUBLIC_JWT_SECRET',
].filter((name): name is string => name !== null);
