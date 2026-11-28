import { toUtcIsoString } from '../../../shared/presentation/utc-date';
import { PersistedProduct } from '../domain/product';

/** Producto en JSON: nombres de la API y fechas UTC sin milisegundos. */
export interface ProductResponse {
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

export function toProductResponse(product: PersistedProduct): ProductResponse {
  return {
    id: product.id,
    sourceId: product.sourceId,
    upcCode: product.upcCode,
    upcDescription: product.upcDescription,
    categoryCode: product.categoryCode,
    subCategoryCode: product.subCategoryCode,
    dateAdded: toUtcIsoString(product.dateAdded),
    updatedDate: toUtcIsoString(product.updatedDate),
    addedBy: product.addedBy,
    modifiedBy: product.modifiedBy,
  };
}
