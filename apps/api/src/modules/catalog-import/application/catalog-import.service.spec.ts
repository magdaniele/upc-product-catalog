import { join } from 'node:path';
import { ConfigModule } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import {
  createIsolatedDatabase,
  IsolatedDatabase,
} from '../../../../test/support/isolated-database';
import { PrismaService } from '../../../prisma/prisma.service';
import { CatalogImportModule } from '../catalog-import.module';
import { CatalogImportService } from './catalog-import.service';

const CSV_PATH = join(__dirname, '../../../../../../data/productos.csv');

// Carga real de data/productos.csv contra PostgreSQL, en un esquema temporal.
describe('CatalogImportService con PostgreSQL', () => {
  let db: IsolatedDatabase;
  let moduleRef: TestingModule;
  let service: CatalogImportService;

  beforeAll(async () => {
    db = await createIsolatedDatabase();
    moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [() => ({ CATALOG_CSV_PATH: CSV_PATH })],
        }),
        CatalogImportModule,
      ],
    })
      .overrideProvider(PrismaService)
      .useValue(db.prisma)
      .compile();
    service = moduleRef.get(CatalogImportService);
  }, 30_000);

  afterAll(async () => {
    await moduleRef?.close();
    await db?.drop();
  });

  async function expectCatalogState(): Promise<void> {
    const { prisma } = db;
    expect(await prisma.category.count()).toBe(5);
    expect(await prisma.subCategory.count()).toBe(17);
    expect(await prisma.product.count()).toBe(109);
    expect(await prisma.quarantinedRow.count()).toBe(11);
    const repeatedUpcs = await prisma.product.groupBy({
      by: ['upcCode'],
      having: { upcCode: { _count: { gt: 1 } } },
    });
    expect(repeatedUpcs).toEqual([]);
  }

  it('carga cada fila en el catálogo o en la cuarentena', async () => {
    const summary = await service.run();

    expect(summary.totalRows).toBe(120);
    expect(summary.categories).toEqual({
      created: 5,
      updated: 0,
      unchanged: 0,
    });
    expect(summary.subCategories).toEqual({
      created: 17,
      updated: 0,
      unchanged: 0,
    });
    expect(summary.products).toEqual({
      created: 109,
      updated: 0,
      unchanged: 0,
    });
    expect(summary.quarantined).toHaveLength(11);
    await expectCatalogState();

    const { prisma } = db;
    const leadingZero = await prisma.product.findUniqueOrThrow({
      where: { upcCode: '010433218194' },
    });
    expect(leadingZero.sourceId).toBe(102);
    expect(await prisma.product.count({ where: { sourceId: 50 } })).toBe(2);
    const malformed = await prisma.quarantinedRow.findUniqueOrThrow({
      where: { lineNumber: 116 },
    });
    expect(malformed).toMatchObject({
      reasonCode: 'MALFORMED_ROW',
      rawRow:
        '118,Cereal Maíz Azucarado 500g, Pack 2,930103105183,SNK,SNK-GAL,2026-03-10T15:20:00Z,2026-04-02T18:45:00Z,jlopez,jlopez',
    });
  }, 30_000);

  it('es idempotente: la segunda ejecución no crea ni actualiza nada', async () => {
    const idsBefore = await db.prisma.product.findMany({
      select: { id: true },
      orderBy: { upcCode: 'asc' },
    });

    const summary = await service.run();

    expect(summary.categories).toEqual({
      created: 0,
      updated: 0,
      unchanged: 5,
    });
    expect(summary.subCategories).toEqual({
      created: 0,
      updated: 0,
      unchanged: 17,
    });
    expect(summary.products).toEqual({
      created: 0,
      updated: 0,
      unchanged: 109,
    });
    expect(summary.quarantined).toHaveLength(11);
    await expectCatalogState();
    await expect(
      db.prisma.product.findMany({
        select: { id: true },
        orderBy: { upcCode: 'asc' },
      }),
    ).resolves.toEqual(idsBefore);
  }, 30_000);

  it('el CSV prevalece sobre los cambios hechos en la base de datos', async () => {
    await db.prisma.product.update({
      where: { upcCode: '010433218194' },
      data: { upcDescription: 'Descripción cambiada' },
    });

    const summary = await service.run();

    expect(summary.products).toEqual({
      created: 0,
      updated: 1,
      unchanged: 108,
    });
    await expect(
      db.prisma.product.findUniqueOrThrow({
        where: { upcCode: '010433218194' },
      }),
    ).resolves.toMatchObject({ upcDescription: 'Agua Mineral 1.5L' });
    await expectCatalogState();
  }, 30_000);
});
