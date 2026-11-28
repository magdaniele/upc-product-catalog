/** Subcategoría tal como la consultan los formularios. */
export interface SubcategoryView {
  code: string;
  categoryCode: string;
}

/** Puerto de persistencia de subcategorías. */
export abstract class SubcategoryRepository {
  abstract findByCategory(categoryCode: string): Promise<SubcategoryView[]>;

  /** Inserta la subcategoría si su código no existe. Devuelve true si la creó. */
  abstract insertIfAbsent(categoryCode: string, code: string): Promise<boolean>;

  /** Categoría a la que pertenece la subcategoría, o null si no existe. */
  abstract findCategoryCode(code: string): Promise<string | null>;
}
