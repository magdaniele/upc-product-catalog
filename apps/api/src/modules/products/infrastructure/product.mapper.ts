import type {
  Prisma,
  Product as ProductRecord,
} from '../../../generated/prisma/client';
import { PersistedProduct, Product } from '../domain/product';

/** Traducción entre el modelo de Prisma y el dominio. */
export const productMapper = {
  toDomain(record: ProductRecord): PersistedProduct {
    return Product.create(
      {
        sourceId: record.sourceId,
        upcCode: record.upcCode,
        upcDescription: record.upcDescription,
        categoryCode: record.categoryCode,
        subCategoryCode: record.subCategoryCode,
        dateAdded: record.dateAdded,
        updatedDate: record.updatedDate,
        addedBy: record.addedBy,
        modifiedBy: record.modifiedBy,
      },
      record.id,
    ) as PersistedProduct;
  },

  toPersistence(product: Product): Prisma.ProductUncheckedCreateInput {
    return {
      sourceId: product.sourceId,
      upcCode: product.upcCode,
      upcDescription: product.upcDescription,
      categoryCode: product.categoryCode,
      subCategoryCode: product.subCategoryCode,
      dateAdded: product.dateAdded,
      updatedDate: product.updatedDate,
      addedBy: product.addedBy,
      modifiedBy: product.modifiedBy,
    };
  },
};
