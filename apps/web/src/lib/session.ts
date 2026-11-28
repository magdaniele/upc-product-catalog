import { useSyncExternalStore } from 'react';
import type { Role } from './types';

/**
 * Sesión del Front. El token y el rol viven en localStorage para mantener la sesión entre
 * recargas (enunciado §7, HU-03 #4). El rol solo decide qué acciones se muestran: los
 * permisos los aplica la API (HU-04).
 */
export interface Session {
  token: string;
  role: Role;
  username: string;
}

const TOKEN_KEY = 'upc-catalog.token';
const ROLE_KEY = 'upc-catalog.role';
const USERNAME_KEY = 'upc-catalog.username';
const STORAGE_KEYS: readonly string[] = [TOKEN_KEY, ROLE_KEY, USERNAME_KEY];

/** Claims del JWT de la API: { sub, username, role, iat }; exp solo si se configura. */
interface TokenClaims {
  username?: unknown;
  role?: unknown;
  exp?: unknown;
}

function decodeClaims(token: string): TokenClaims | null {
  const segment = token.split('.')[1];
  if (!segment) {
    return null;
  }
  try {
    const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const bytes = Uint8Array.from(atob(padded), (char) => char.charCodeAt(0));
    const claims: unknown = JSON.parse(new TextDecoder().decode(bytes));
    return typeof claims === 'object' && claims !== null ? (claims as TokenClaims) : null;
  } catch {
    return null;
  }
}

function isRole(value: unknown): value is Role {
  return value === 'admin' || value === 'manager';
}

/** Sesión que describe un token de la API, o null si no trae usuario y rol válidos. */
export function sessionFromToken(token: string): Session | null {
  const claims = decodeClaims(token);
  if (!claims || !isRole(claims.role) || typeof claims.username !== 'string') {
    return null;
  }
  if (typeof claims.exp === 'number' && claims.exp * 1000 <= Date.now()) {
    return null;
  }
  return { token, role: claims.role, username: claims.username };
}

let cache: { raw: string; session: Session | null } | undefined;

function readStorage(): string {
  try {
    return JSON.stringify(STORAGE_KEYS.map((key) => localStorage.getItem(key)));
  } catch {
    return '[]';
  }
}

function parseStored(raw: string): Session | null {
  const [token, role, username] = JSON.parse(raw) as (string | null | undefined)[];
  const session = token ? sessionFromToken(token) : null;
  // El rol y el usuario guardados deben coincidir con los del token.
  return session && session.role === role && session.username === username ? session : null;
}

/** Instantánea estable para useSyncExternalStore: solo cambia si cambia localStorage. */
export function getSession(): Session | null {
  const raw = readStorage();
  if (cache?.raw !== raw) {
    cache = { raw, session: parseStored(raw) };
  }
  return cache.session;
}

const listeners = new Set<() => void>();

function notify(): void {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  // Otra pestaña inició o cerró la sesión.
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || STORAGE_KEYS.includes(event.key)) {
      listener();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

export function saveSession(session: Session): void {
  localStorage.setItem(TOKEN_KEY, session.token);
  localStorage.setItem(ROLE_KEY, session.role);
  localStorage.setItem(USERNAME_KEY, session.username);
  notify();
}

export type SessionEndReason = 'logout' | 'invalid';

let endReason: SessionEndReason | null = null;

/** Descarta el token y el rol (HU-03 #6). */
export function clearSession(reason: SessionEndReason): void {
  endReason = reason;
  try {
    STORAGE_KEYS.forEach((key) => localStorage.removeItem(key));
  } finally {
    notify();
  }
}

/** Motivo del último cierre de sesión; se consume una sola vez. */
export function takeSessionEndReason(): SessionEndReason | null {
  const reason = endReason;
  endReason = null;
  return reason;
}

function getServerSession(): undefined {
  return undefined;
}

/**
 * Sesión actual: undefined en el servidor y durante la hidratación (localStorage solo
 * existe en el navegador) y null si no hay sesión.
 */
export function useStoredSession(): Session | null | undefined {
  return useSyncExternalStore<Session | null | undefined>(subscribe, getSession, getServerSession);
}
