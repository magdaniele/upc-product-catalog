import type { Product, ProductAudit, ProductInput, SubCategory } from './types';

export type ProductField = keyof ProductInput;
export type FieldErrors = Partial<Record<ProductField, string>>;

export interface ProductFormValues {
  upcCode: string;
  upcDescription: string;
  categoryCode: string;
  subCategoryCode: string;
}

export const PRODUCT_FIELDS: readonly ProductField[] = [
  'upcCode',
  'upcDescription',
  'categoryCode',
  'subCategoryCode',
];

export const UPC_LENGTH = 12;
const UPC_FORMAT = /^\d{12}$/;

export function emptyProductForm(): ProductFormValues {
  return { upcCode: '', upcDescription: '', categoryCode: '', subCategoryCode: '' };
}

export function productToForm(product: Product): ProductFormValues {
  return {
    upcCode: product.upcCode,
    upcDescription: product.upcDescription ?? '',
    categoryCode: product.categoryCode,
    subCategoryCode: product.subCategoryCode,
  };
}

export function formToInput(values: ProductFormValues): ProductInput {
  return {
    upcCode: values.upcCode.trim(),
    upcDescription: values.upcDescription.trim() || null,
    categoryCode: values.categoryCode,
    subCategoryCode: values.subCategoryCode,
  };
}

interface ValidationContext {
  /** UPC de los demás productos (HU-02 #5); null si el listado no se pudo cargar. */
  takenUpcs: ReadonlySet<string> | null;
  /** Subcategorías de la categoría elegida; null mientras cargan. */
  subcategories: readonly SubCategory[] | null;
}

/** Validación del Front (HU-02 #4, #5 y #6). La API repite las reglas con 400 y 409. */
export function validateProductForm(
  values: ProductFormValues,
  { takenUpcs, subcategories }: ValidationContext,
): FieldErrors {
  const errors: FieldErrors = {};
  const upc = values.upcCode.trim();
  if (!upc) {
    errors.upcCode = 'El UPC (upcCode) es obligatorio.';
  } else if (!UPC_FORMAT.test(upc)) {
    errors.upcCode = `El UPC debe tener exactamente ${UPC_LENGTH} dígitos numéricos.`;
  } else if (takenUpcs?.has(upc)) {
    errors.upcCode = `El UPC ${upc} ya existe en el catálogo.`;
  }

  if (!values.categoryCode) {
    errors.categoryCode = 'La categoría (categoryCode) es obligatoria.';
  }
  if (!values.subCategoryCode) {
    errors.subCategoryCode = 'La subcategoría (subCategoryCode) es obligatoria.';
  } else if (subcategories && !subcategories.some((item) => item.code === values.subCategoryCode)) {
    errors.subCategoryCode = 'La subcategoría no pertenece a la categoría elegida.';
  }
  return errors;
}

/** Ubica cada mensaje 400/409 de la API en su campo; el resto va arriba del formulario. */
export function assignApiMessages(messages: readonly string[]): {
  fields: FieldErrors;
  general: string[];
} {
  const fields: FieldErrors = {};
  const general: string[] = [];
  for (const message of messages) {
    const field =
      PRODUCT_FIELDS.find((name) => message.startsWith(`${name} `)) ??
      (message.startsWith('La subcategoría')
        ? 'subCategoryCode'
        : message.startsWith('El UPC')
          ? 'upcCode'
          : undefined);
    if (field && !fields[field]) {
      fields[field] = message;
    } else {
      general.push(message);
    }
  }
  return { fields, general };
}

/**
 * Verbo de la edición: PUT reemplaza el producto cuando cambia su UPC, su categoría o su
 * subcategoría; PATCH cuando solo cambia la descripción. null si no hay cambios.
 */
export function editMethod(original: Product, input: ProductInput): 'PUT' | 'PATCH' | null {
  if (
    input.upcCode !== original.upcCode ||
    input.categoryCode !== original.categoryCode ||
    input.subCategoryCode !== original.subCategoryCode
  ) {
    return 'PUT';
  }
  return input.upcDescription !== (original.upcDescription?.trim() || null) ? 'PATCH' : null;
}

/** Auditoría que el formulario muestra y envía (HU-02 #7). */
export function auditFor(original: Product | null, username: string, now: string): ProductAudit {
  return {
    dateAdded: original?.dateAdded ?? now,
    addedBy: original?.addedBy ?? username,
    updatedDate: now,
    modifiedBy: username,
  };
}
