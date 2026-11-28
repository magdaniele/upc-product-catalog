/**
 * Confirmaciones entre pantallas: avisos breves (toasts) y el producto que el listado
 * resalta al volver de crearlo o editarlo (HU-02 #7: confirmación con el listado actualizado).
 */

export type ToastTone = 'success' | 'error' | 'info';

export interface Toast {
  id: number;
  tone: ToastTone;
  message: string;
}

const NO_TOASTS: readonly Toast[] = [];
let toasts: readonly Toast[] = NO_TOASTS;
let nextToastId = 1;
const listeners = new Set<() => void>();

function notify(): void {
  listeners.forEach((listener) => listener());
}

export function showToast(tone: ToastTone, message: string): void {
  toasts = [...toasts.slice(-2), { id: nextToastId++, tone, message }];
  notify();
}

export function dismissToast(id: number): void {
  toasts = toasts.filter((toast) => toast.id !== id);
  notify();
}

export function subscribeToasts(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getToasts(): readonly Toast[] {
  return toasts;
}

export function getServerToasts(): readonly Toast[] {
  return NO_TOASTS;
}

let highlightedProductId: string | null = null;

export function highlightProduct(id: string): void {
  highlightedProductId = id;
}

export function peekHighlightedProduct(): string | null {
  return highlightedProductId;
}

export function clearHighlightedProduct(): void {
  highlightedProductId = null;
}
