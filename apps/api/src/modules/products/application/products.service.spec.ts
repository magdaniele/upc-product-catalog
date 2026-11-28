import {
  BusinessRuleError,
  ConflictError,
  NotFoundError,
} from '../../../shared/domain/domain-error';
import { SubcategoriesService } from '../../subcategories/application/subcategories.service';
import { PersistedProduct, Product } from '../domain/product';
import { ProductRepository } from '../domain/product.repository';
import {
  CatalogProduct,
  ProductInput,
  ProductsService,
} from './products.service';

class InMemoryProductRepository implements ProductRepository {
  readonly items = new Map<string, PersistedProduct>();
  private nextId = 1;

  findAll(): Promise<PersistedProduct[]> {
    return Promise.resolve([...this.items.values()]);
  }

  findById(id: string): Promise<PersistedProduct | null> {
    return Promise.resolve(this.items.get(id) ?? null);
  }

  findByUpc(upcCode: string): Promise<PersistedProduct | null> {
    const found = [...this.items.values()].find((p) => p.upcCode === upcCode);
    return Promise.resolve(found ?? null);
  }

  create(product: Product): Promise<PersistedProduct> {
    const stored = withId(product, `id-${this.nextId++}`);
    this.items.set(stored.id, stored);
    return Promise.resolve(stored);
  }

  update(id: string, product: Product): Promise<PersistedProduct> {
    const stored = withId(product, id);
    this.items.set(id, stored);
    return Promise.resolve(stored);
  }

  async updateByUpc(product: Product): Promise<void> {
    const current = await this.findByUpc(product.upcCode);
    if (current) {
      this.items.set(current.id, withId(product, current.id));
    }
  }

  delete(id: string): Promise<PersistedProduct | null> {
    const current = this.items.get(id) ?? null;
    this.items.delete(id);
    return Promise.resolve(current);
  }
}

function withId(product: Product, id: string): PersistedProduct {
  return Product.create(product, id) as PersistedProduct;
}

const catalogProduct = (
  overrides: Partial<CatalogProduct> = {},
): CatalogProduct => ({
  sourceId: 102,
  upcCode: '010433218194',
  upcDescription: 'Agua Mineral 1.5L',
  categoryCode: 'BEB',
  subCategoryCode: 'BEB-AGU',
  dateAdded: new Date('2026-03-10T15:20:00Z'),
  updatedDate: new Date('2026-04-02T18:45:00Z'),
  addedBy: 'mrivera',
  modifiedBy: 'mrivera',
  ...overrides,
});

const input = (overrides: Partial<ProductInput> = {}): ProductInput => ({
  upcCode: '010433218194',
  upcDescription: 'Agua Mineral 1.5L',
  categoryCode: 'BEB',
  subCategoryCode: 'BEB-AGU',
  ...overrides,
});

describe('ProductsService', () => {
  let repository: InMemoryProductRepository;
  let service: ProductsService;

  beforeEach(() => {
    repository = new InMemoryProductRepository();
    // Las subcategorías del ejemplo empiezan por el código de su categoría.
    const belongsToCategory = (code: string, categoryCode: string) =>
      Promise.resolve(code.startsWith(`${categoryCode}-`));
    service = new ProductsService(repository, {
      belongsToCategory,
    } as unknown as SubcategoriesService);
  });

  describe('carga inicial (upsertFromCatalog)', () => {
    it('crea el producto y, con los mismos datos, no cambia nada', async () => {
      await expect(service.upsertFromCatalog(catalogProduct())).resolves.toBe(
        'created',
      );
      await expect(service.upsertFromCatalog(catalogProduct())).resolves.toBe(
        'unchanged',
      );
      expect(repository.items.size).toBe(1);
    });

    it('actualiza con los datos del CSV si el UPC ya existe', async () => {
      await service.upsertFromCatalog(catalogProduct());

      await expect(
        service.upsertFromCatalog(
          catalogProduct({ upcDescription: 'Agua Mineral 1.5L Pack 6' }),
        ),
      ).resolves.toBe('updated');
      const [stored] = repository.items.values();
      expect(stored.upcDescription).toBe('Agua Mineral 1.5L Pack 6');
    });

    it('rechaza una subcategoría que no pertenece a la categoría', async () => {
      await expect(
        service.upsertFromCatalog(
          catalogProduct({ subCategoryCode: 'LAC-LEC' }),
        ),
      ).rejects.toThrow(
        new BusinessRuleError(
          'La subcategoría LAC-LEC no pertenece a la categoría BEB',
        ),
      );
      expect(repository.items.size).toBe(0);
    });

    it.each([
      ['upcCode', { upcCode: ' ' }],
      ['categoryCode', { categoryCode: '' }],
      ['subCategoryCode', { subCategoryCode: '' }],
    ])('exige %s', async (field, overrides) => {
      await expect(
        service.upsertFromCatalog(catalogProduct(overrides)),
      ).rejects.toThrow(new BusinessRuleError(`${field} es obligatorio`));
    });
  });

  describe('CRUD de la API', () => {
    it('crea el producto con la auditoría del servidor', async () => {
      const before = Date.now();

      const created = await service.create(input(), 'admin@prueba.local');

      expect(created).toMatchObject({
        sourceId: null,
        upcCode: '010433218194',
        addedBy: 'admin@prueba.local',
        modifiedBy: 'admin@prueba.local',
      });
      expect(created.updatedDate).toEqual(created.dateAdded);
      expect(created.dateAdded.getUTCMilliseconds()).toBe(0);
      expect(created.dateAdded.getTime()).toBeGreaterThanOrEqual(before - 1000);
      expect(created.dateAdded.getTime()).toBeLessThanOrEqual(Date.now());
    });

    it('rechaza un UPC que ya existe (409)', async () => {
      await service.create(input(), 'admin@prueba.local');

      await expect(
        service.create(input(), 'admin@prueba.local'),
      ).rejects.toThrow(new ConflictError('El UPC 010433218194 ya existe'));
    });

    it('rechaza una subcategoría de otra categoría (400)', async () => {
      await expect(
        service.create(
          input({ subCategoryCode: 'LAC-LEC' }),
          'admin@prueba.local',
        ),
      ).rejects.toThrow(BusinessRuleError);
    });

    it('edita: conserva el alta, actualiza la modificación y mantiene la descripción omitida', async () => {
      const created = await service.create(input(), 'admin@prueba.local');

      const updated = await service.update(
        created.id,
        {
          upcCode: '010433218194',
          categoryCode: 'BEB',
          subCategoryCode: 'BEB-GAS',
        },
        'otro.admin@prueba.local',
      );

      expect(updated).toMatchObject({
        id: created.id,
        subCategoryCode: 'BEB-GAS',
        upcDescription: 'Agua Mineral 1.5L',
        addedBy: 'admin@prueba.local',
        modifiedBy: 'otro.admin@prueba.local',
      });
      expect(updated.dateAdded).toEqual(created.dateAdded);
    });

    it('no permite cambiar al UPC de otro producto (409)', async () => {
      await service.create(input(), 'admin@prueba.local');
      const other = await service.create(
        input({ upcCode: '600133890832' }),
        'admin@prueba.local',
      );

      await expect(
        service.update(other.id, input(), 'admin@prueba.local'),
      ).rejects.toThrow(ConflictError);
    });

    it('elimina el producto y responde 404 si ya no existe', async () => {
      const created = await service.create(input(), 'admin@prueba.local');

      await expect(service.delete(created.id)).resolves.toMatchObject({
        id: created.id,
      });
      await expect(service.findById(created.id)).rejects.toThrow(NotFoundError);
      await expect(
        service.update(created.id, input(), 'admin@prueba.local'),
      ).rejects.toThrow(NotFoundError);
      await expect(service.delete(created.id)).rejects.toThrow(
        new NotFoundError(`El producto ${created.id} no existe`),
      );
    });
  });
});
