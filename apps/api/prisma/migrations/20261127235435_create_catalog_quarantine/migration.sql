-- CreateTable
CREATE TABLE "catalog_quarantine" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "line_number" INTEGER NOT NULL,
    "raw_row" TEXT NOT NULL,
    "reason_code" TEXT NOT NULL,
    "reason" TEXT NOT NULL,

    CONSTRAINT "catalog_quarantine_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "catalog_quarantine_line_number_key" ON "catalog_quarantine"("line_number");
