-- CreateTable
CREATE TABLE "categories" (
    "code" TEXT NOT NULL,
    "name" TEXT,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "subcategories" (
    "code" TEXT NOT NULL,
    "category_code" TEXT NOT NULL,

    CONSTRAINT "subcategories_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "products" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "source_id" INTEGER,
    "upc_code" VARCHAR(12) NOT NULL,
    "upc_description" TEXT,
    "category_code" TEXT NOT NULL,
    "subcategory_code" TEXT NOT NULL,
    "date_added" TIMESTAMPTZ(3) NOT NULL,
    "updated_date" TIMESTAMPTZ(3) NOT NULL,
    "added_by" TEXT NOT NULL,
    "modified_by" TEXT NOT NULL,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "subcategories_category_code_code_key" ON "subcategories"("category_code", "code");

-- CreateIndex
CREATE UNIQUE INDEX "products_upc_code_key" ON "products"("upc_code");

-- CreateIndex
CREATE INDEX "products_category_code_subcategory_code_idx" ON "products"("category_code", "subcategory_code");

-- AddForeignKey
ALTER TABLE "subcategories" ADD CONSTRAINT "subcategories_category_code_fkey" FOREIGN KEY ("category_code") REFERENCES "categories"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_category_code_subcategory_code_fkey" FOREIGN KEY ("category_code", "subcategory_code") REFERENCES "subcategories"("category_code", "code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- SQL manual: Prisma no modela restricciones CHECK y su diff las ignora.
-- UPC de exactamente 12 dígitos; el dígito verificador no se valida (ADR-0004).
ALTER TABLE "products" ADD CONSTRAINT "products_upc_code_check" CHECK ("upc_code" ~ '^[0-9]{12}$');

-- Los códigos de categoría y subcategoría son obligatorios: no se admiten vacíos.
ALTER TABLE "categories" ADD CONSTRAINT "categories_code_check" CHECK (btrim("code") <> '');

ALTER TABLE "subcategories" ADD CONSTRAINT "subcategories_code_check" CHECK (btrim("code") <> '');
