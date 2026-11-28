export type QuarantineReasonCode =
  | 'MALFORMED_ROW'
  | 'MISSING_REQUIRED_FIELD'
  | 'INVALID_UPC'
  | 'INVALID_DATE'
  | 'SUBCATEGORY_CATEGORY_MISMATCH'
  | 'DUPLICATE_UPC'
  | 'REJECTED_ON_SAVE';

export const QUARANTINE_REASON_LABELS: Record<QuarantineReasonCode, string> = {
  MALFORMED_ROW: 'Fila mal formada',
  MISSING_REQUIRED_FIELD: 'Campo obligatorio vacío',
  INVALID_UPC: 'UPC inválido',
  INVALID_DATE: 'Fecha inválida',
  SUBCATEGORY_CATEGORY_MISMATCH: 'Subcategoría de otra categoría',
  DUPLICATE_UPC: 'UPC duplicado',
  REJECTED_ON_SAVE: 'Rechazada al registrar',
};

/** Fila que no se carga: se guarda con su texto original y el motivo (ADR-0007). */
export interface QuarantinedRow {
  lineNumber: number;
  rawRow: string;
  reasonCode: QuarantineReasonCode;
  reason: string;
}
