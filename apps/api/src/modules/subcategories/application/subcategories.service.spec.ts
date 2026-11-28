import {
  ConflictError,
  NotFoundError,
} from '../../../shared/domain/domain-error';
import { CategoriesService } from '../../categories/application/categories.service';
import { SubcategoriesService } from './subcategories.service';
import {
  SubcategoryRepository,
  SubcategoryView,
} from './subcategory.repository';

class InMemorySubcategoryRepository implements SubcategoryRepository {
  readonly owners = new Map<string, string>();

  findByCategory(categoryCode: string): Promise<SubcategoryView[]> {
    return Promise.resolve(
      [...this.owners]
        .filter(([, owner]) => owner === categoryCode)
        .map(([code, owner]) => ({ code, categoryCode: owner })),
    );
  }

  insertIfAbsent(categoryCode: string, code: string): Promise<boolean> {
    if (this.owners.has(code)) {
      return Promise.resolve(false);
    }
    this.owners.set(code, categoryCode);
    return Promise.resolve(true);
  }

  findCategoryCode(code: string): Promise<string | null> {
    return Promise.resolve(this.owners.get(code) ?? null);
  }
}

describe('SubcategoriesService', () => {
  let service: SubcategoriesService;

  beforeEach(() => {
    const categories = {
      exists: (code: string) => Promise.resolve(['BEB', 'LAC'].includes(code)),
    } as unknown as CategoriesService;
    service = new SubcategoriesService(
      new InMemorySubcategoryRepository(),
      categories,
    );
  });

  it('crea la subcategoría y, la segunda vez, no cambia nada', async () => {
    await expect(service.ensure('LAC', 'LAC-LEC')).resolves.toBe('created');
    await expect(service.ensure('LAC', 'LAC-LEC')).resolves.toBe('unchanged');
  });

  it('rechaza un código que ya pertenece a otra categoría', async () => {
    await service.ensure('LAC', 'LAC-LEC');

    await expect(service.ensure('BEB', 'LAC-LEC')).rejects.toThrow(
      ConflictError,
    );
  });

  it('indica si una subcategoría pertenece a una categoría', async () => {
    await service.ensure('LAC', 'LAC-LEC');

    await expect(service.belongsToCategory('LAC-LEC', 'LAC')).resolves.toBe(
      true,
    );
    await expect(service.belongsToCategory('LAC-LEC', 'BEB')).resolves.toBe(
      false,
    );
    await expect(service.belongsToCategory('XXX-YYY', 'LAC')).resolves.toBe(
      false,
    );
  });

  it('lista las subcategorías de una categoría y responde 404 si la categoría no existe', async () => {
    await service.ensure('LAC', 'LAC-LEC');
    await service.ensure('BEB', 'BEB-AGU');

    await expect(service.findByCategory('LAC')).resolves.toEqual([
      { code: 'LAC-LEC', categoryCode: 'LAC' },
    ]);
    await expect(service.findByCategory('XXX')).rejects.toThrow(
      new NotFoundError('La categoría XXX no existe'),
    );
  });
});
