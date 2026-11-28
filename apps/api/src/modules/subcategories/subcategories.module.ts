import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { CategoriesModule } from '../categories/categories.module';
import { SubcategoriesService } from './application/subcategories.service';
import { SubcategoryRepository } from './application/subcategory.repository';
import { PrismaSubcategoryRepository } from './infrastructure/prisma-subcategory.repository';
import { SubcategoriesController } from './presentation/subcategories.controller';

@Module({
  imports: [PrismaModule, CategoriesModule],
  controllers: [SubcategoriesController],
  providers: [
    SubcategoriesService,
    { provide: SubcategoryRepository, useClass: PrismaSubcategoryRepository },
  ],
  exports: [SubcategoriesService],
})
export class SubcategoriesModule {}
