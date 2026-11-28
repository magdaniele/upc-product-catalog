/** Fila del CSV tal como se leyó. */
export interface RawCatalogRow {
  /** Línea del archivo en la que empieza la fila; el encabezado es la línea 1. */
  lineNumber: number;
  /** Texto original de la fila, sin el salto de línea final. */
  raw: string;
  fields: string[];
}

export interface CatalogFile {
  /** Ubicación del archivo, para el resumen. */
  source: string;
  header: string[];
  rows: RawCatalogRow[];
}

/** El archivo no tiene la estructura esperada: la carga no puede continuar. */
export class CatalogFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CatalogFormatError';
  }
}
