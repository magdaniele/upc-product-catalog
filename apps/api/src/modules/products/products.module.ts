import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { SubcategoriesModule } from '../subcategories/subcategories.module';
import { ProductsService } from './application/products.service';
import { ProductRepository } from './domain/product.repository';
import { PrismaProductRepository } from './infrastructure/prisma-product.repository';
import { ProductsController } from './presentation/products.controller';

@Module({
  imports: [PrismaModule, SubcategoriesModule],
  controllers: [ProductsController],
  providers: [
    ProductsService,
    { provide: ProductRepository, useClass: PrismaProductRepository },
  ],
  exports: [ProductsService],
})
export class ProductsModule {}
