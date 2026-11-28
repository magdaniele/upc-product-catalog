import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { CategoriesModule } from '../categories/categories.module';
import { ProductsModule } from '../products/products.module';
import { SubcategoriesModule } from '../subcategories/subcategories.module';
import { CatalogImportService } from './application/catalog-import.service';
import { CatalogSource } from './application/catalog.source';
import { QuarantineRepository } from './application/quarantine.repository';
import { CsvCatalogSource } from './infrastructure/csv-catalog.source';
import { PrismaQuarantineRepository } from './infrastructure/prisma-quarantine.repository';

/** Carga inicial del CSV (HU-01). Sin presentation: la ejecuta src/load.ts (ADR-0007). */
@Module({
  imports: [
    PrismaModule,
    CategoriesModule,
    SubcategoriesModule,
    ProductsModule,
  ],
  providers: [
    CatalogImportService,
    { provide: CatalogSource, useClass: CsvCatalogSource },
    { provide: QuarantineRepository, useClass: PrismaQuarantineRepository },
  ],
  exports: [CatalogImportService],
})
export class CatalogImportModule {}
