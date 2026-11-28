import {
  createIsolatedDatabase,
  IsolatedDatabase,
} from '../../test/support/isolated-database';
import { Prisma, PrismaClient } from '../generated/prisma/client';

// Pruebas del modelo de HU-01 contra PostgreSQL real (DATABASE_URL de apps/api/.env).
// Las migraciones se aplican en un esquema temporal que se elimina al terminar.

const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const audit = {
  dateAdded: new Date('2026-03-10T15:20:00Z'),
  updatedDate: new Date('2026-04-02T18:45:00Z'),
  addedBy: 'mrivera',
  modifiedBy: 'mrivera',
};

function product(
  upcCode: string,
  overrides: Partial<Prisma.ProductUncheckedCreateInput> = {},
): Prisma.ProductUncheckedCreateInput {
  return {
    upcCode,
    upcDescription: 'Agua Mineral 1.5L',
    categoryCode: 'BEB',
    subCategoryCode: 'BEB-AGU',
    ...audit,
    ...overrides,
  };
}

describe('Modelo del catálogo (HU-01) en PostgreSQL', () => {
  let db: IsolatedDatabase;
  let prisma: PrismaClient;
  let schema: string;

  beforeAll(async () => {
    db = await createIsolatedDatabase();
    ({ prisma, schema } = db);
    await prisma.category.createMany({
      data: [{ code: 'BEB' }, { code: 'LAC' }],
    });
    await prisma.subCategory.createMany({
      data: [
        { code: 'BEB-AGU', categoryCode: 'BEB' },
        { code: 'LAC-LEC', categoryCode: 'LAC' },
      ],
    });
  }, 30_000);

  afterAll(async () => {
    await db?.drop();
  });

  describe('estructura creada por la migración', () => {
    it('usa UUID para el id, VARCHAR(12) para el UPC y fechas con zona horaria', async () => {
      const columns = await prisma.$queryRaw<
        {
          table: string;
          column: string;
          type: string;
          length: number | null;
          nullable: string;
          default: string | null;
        }[]
      >`
        SELECT table_name::text AS "table", column_name::text AS "column",
               data_type::text AS "type", character_maximum_length::int AS "length",
               is_nullable::text AS "nullable", column_default::text AS "default"
        FROM information_schema.columns
        WHERE table_schema = ${schema}`;
      const column = (table: string, name: string) =>
        columns.find((c) => c.table === table && c.column === name);

      expect(column('products', 'id')).toMatchObject({
        type: 'uuid',
        nullable: 'NO',
        default: 'gen_random_uuid()',
      });
      expect(column('products', 'upc_code')).toMatchObject({
        type: 'character varying',
        length: 12,
        nullable: 'NO',
      });
      expect(column('products', 'source_id')).toMatchObject({
        type: 'integer',
        nullable: 'YES',
      });
      expect(column('products', 'upc_description')).toMatchObject({
        nullable: 'YES',
      });
      for (const name of ['date_added', 'updated_date']) {
        expect(column('products', name)).toMatchObject({
          type: 'timestamp with time zone',
          nullable: 'NO',
        });
      }
      for (const name of ['added_by', 'modified_by']) {
        expect(column('products', name)).toMatchObject({ nullable: 'NO' });
      }
    });

    it('declara las claves primarias, las foráneas y las restricciones CHECK', async () => {
      const rows = await prisma.$queryRaw<
        { name: string; definition: string }[]
      >`
        SELECT c.conname::text AS name, pg_get_constraintdef(c.oid) AS definition
        FROM pg_constraint c
        JOIN pg_namespace n ON n.oid = c.connamespace
        WHERE n.nspname = ${schema}`;
      const constraints = Object.fromEntries(
        rows.map((row) => [row.name, row.definition]),
      );

      expect(constraints).toMatchObject({
        categories_pkey: 'PRIMARY KEY (code)',
        subcategories_pkey: 'PRIMARY KEY (code)',
        products_pkey: 'PRIMARY KEY (id)',
      });
      expect(constraints.subcategories_category_code_fkey).toMatch(
        /^FOREIGN KEY \(category_code\) REFERENCES (\S+\.)?categories\(code\) ON UPDATE CASCADE ON DELETE RESTRICT$/,
      );
      expect(constraints.products_category_code_subcategory_code_fkey).toMatch(
        /^FOREIGN KEY \(category_code, subcategory_code\) REFERENCES (\S+\.)?subcategories\(category_code, code\) ON UPDATE CASCADE ON DELETE RESTRICT$/,
      );
      expect(constraints.products_upc_code_check).toContain("'^[0-9]{12}$'");
      expect(constraints.categories_code_check).toContain('btrim(code)');
      expect(constraints.subcategories_code_check).toContain('btrim(code)');
      expect(constraints.users_role_check).toContain("'manager'");
    });

    it('crea los índices únicos y el de la clave foránea compuesta', async () => {
      const rows = await prisma.$queryRaw<
        { name: string; definition: string }[]
      >`
        SELECT indexname::text AS name, indexdef AS definition
        FROM pg_indexes
        WHERE schemaname = ${schema}`;
      const indexes = Object.fromEntries(
        rows.map((row) => [row.name, row.definition]),
      );

      expect(indexes.products_upc_code_key).toMatch(
        /^CREATE UNIQUE INDEX .* \(upc_code\)$/,
      );
      expect(indexes.subcategories_category_code_code_key).toMatch(
        /^CREATE UNIQUE INDEX .* \(category_code, code\)$/,
      );
      expect(indexes.products_category_code_subcategory_code_idx).toMatch(
        /^CREATE INDEX .* \(category_code, subcategory_code\)$/,
      );
      expect(indexes.catalog_quarantine_line_number_key).toMatch(
        /^CREATE UNIQUE INDEX .* \(line_number\)$/,
      );
      expect(indexes.users_username_key).toMatch(
        /^CREATE UNIQUE INDEX .* \(username\)$/,
      );
    });
  });

  describe('categorías y subcategorías', () => {
    it('crea una categoría con sus subcategorías y recorre la jerarquía', async () => {
      await prisma.category.create({
        data: {
          code: 'PAN',
          subCategories: { create: [{ code: 'PAN-MOL' }, { code: 'PAN-DUL' }] },
        },
      });
      await prisma.product.create({
        data: product('863794026546', {
          upcDescription: 'Pan Integral 600g',
          categoryCode: 'PAN',
          subCategoryCode: 'PAN-MOL',
        }),
      });

      const category = await prisma.category.findUniqueOrThrow({
        where: { code: 'PAN' },
        include: {
          subCategories: {
            include: { products: true },
            orderBy: { code: 'asc' },
          },
        },
      });
      expect(category.subCategories.map((s) => s.code)).toEqual([
        'PAN-DUL',
        'PAN-MOL',
      ]);
      expect(category.subCategories[1].products.map((p) => p.upcCode)).toEqual([
        '863794026546',
      ]);

      const subCategory = await prisma.subCategory.findUniqueOrThrow({
        where: { code: 'PAN-MOL' },
        include: { category: true },
      });
      expect(subCategory.category.code).toBe('PAN');
    });

    it('rechaza una subcategoría de una categoría que no existe', async () => {
      await expect(
        prisma.subCategory.create({
          data: { code: 'XXX-YYY', categoryCode: 'XXX' },
        }),
      ).rejects.toMatchObject({ code: 'P2003' });
    });

    it('no permite que un código de subcategoría pertenezca a dos categorías', async () => {
      await expect(
        prisma.subCategory.create({
          data: { code: 'LAC-LEC', categoryCode: 'BEB' },
        }),
      ).rejects.toMatchObject({ code: 'P2002' });
    });

    it('rechaza códigos de categoría vacíos', async () => {
      await expect(
        prisma.category.create({ data: { code: ' ' } }),
      ).rejects.toThrow(/categories_code_check/);
    });
  });

  describe('productos', () => {
    it('crea un producto con un id UUID generado por la base de datos', async () => {
      const created = await prisma.product.create({
        data: product('778100434956', {
          sourceId: 2,
          upcDescription: 'Leche Entera 1L',
          categoryCode: 'LAC',
          subCategoryCode: 'LAC-LEC',
        }),
      });

      expect(created.id).toMatch(UUID_V4);
      expect(created).toMatchObject({
        sourceId: 2,
        upcCode: '778100434956',
        upcDescription: 'Leche Entera 1L',
        categoryCode: 'LAC',
        subCategoryCode: 'LAC-LEC',
        ...audit,
      });
    });

    it('conserva los ceros iniciales del UPC', async () => {
      const { id } = await prisma.product.create({
        data: product('010433218194'),
      });

      const [row] = await prisma.$queryRaw<{ upc: string }[]>`
        SELECT upc_code AS upc FROM ${Prisma.raw(`"${schema}"."products"`)}
        WHERE id = ${id}::uuid`;
      expect(row.upc).toBe('010433218194');
    });

    it('acepta un UPC con el dígito verificador incorrecto (Id 106 del CSV)', async () => {
      await expect(
        prisma.product.create({ data: product('600133890832') }),
      ).resolves.toMatchObject({ upcCode: '600133890832' });
    });

    it('rechaza un UPC duplicado', async () => {
      await prisma.product.create({ data: product('731135748917') });

      await expect(
        prisma.product.create({
          data: product('731135748917', { sourceId: 101 }),
        }),
      ).rejects.toMatchObject({ code: 'P2002' });
    });

    it.each([
      ['11 dígitos', '10433218194'],
      ['notación científica', '4.24E+11'],
      ['una letra', '32871O122691'],
      ['espacios', ' 8637940265 '],
      ['un valor vacío', ''],
    ])('rechaza un UPC con %s', async (_caso, upcCode) => {
      await expect(
        prisma.product.create({ data: product(upcCode) }),
      ).rejects.toThrow(/products_upc_code_check/);
    });

    it('rechaza un UPC de más de 12 caracteres', async () => {
      await expect(
        prisma.product.create({ data: product('1234567890123') }),
      ).rejects.toThrow();
    });

    it('exige el UPC en la base de datos', async () => {
      await expect(
        prisma.$executeRawUnsafe(
          `INSERT INTO "${schema}"."products"
             (category_code, subcategory_code, date_added, updated_date, added_by, modified_by)
           VALUES ('BEB', 'BEB-AGU', now(), now(), 'test', 'test')`,
        ),
      ).rejects.toThrow(/upc_code/);
    });

    it('rechaza una subcategoría que no pertenece a la categoría del producto', async () => {
      await expect(
        prisma.product.create({
          data: product('166978480180', {
            categoryCode: 'BEB',
            subCategoryCode: 'LAC-LEC',
          }),
        }),
      ).rejects.toMatchObject({ code: 'P2003' });
    });

    it('impide cambiar la categoría sin cambiar a una subcategoría de esa categoría', async () => {
      const { id } = await prisma.product.create({
        data: product('779694383828'),
      });

      await expect(
        prisma.product.update({ where: { id }, data: { categoryCode: 'LAC' } }),
      ).rejects.toMatchObject({ code: 'P2003' });
    });

    it('admite el mismo Id de origen en varios productos', async () => {
      await prisma.product.create({
        data: product('779079762835', { sourceId: 50 }),
      });

      await expect(
        prisma.product.create({
          data: product('641395376723', { sourceId: 50 }),
        }),
      ).resolves.toMatchObject({ sourceId: 50 });
    });

    it('impide borrar una subcategoría que tiene productos', async () => {
      await prisma.subCategory.create({
        data: { code: 'BEB-JUG', categoryCode: 'BEB' },
      });
      await prisma.product.create({
        data: product('720000000001', { subCategoryCode: 'BEB-JUG' }),
      });

      await expect(
        prisma.subCategory.delete({ where: { code: 'BEB-JUG' } }),
      ).rejects.toMatchObject({ code: 'P2003' });
    });
  });
});
