import { Injectable } from '@nestjs/common';
import {
  BusinessRuleError,
  ConflictError,
  NotFoundError,
} from '../../../shared/domain/domain-error';
import { WriteOutcome } from '../../../shared/domain/write-outcome';
import { SubcategoriesService } from '../../subcategories/application/subcategories.service';
import { PersistedProduct, Product, ProductData } from '../domain/product';
import { ProductRepository } from '../domain/product.repository';

/** Producto tal como viene del CSV, que es la fuente oficial (incluida su auditoría). */
export type CatalogProduct = ProductData;

/** Datos que el formulario puede enviar; la auditoría la fija el servidor (ADR-0006 #8). */
export interface ProductInput {
  upcCode: string;
  upcDescription?: string | null;
  categoryCode: string;
  subCategoryCode: string;
}

@Injectable()
export class ProductsService {
  constructor(
    private readonly products: ProductRepository,
    private readonly subcategories: SubcategoriesService,
  ) {}

  findAll(): Promise<PersistedProduct[]> {
    return this.products.findAll();
  }

  async findById(id: string): Promise<PersistedProduct> {
    const product = await this.products.findById(id);
    if (!product) {
      throw new NotFoundError(`El producto ${id} no existe`);
    }
    return product;
  }

  /** Alta desde la API: addedBy/modifiedBy son el usuario del token y las fechas, las del servidor. */
  async create(input: ProductInput, actor: string): Promise<PersistedProduct> {
    const now = currentSecond();
    const product = Product.create({
      sourceId: null,
      upcCode: input.upcCode,
      upcDescription: input.upcDescription ?? null,
      categoryCode: input.categoryCode,
      subCategoryCode: input.subCategoryCode,
      dateAdded: now,
      updatedDate: now,
      addedBy: actor,
      modifiedBy: actor,
    });
    await this.assertSubcategoryBelongsToCategory(product);
    await this.assertUpcIsFree(product.upcCode);
    return this.products.create(product);
  }

  /** Edición desde la API: conserva dateAdded y addedBy; la descripción omitida no cambia. */
  async update(
    id: string,
    input: ProductInput,
    actor: string,
  ): Promise<PersistedProduct> {
    const current = await this.findById(id);
    const product = Product.create(
      {
        sourceId: current.sourceId,
        upcCode: input.upcCode,
        upcDescription:
          input.upcDescription === undefined
            ? current.upcDescription
            : input.upcDescription,
        categoryCode: input.categoryCode,
        subCategoryCode: input.subCategoryCode,
        dateAdded: current.dateAdded,
        updatedDate: currentSecond(),
        addedBy: current.addedBy,
        modifiedBy: actor,
      },
      id,
    );
    await this.assertSubcategoryBelongsToCategory(product);
    if (product.upcCode !== current.upcCode) {
      await this.assertUpcIsFree(product.upcCode);
    }
    return this.products.update(id, product);
  }

  async delete(id: string): Promise<PersistedProduct> {
    const deleted = await this.products.delete(id);
    if (!deleted) {
      throw new NotFoundError(`El producto ${id} no existe`);
    }
    return deleted;
  }

  /**
   * Caso de uso de la carga inicial (ADR-0007): registra el producto por su UPC con
   * las mismas validaciones que la API. Si el UPC ya existe, prevalecen los datos del CSV.
   */
  async upsertFromCatalog(data: CatalogProduct): Promise<WriteOutcome> {
    const product = Product.create(data);
    await this.assertSubcategoryBelongsToCategory(product);

    const current = await this.products.findByUpc(product.upcCode);
    if (!current) {
      await this.products.create(product);
      return 'created';
    }
    if (current.hasSameDataAs(product)) {
      return 'unchanged';
    }
    await this.products.updateByUpc(product);
    return 'updated';
  }

  private async assertSubcategoryBelongsToCategory(
    product: Product,
  ): Promise<void> {
    const belongs = await this.subcategories.belongsToCategory(
      product.subCategoryCode,
      product.categoryCode,
    );
    if (!belongs) {
      throw new BusinessRuleError(
        `La subcategoría ${product.subCategoryCode} no pertenece a la categoría ${product.categoryCode}`,
      );
    }
  }

  private async assertUpcIsFree(upcCode: string): Promise<void> {
    if (await this.products.findByUpc(upcCode)) {
      throw new ConflictError(`El UPC ${upcCode} ya existe`);
    }
  }
}

/** Hora del servidor sin milisegundos, como el formato de fechas del enunciado. */
function currentSecond(): Date {
  return new Date(Math.floor(Date.now() / 1000) * 1000);
}
