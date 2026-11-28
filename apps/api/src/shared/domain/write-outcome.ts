/** Resultado de una escritura idempotente; la carga inicial lo usa para su resumen. */
export type WriteOutcome = 'created' | 'updated' | 'unchanged';

/** Cuántas escrituras terminaron en cada resultado. */
export type WriteCounts = Record<WriteOutcome, number>;

export function emptyWriteCounts(): WriteCounts {
  return { created: 0, updated: 0, unchanged: 0 };
}
