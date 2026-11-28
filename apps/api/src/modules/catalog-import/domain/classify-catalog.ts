import { Upc } from '../../products/domain/upc';
import { CatalogFile, CatalogFormatError, RawCatalogRow } from './catalog-file';
import { QuarantinedRow, QuarantineReasonCode } from './quarantine';
import { parseUtcTimestamp } from './utc-timestamp';

export const CATALOG_COLUMNS = [
  'Id',
  'UpcDescription',
  'UpcCode',
  'CategoryCode',
  'SubCategoryCode',
  'DateAdded',
  'UpdatedDate',
  'AddedBy',
  'ModifiedBy',
] as const;

type CatalogColumn = (typeof CATALOG_COLUMNS)[number];

const REQUIRED_COLUMNS = [
  'UpcCode',
  'CategoryCode',
  'SubCategoryCode',
] as const;
const DATE_COLUMNS = ['DateAdded', 'UpdatedDate'] as const;
const CODE_COLUMNS: readonly CatalogColumn[] = [
  'CategoryCode',
  'SubCategoryCode',
];
/** Máximo de un INTEGER de PostgreSQL (columna source_id). */
const MAX_SOURCE_ID = 2_147_483_647;

/** Fila válida y normalizada, lista para registrar. */
export interface CatalogEntry {
  lineNumber: number;
  sourceId: number | null;
  upcCode: string;
  upcDescription: string | null;
  categoryCode: string;
  subCategoryCode: string;
  dateAdded: Date;
  updatedDate: Date;
  addedBy: string;
  modifiedBy: string;
}

export interface RowWarning {
  lineNumber: number;
  message: string;
}

export interface CatalogClassification {
  entries: CatalogEntry[];
  quarantined: QuarantinedRow[];
  warnings: RowWarning[];
  /** Líneas válidas que cambiaron al recortar espacios o pasar códigos a mayúsculas. */
  normalizedLines: number[];
}

/**
 * Fase 1 de la carga (ADR-0007): clasifica todas las filas sin escribir nada. Cada fila
 * acaba en `entries` o en `quarantined`, y la primera regla que incumple decide el motivo:
 * columnas, obligatorios, UPC de 12 dígitos, fechas, subcategoría coherente y UPC único.
 */
export function classifyCatalog(file: CatalogFile): CatalogClassification {
  const index = columnIndexes(file.header);
  const result: CatalogClassification = {
    entries: [],
    quarantined: [],
    warnings: [],
    normalizedLines: [],
  };
  // La primera fila válida fija la categoría de cada subcategoría y gana cada UPC.
  const subCategoryOwners = new Map<
    string,
    { category: string; line: number }
  >();
  const loadedUpcs = new Map<string, number>();

  for (const row of file.rows) {
    const quarantine = (reasonCode: QuarantineReasonCode, reason: string) =>
      result.quarantined.push({
        lineNumber: row.lineNumber,
        rawRow: row.raw,
        reasonCode,
        reason,
      });

    if (row.fields.length !== file.header.length) {
      quarantine(
        'MALFORMED_ROW',
        `Tiene ${row.fields.length} columnas y el encabezado ${file.header.length}`,
      );
      continue;
    }

    const value = normalizedValues(row, index);
    const missing = REQUIRED_COLUMNS.filter((column) => !value[column]);
    if (missing.length > 0) {
      quarantine('MISSING_REQUIRED_FIELD', `Falta ${missing.join(' y ')}`);
      continue;
    }
    if (!Upc.isValid(value.UpcCode)) {
      quarantine(
        'INVALID_UPC',
        `UpcCode "${value.UpcCode}" no tiene exactamente 12 dígitos`,
      );
      continue;
    }
    const dateAdded = parseUtcTimestamp(value.DateAdded);
    const updatedDate = parseUtcTimestamp(value.UpdatedDate);
    const invalidDates = DATE_COLUMNS.filter(
      (column) => !parseUtcTimestamp(value[column]),
    );
    if (!dateAdded || !updatedDate) {
      quarantine(
        'INVALID_DATE',
        invalidDates
          .map(
            (column) =>
              `${column} "${value[column]}" no es una fecha UTC ISO 8601 válida`,
          )
          .join('; '),
      );
      continue;
    }

    const owner = subCategoryOwners.get(value.SubCategoryCode);
    if (owner && owner.category !== value.CategoryCode) {
      quarantine(
        'SUBCATEGORY_CATEGORY_MISMATCH',
        `La subcategoría ${value.SubCategoryCode} pertenece a la categoría ${owner.category} (línea ${owner.line}), no a ${value.CategoryCode}`,
      );
      continue;
    }
    const loadedAt = loadedUpcs.get(value.UpcCode);
    if (loadedAt !== undefined) {
      quarantine(
        'DUPLICATE_UPC',
        `UpcCode ${value.UpcCode} repetido: se conserva la línea ${loadedAt}`,
      );
      continue;
    }

    if (!owner) {
      subCategoryOwners.set(value.SubCategoryCode, {
        category: value.CategoryCode,
        line: row.lineNumber,
      });
    }
    loadedUpcs.set(value.UpcCode, row.lineNumber);
    result.entries.push({
      lineNumber: row.lineNumber,
      sourceId: parseSourceId(value.Id),
      upcCode: value.UpcCode,
      upcDescription: value.UpcDescription || null,
      categoryCode: value.CategoryCode,
      subCategoryCode: value.SubCategoryCode,
      dateAdded,
      updatedDate,
      addedBy: value.AddedBy,
      modifiedBy: value.ModifiedBy,
    });
    if (
      CATALOG_COLUMNS.some(
        (column) => value[column] !== row.fields[index[column]],
      )
    ) {
      result.normalizedLines.push(row.lineNumber);
    }
    if (updatedDate < dateAdded) {
      result.warnings.push({
        lineNumber: row.lineNumber,
        message: `UpdatedDate (${value.UpdatedDate}) es anterior a DateAdded (${value.DateAdded})`,
      });
    }
  }
  return result;
}

function columnIndexes(header: string[]): Record<CatalogColumn, number> {
  const missing = CATALOG_COLUMNS.filter((column) => !header.includes(column));
  if (missing.length > 0) {
    throw new CatalogFormatError(
      `Faltan columnas en el encabezado del CSV: ${missing.join(', ')}`,
    );
  }
  return Object.fromEntries(
    CATALOG_COLUMNS.map((column) => [column, header.indexOf(column)]),
  ) as Record<CatalogColumn, number>;
}

/** Recorta los espacios de todos los campos y pasa los códigos a mayúsculas. */
function normalizedValues(
  row: RawCatalogRow,
  index: Record<CatalogColumn, number>,
): Record<CatalogColumn, string> {
  return Object.fromEntries(
    CATALOG_COLUMNS.map((column) => {
      const value = row.fields[index[column]].trim();
      return [
        column,
        CODE_COLUMNS.includes(column) ? value.toUpperCase() : value,
      ];
    }),
  ) as Record<CatalogColumn, string>;
}

/** El Id del CSV es una referencia no única; si no es un entero válido, queda vacío. */
function parseSourceId(value: string): number | null {
  if (!/^\d+$/.test(value)) {
    return null;
  }
  const id = Number(value);
  return id <= MAX_SOURCE_ID ? id : null;
}
