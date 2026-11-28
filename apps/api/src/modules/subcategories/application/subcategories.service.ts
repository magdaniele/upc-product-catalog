import { Injectable } from '@nestjs/common';
import {
  BusinessRuleError,
  ConflictError,
  NotFoundError,
} from '../../../shared/domain/domain-error';
import { WriteOutcome } from '../../../shared/domain/write-outcome';
import { CategoriesService } from '../../categories/application/categories.service';
import {
  SubcategoryRepository,
  SubcategoryView,
} from './subcategory.repository';

@Injectable()
export class SubcategoriesService {
  constructor(
    private readonly subcategories: SubcategoryRepository,
    private readonly categories: CategoriesService,
  ) {}

  /** Subcategorías de una categoría para el formulario (HU-02 #6); 404 si no existe. */
  async findByCategory(categoryCode: string): Promise<SubcategoryView[]> {
    if (!(await this.categories.exists(categoryCode))) {
      throw new NotFoundError(`La categoría ${categoryCode} no existe`);
    }
    return this.subcategories.findByCategory(categoryCode);
  }

  /**
   * Alta idempotente que usa la carga inicial. Un código de subcategoría pertenece
   * a una sola categoría: si ya existe en otra, se rechaza.
   */
  async ensure(
    categoryCode: string,
    code: string,
  ): Promise<Exclude<WriteOutcome, 'updated'>> {
    if (!code.trim()) {
      throw new BusinessRuleError(
        'El código de la subcategoría es obligatorio',
      );
    }
    if (await this.subcategories.insertIfAbsent(categoryCode, code)) {
      return 'created';
    }
    const owner = await this.subcategories.findCategoryCode(code);
    if (owner !== categoryCode) {
      throw new ConflictError(
        `La subcategoría ${code} pertenece a la categoría ${owner ?? 'desconocida'}, no a ${categoryCode}`,
      );
    }
    return 'unchanged';
  }

  async belongsToCategory(
    code: string,
    categoryCode: string,
  ): Promise<boolean> {
    return (await this.subcategories.findCategoryCode(code)) === categoryCode;
  }
}
