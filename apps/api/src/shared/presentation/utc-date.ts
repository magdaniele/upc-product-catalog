/** Fecha UTC ISO 8601 sin milisegundos (YYYY-MM-DDTHH:mm:ssZ), el formato del enunciado. */
export function toUtcIsoString(date: Date): string {
  return date.toISOString().replace(/\.\d{3}Z$/, 'Z');
}
