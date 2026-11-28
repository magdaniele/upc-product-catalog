import { Injectable } from '@nestjs/common';
import { isPrismaError, PrismaErrorCode } from '../../../prisma/prisma-errors';
import { PrismaService } from '../../../prisma/prisma.service';
import { BusinessRuleError } from '../../../shared/domain/domain-error';
import {
  SubcategoryRepository,
  SubcategoryView,
} from '../application/subcategory.repository';

@Injectable()
export class PrismaSubcategoryRepository implements SubcategoryRepository {
  constructor(private readonly prisma: PrismaService) {}

  findByCategory(categoryCode: string): Promise<SubcategoryView[]> {
    return this.prisma.subCategory.findMany({
      where: { categoryCode },
      select: { code: true, categoryCode: true },
      orderBy: { code: 'asc' },
    });
  }

  async insertIfAbsent(categoryCode: string, code: string): Promise<boolean> {
    try {
      const { count } = await this.prisma.subCategory.createMany({
        data: [{ code, categoryCode }],
        skipDuplicates: true,
      });
      return count > 0;
    } catch (error) {
      if (isPrismaError(error, PrismaErrorCode.ForeignKeyConstraint)) {
        throw new BusinessRuleError(`La categoría ${categoryCode} no existe`);
      }
      throw error;
    }
  }

  async findCategoryCode(code: string): Promise<string | null> {
    const subCategory = await this.prisma.subCategory.findUnique({
      where: { code },
      select: { categoryCode: true },
    });
    return subCategory?.categoryCode ?? null;
  }
}
