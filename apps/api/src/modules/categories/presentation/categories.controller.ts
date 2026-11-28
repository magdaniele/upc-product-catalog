import { Controller, Get } from '@nestjs/common';
import { CategoriesService } from '../application/categories.service';
import { CategoryView } from '../application/category.repository';

@Controller('categories')
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  /** GET /categories: solo lectura, admin y manager (HU-02 #6). */
  @Get()
  findAll(): Promise<CategoryView[]> {
    return this.categories.findAll();
  }
}
