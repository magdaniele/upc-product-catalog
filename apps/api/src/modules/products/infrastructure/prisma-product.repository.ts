import { Injectable } from '@nestjs/common';
import { isPrismaError, PrismaErrorCode } from '../../../prisma/prisma-errors';
import { PrismaService } from '../../../prisma/prisma.service';
import {
  BusinessRuleError,
  ConflictError,
} from '../../../shared/domain/domain-error';
import { PersistedProduct, Product } from '../domain/product';
import { ProductRepository } from '../domain/product.repository';
import { productMapper } from './product.mapper';

/** Un id que no es UUID no puede existir: se responde 404 sin consultar PostgreSQL. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class PrismaProductRepository implements ProductRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(): Promise<PersistedProduct[]> {
    const records = await this.prisma.product.findMany({
      orderBy: [{ upcDescription: 'asc' }, { upcCode: 'asc' }],
    });
    return records.map((record) => productMapper.toDomain(record));
  }

  async findById(id: string): Promise<PersistedProduct | null> {
    if (!UUID.test(id)) {
      return null;
    }
    const record = await this.prisma.product.findUnique({ where: { id } });
    return record ? productMapper.toDomain(record) : null;
  }

  async findByUpc(upcCode: string): Promise<PersistedProduct | null> {
    const record = await this.prisma.product.findUnique({ where: { upcCode } });
    return record ? productMapper.toDomain(record) : null;
  }

  async create(product: Product): Promise<PersistedProduct> {
    try {
      const record = await this.prisma.product.create({
        data: productMapper.toPersistence(product),
      });
      return productMapper.toDomain(record);
    } catch (error) {
      throw translate(error, product);
    }
  }

  async update(id: string, product: Product): Promise<PersistedProduct> {
    try {
      const record = await this.prisma.product.update({
        where: { id },
        data: productMapper.toPersistence(product),
      });
      return productMapper.toDomain(record);
    } catch (error) {
      throw translate(error, product);
    }
  }

  async updateByUpc(product: Product): Promise<void> {
    try {
      await this.prisma.product.update({
        where: { upcCode: product.upcCode },
        data: productMapper.toPersistence(product),
      });
    } catch (error) {
      throw translate(error, product);
    }
  }

  async delete(id: string): Promise<PersistedProduct | null> {
    if (!UUID.test(id)) {
      return null;
    }
    try {
      return productMapper.toDomain(
        await this.prisma.product.delete({ where: { id } }),
      );
    } catch (error) {
      if (isPrismaError(error, PrismaErrorCode.RecordNotFound)) {
        return null;
      }
      throw error;
    }
  }
}

/** Traduce las restricciones de la base de datos a errores de dominio (ADR-0005). */
function translate(error: unknown, product: Product): unknown {
  if (isPrismaError(error, PrismaErrorCode.UniqueConstraint)) {
    return new ConflictError(`El UPC ${product.upcCode} ya existe`);
  }
  if (isPrismaError(error, PrismaErrorCode.ForeignKeyConstraint)) {
    return new BusinessRuleError(
      `La subcategoría ${product.subCategoryCode} no pertenece a la categoría ${product.categoryCode}`,
    );
  }
  return error;
}
