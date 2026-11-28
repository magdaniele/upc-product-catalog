import { BusinessRuleError } from '../../../shared/domain/domain-error';
import { Upc } from './upc';

export interface ProductData {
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

/** Producto del catálogo con las invariantes del enunciado. */
export class Product implements Readonly<ProductData> {
  /** UUID interno; null mientras el producto no se ha guardado. */
  readonly id: string | null;
  readonly sourceId: number | null;
  readonly upcCode: string;
  readonly upcDescription: string | null;
  readonly categoryCode: string;
  readonly subCategoryCode: string;
  readonly dateAdded: Date;
  readonly updatedDate: Date;
  readonly addedBy: string;
  readonly modifiedBy: string;

  private constructor(data: ProductData, id: string | null) {
    this.id = id;
    this.sourceId = data.sourceId;
    this.upcCode = data.upcCode;
    this.upcDescription = data.upcDescription;
    this.categoryCode = data.categoryCode;
    this.subCategoryCode = data.subCategoryCode;
    this.dateAdded = data.dateAdded;
    this.updatedDate = data.updatedDate;
    this.addedBy = data.addedBy;
    this.modifiedBy = data.modifiedBy;
  }

  /** upcCode, categoryCode y subCategoryCode son obligatorios; el UPC tiene 12 dígitos. */
  static create(data: ProductData, id: string | null = null): Product {
    return new Product(
      {
        ...data,
        upcCode: Upc.create(data.upcCode).value,
        upcDescription: data.upcDescription?.trim() || null,
        categoryCode: required(data.categoryCode, 'categoryCode'),
        subCategoryCode: required(data.subCategoryCode, 'subCategoryCode'),
        dateAdded: validDate(data.dateAdded, 'dateAdded'),
        updatedDate: validDate(data.updatedDate, 'updatedDate'),
      },
      id,
    );
  }

  hasSameDataAs(other: Product): boolean {
    return (
      this.sourceId === other.sourceId &&
      this.upcCode === other.upcCode &&
      this.upcDescription === other.upcDescription &&
      this.categoryCode === other.categoryCode &&
      this.subCategoryCode === other.subCategoryCode &&
      this.dateAdded.getTime() === other.dateAdded.getTime() &&
      this.updatedDate.getTime() === other.updatedDate.getTime() &&
      this.addedBy === other.addedBy &&
      this.modifiedBy === other.modifiedBy
    );
  }
}

/** Producto leído o guardado en la base de datos: siempre tiene id. */
export type PersistedProduct = Product & { readonly id: string };

function required(value: string, field: string): string {
  const trimmed = value.trim();
  if (!trimmed) {
    throw new BusinessRuleError(`${field} es obligatorio`);
  }
  return trimmed;
}

function validDate(value: Date, field: string): Date {
  if (Number.isNaN(value.getTime())) {
    throw new BusinessRuleError(`${field} no es una fecha válida`);
  }
  return value;
}
