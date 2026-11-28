/**
 * Contratos de la API (apps/api): mismos nombres y tipos que devuelve cada endpoint.
 * Las fechas llegan en UTC ISO 8601 sin milisegundos (2026-01-15T14:30:00Z).
 */

export type Role = 'admin' | 'manager';

/** GET /products y GET /products/:id. */
export interface Product {
  id: string;
  sourceId: number | null;
  upcCode: string;
  upcDescription: string | null;
  categoryCode: string;
  subCategoryCode: string;
  dateAdded: string;
  updatedDate: string;
  addedBy: string;
  modifiedBy: string;
}

/** GET /categories. */
export interface Category {
  code: string;
  name: string | null;
}

/** GET /categories/:categoryCode/subcategories. */
export interface SubCategory {
  code: string;
  categoryCode: string;
}

/** Campos editables del producto (ProductDto de la API). */
export interface ProductInput {
  upcCode: string;
  upcDescription: string | null;
  categoryCode: string;
  subCategoryCode: string;
}

/**
 * Auditoría que el formulario muestra y envía (HU-02 #7). La API la descarta y registra
 * la suya con el usuario del token y su propio reloj (ADR-0006 #8).
 */
export interface ProductAudit {
  dateAdded: string;
  addedBy: string;
  updatedDate: string;
  modifiedBy: string;
}
