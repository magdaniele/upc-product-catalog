import { PersistedProduct, Product } from './product';

/** Puerto de persistencia de productos. */
export abstract class ProductRepository {
  abstract findAll(): Promise<PersistedProduct[]>;

  /** null si no existe o si el id no es un UUID. */
  abstract findById(id: string): Promise<PersistedProduct | null>;

  abstract findByUpc(upcCode: string): Promise<PersistedProduct | null>;

  /** Lanza ConflictError si el UPC ya existe. */
  abstract create(product: Product): Promise<PersistedProduct>;

  /** Lanza ConflictError si el UPC pertenece a otro producto. */
  abstract update(id: string, product: Product): Promise<PersistedProduct>;

  /** Sustituye los datos del producto que tiene el mismo UPC (carga inicial). */
  abstract updateByUpc(product: Product): Promise<void>;

  /** Devuelve el producto borrado, o null si no existía. */
  abstract delete(id: string): Promise<PersistedProduct | null>;
}
