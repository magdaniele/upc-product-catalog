import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../../../shared/domain/authenticated-user';
import { Role } from '../../../shared/domain/role';
import {
  CurrentUser,
  Roles,
} from '../../../shared/presentation/auth.decorators';
import { ProductsService } from '../application/products.service';
import { ProductDto } from './product.dto';
import { ProductResponse, toProductResponse } from './product.response';

/** CRUD de productos (HU-02). Consultar: admin y manager; modificar: solo admin (HU-04). */
@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  async findAll(): Promise<ProductResponse[]> {
    const products = await this.products.findAll();
    return products.map((product) => toProductResponse(product));
  }

  @Get(':id')
  async findOne(@Param('id') id: string): Promise<ProductResponse> {
    return toProductResponse(await this.products.findById(id));
  }

  @Post()
  @Roles(Role.Admin)
  async create(
    @Body() body: ProductDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ProductResponse> {
    return toProductResponse(await this.products.create(body, user.username));
  }

  @Put(':id')
  @Roles(Role.Admin)
  replace(
    @Param('id') id: string,
    @Body() body: ProductDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ProductResponse> {
    return this.update(id, body, user);
  }

  @Patch(':id')
  @Roles(Role.Admin)
  async update(
    @Param('id') id: string,
    @Body() body: ProductDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ProductResponse> {
    return toProductResponse(
      await this.products.update(id, body, user.username),
    );
  }

  /** Borrado "desde un enlace de la tabla", como lo define el enunciado (ADR-0006 #7). */
  @Get(':id/delete')
  @Roles(Role.Admin)
  removeFromLink(@Param('id') id: string): Promise<ProductResponse> {
    return this.remove(id);
  }

  @Delete(':id')
  @Roles(Role.Admin)
  async remove(@Param('id') id: string): Promise<ProductResponse> {
    return toProductResponse(await this.products.delete(id));
  }
}
