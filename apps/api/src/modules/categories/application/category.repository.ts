/** Categoría tal como la consultan los formularios. */
export interface CategoryView {
  code: string;
  name: string | null;
}

/** Puerto de persistencia de categorías. */
export abstract class CategoryRepository {
  abstract findAll(): Promise<CategoryView[]>;

  abstract exists(code: string): Promise<boolean>;

  /** Inserta la categoría si no existe. Devuelve true si la creó. */
  abstract insertIfAbsent(code: string): Promise<boolean>;
}
