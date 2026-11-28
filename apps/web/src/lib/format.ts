import { useEffect, useState } from 'react';
import type { Role } from './types';

// La API guarda y responde en UTC: se muestra en UTC para que coincida con lo registrado.
const dateFormat = new Intl.DateTimeFormat('es', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});
const timeFormat = new Intl.DateTimeFormat('es', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'UTC',
});
const countFormat = new Intl.NumberFormat('es');

function parse(iso: string): Date | null {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** 10 mar 2026 */
export function formatDate(iso: string): string {
  const date = parse(iso);
  return date ? dateFormat.format(date) : iso;
}

/** 15:20 UTC */
export function formatTime(iso: string): string {
  const date = parse(iso);
  return date ? `${timeFormat.format(date)} UTC` : '';
}

/** 10 mar 2026, 15:20 UTC */
export function formatDateTime(iso: string): string {
  const date = parse(iso);
  return date ? `${dateFormat.format(date)}, ${timeFormat.format(date)} UTC` : iso;
}

export function formatCount(value: number): string {
  return countFormat.format(value);
}

/** Instante actual en el formato de la API: UTC ISO 8601 sin milisegundos. */
export function nowIso(): string {
  return new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
}

/** Hora actual que se refresca sola; null hasta el primer tic en el navegador. */
export function useNowIso(intervalMs = 15_000): string | null {
  const [now, setNow] = useState<string | null>(null);
  useEffect(() => {
    const tick = () => setNow(nowIso());
    const first = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, intervalMs);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [intervalMs]);
  return now;
}

/** Minúsculas y sin tildes, para que "garrafon" encuentre "Garrafón". */
export function normalizeText(value: string): string {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export const ROLE_LABELS: Record<Role, string> = {
  admin: 'Administrador',
  manager: 'Manager',
};
