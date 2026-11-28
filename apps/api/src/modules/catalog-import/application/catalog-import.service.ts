import { Injectable } from '@nestjs/common';
import { DomainError } from '../../../shared/domain/domain-error';
import {
  emptyWriteCounts,
  WriteCounts,
} from '../../../shared/domain/write-outcome';
import { CategoriesService } from '../../categories/application/categories.service';
import { ProductsService } from '../../products/application/products.service';
import { SubcategoriesService } from '../../subcategories/application/subcategories.service';
import {
  CatalogEntry,
  classifyCatalog,
  RowWarning,
} from '../domain/classify-catalog';
import { QuarantinedRow } from '../domain/quarantine';
import { CatalogSource } from './catalog.source';
import { QuarantineRepository } from './quarantine.repository';

export interface CatalogImportSummary {
  source: string;
  totalRows: number;
  categories: WriteCounts;
  subCategories: WriteCounts;
  products: WriteCounts;
  quarantined: QuarantinedRow[];
  warnings: RowWarning[];
  normalizedLines: number[];
}

/**
 * Carga inicial del catálogo (HU-01, ADR-0007). Escribe solo mediante los casos de uso
 * de categories, subcategories y products; su única tabla es la cuarentena.
 */
@Injectable()
export class CatalogImportService {
  constructor(
    private readonly source: CatalogSource,
    private readonly quarantine: QuarantineRepository,
    private readonly categories: CategoriesService,
    private readonly subcategories: SubcategoriesService,
    private readonly products: ProductsService,
  ) {}

  async run(): Promise<CatalogImportSummary> {
    // Fase 1: clasificar todas las filas sin escribir nada.
    const file = await this.source.read();
    const { entries, quarantined, warnings, normalizedLines } =
      classifyCatalog(file);
    const rawRows = new Map(file.rows.map((row) => [row.lineNumber, row.raw]));
    const rejected = [...quarantined];
    const reject = (entry: CatalogEntry, error: DomainError) =>
      rejected.push({
        lineNumber: entry.lineNumber,
        rawRow: rawRows.get(entry.lineNumber) ?? '',
        reasonCode: 'REJECTED_ON_SAVE',
        reason: error.message,
      });

    // Fase 2: registrar categorías, subcategorías y productos, en ese orden.
    // Un error de dominio manda las filas afectadas a cuarentena y la carga continúa.
    const categories = emptyWriteCounts();
    const failedCategories = new Map<string, DomainError>();
    for (const code of new Set(entries.map((entry) => entry.categoryCode))) {
      try {
        categories[await this.categories.ensure(code)]++;
      } catch (error) {
        failedCategories.set(code, domainErrorOrThrow(error));
      }
    }

    const subCategories = emptyWriteCounts();
    const failedSubCategories = new Map<string, DomainError>();
    const pairs = new Map(
      entries.map((entry) => [entry.subCategoryCode, entry.categoryCode]),
    );
    for (const [code, categoryCode] of pairs) {
      const categoryError = failedCategories.get(categoryCode);
      if (categoryError) {
        failedSubCategories.set(code, categoryError);
        continue;
      }
      try {
        subCategories[await this.subcategories.ensure(categoryCode, code)]++;
      } catch (error) {
        failedSubCategories.set(code, domainErrorOrThrow(error));
      }
    }

    const products = emptyWriteCounts();
    for (const entry of entries) {
      const previousError = failedSubCategories.get(entry.subCategoryCode);
      if (previousError) {
        reject(entry, previousError);
        continue;
      }
      try {
        products[await this.products.upsertFromCatalog(entry)]++;
      } catch (error) {
        reject(entry, domainErrorOrThrow(error));
      }
    }

    // Fase 3: reemplazar la cuarentena de la ejecución anterior.
    rejected.sort((a, b) => a.lineNumber - b.lineNumber);
    await this.quarantine.replaceAll(rejected);

    // Fase 4: resumen.
    return {
      source: file.source,
      totalRows: file.rows.length,
      categories,
      subCategories,
      products,
      quarantined: rejected,
      warnings,
      normalizedLines,
    };
  }
}

/** Los errores técnicos (base de datos caída, por ejemplo) detienen la carga. */
function domainErrorOrThrow(error: unknown): DomainError {
  if (error instanceof DomainError) {
    return error;
  }
  throw error;
}
