/**
 * Tema de la interfaz. La fuente de verdad es la clase .dark de <html>: refleja el tema que se
 * ve, sea el elegido por el usuario o, si no eligió ninguno, el del sistema operativo. Sin
 * React: lo importa el layout raíz (servidor) por THEME_SCRIPT y el selector (cliente).
 */
export type Theme = 'light' | 'dark';

/** Elección guardada; las claves de la sesión (lib/session.ts) no la tocan al cerrar sesión. */
export const THEME_KEY = 'upc-catalog.theme';
const DARK_QUERY = '(prefers-color-scheme: dark)';

/**
 * Script de <head> (app/layout.tsx): aplica el tema antes del primer pintado y sin esperar a
 * React, para que la página no parpadee al cargar. Repite la regla de preferredTheme().
 */
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem(${JSON.stringify(THEME_KEY)});var d=t==='dark'||(t!=='light'&&window.matchMedia(${JSON.stringify(DARK_QUERY)}).matches);document.documentElement.classList.toggle('dark',d)}catch(e){}})()`;

function storedTheme(): Theme | null {
  try {
    const value = localStorage.getItem(THEME_KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
}

/** Tema guardado o, si no hay, el del sistema operativo. */
function preferredTheme(): Theme {
  return storedTheme() ?? (window.matchMedia(DARK_QUERY).matches ? 'dark' : 'light');
}

function applyTheme(theme: Theme): void {
  document.documentElement.classList.toggle('dark', theme === 'dark');
}

/** Tema aplicado ahora mismo, que es el que muestra el selector. */
export function getTheme(): Theme {
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

const listeners = new Set<() => void>();

/** Guarda la elección y la aplica en el acto. */
export function setTheme(theme: Theme): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Sin almacenamiento disponible el tema se aplica igual, solo para esta página.
  }
  applyTheme(theme);
  listeners.forEach((listener) => listener());
}

/** Para useSyncExternalStore: también sigue a otras pestañas y al tema del sistema. */
export function subscribeTheme(listener: () => void): () => void {
  listeners.add(listener);
  // Otra pestaña eligió un tema, o cambió el del sistema sin una elección guardada.
  const sync = () => {
    applyTheme(preferredTheme());
    listener();
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === THEME_KEY) {
      sync();
    }
  };
  const media = window.matchMedia(DARK_QUERY);
  window.addEventListener('storage', onStorage);
  media.addEventListener('change', sync);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
    media.removeEventListener('change', sync);
  };
}
