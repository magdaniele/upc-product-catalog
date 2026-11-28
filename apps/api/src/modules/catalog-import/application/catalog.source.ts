import { CatalogFile } from '../domain/catalog-file';

/** Puerto técnico: origen de las filas crudas del catálogo (ADR-0007). */
export abstract class CatalogSource {
  abstract read(): Promise<CatalogFile>;
}
