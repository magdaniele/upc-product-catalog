const ISO_8601_UTC = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})Z$/;

/**
 * Interpreta una fecha UTC ISO 8601 estricta (YYYY-MM-DDTHH:mm:ssZ), el formato del
 * enunciado. Devuelve null si el formato no coincide o la fecha no existe (2026-02-30).
 */
export function parseUtcTimestamp(value: string): Date | null {
  const match = ISO_8601_UTC.exec(value);
  if (!match) {
    return null;
  }
  const [year, month, day, hours, minutes, seconds] = match
    .slice(1)
    .map(Number);
  const date = new Date(
    Date.UTC(year, month - 1, day, hours, minutes, seconds),
  );
  const exists =
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day &&
    date.getUTCHours() === hours &&
    date.getUTCMinutes() === minutes &&
    date.getUTCSeconds() === seconds;
  return exists ? date : null;
}
