import { Injectable } from '@nestjs/common';
import { BusinessRuleError } from '../../../shared/domain/domain-error';
import { WriteOutcome } from '../../../shared/domain/write-outcome';
import { CategoryRepository, CategoryView } from './category.repository';

@Injectable()
export class CategoriesService {
  constructor(private readonly categories: CategoryRepository) {}

  /** Consulta de solo lectura para las listas del formulario (HU-02 #6). */
  findAll(): Promise<CategoryView[]> {
    return this.categories.findAll();
  }

  exists(code: string): Promise<boolean> {
    return this.categories.exists(code);
  }

  /** Alta idempotente que usa la carga inicial: crea la categoría si no existe. */
  async ensure(code: string): Promise<Exclude<WriteOutcome, 'updated'>> {
    if (!code.trim()) {
      throw new BusinessRuleError('El código de la categoría es obligatorio');
    }
    return (await this.categories.insertIfAbsent(code))
      ? 'created'
      : 'unchanged';
  }
}
