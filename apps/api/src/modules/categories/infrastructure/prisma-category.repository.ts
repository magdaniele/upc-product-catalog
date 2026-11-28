import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import {
  CategoryRepository,
  CategoryView,
} from '../application/category.repository';

@Injectable()
export class PrismaCategoryRepository implements CategoryRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAll(): Promise<CategoryView[]> {
    return this.prisma.category.findMany({
      select: { code: true, name: true },
      orderBy: { code: 'asc' },
    });
  }

  async exists(code: string): Promise<boolean> {
    return (await this.prisma.category.count({ where: { code } })) > 0;
  }

  async insertIfAbsent(code: string): Promise<boolean> {
    // INSERT ... ON CONFLICT DO NOTHING: idempotente y sin carreras.
    const { count } = await this.prisma.category.createMany({
      data: [{ code }],
      skipDuplicates: true,
    });
    return count > 0;
  }
}
