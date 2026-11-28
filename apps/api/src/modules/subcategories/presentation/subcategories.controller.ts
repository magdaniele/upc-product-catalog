import { Controller, Get, Param } from '@nestjs/common';
import { SubcategoriesService } from '../application/subcategories.service';
import { SubcategoryView } from '../application/subcategory.repository';

@Controller('categories/:categoryCode/subcategories')
export class SubcategoriesController {
  constructor(private readonly subcategories: SubcategoriesService) {}

  /** GET /categories/:categoryCode/subcategories: solo lectura (HU-02 #6). */
  @Get()
  findByCategory(
    @Param('categoryCode') categoryCode: string,
  ): Promise<SubcategoryView[]> {
    return this.subcategories.findByCategory(categoryCode);
  }
}
