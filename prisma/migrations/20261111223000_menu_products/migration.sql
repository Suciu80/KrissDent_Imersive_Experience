-- Additive menu tables. Existing access-control rows are not changed.

-- CreateTable
CREATE TABLE "Product" (
    "id" TEXT NOT NULL,
    "venueId" TEXT NOT NULL,
    "catalogProductId" VARCHAR(80) NOT NULL,
    "type" VARCHAR(16) NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "catalogOrder" INTEGER NOT NULL,
    "groupId" VARCHAR(80) NOT NULL,
    "groupName" JSONB NOT NULL,
    "groupSortOrder" INTEGER NOT NULL,
    "sectionId" VARCHAR(80) NOT NULL,
    "sectionName" JSONB NOT NULL,
    "sectionSortOrder" INTEGER NOT NULL,
    "name" JSONB NOT NULL,
    "description" JSONB NOT NULL,
    "ingredients" JSONB,
    "quantity" JSONB,
    "allergens" JSONB,
    "alcoholByVolume" JSONB,
    "images" JSONB NOT NULL,
    "videos" JSONB NOT NULL,
    "sourcePages" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Price" (
    "id" TEXT NOT NULL,
    "venueId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "amount" DECIMAL(10,2),
    "currency" VARCHAR(16) NOT NULL DEFAULT 'Lei',
    "original" VARCHAR(40),
    "priceUpdatedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Price_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Product_venueId_catalogProductId_key" ON "Product"("venueId", "catalogProductId");

-- CreateIndex
CREATE INDEX "Product_venueId_sectionId_idx" ON "Product"("venueId", "sectionId");

-- CreateIndex
CREATE INDEX "Product_venueId_catalogOrder_idx" ON "Product"("venueId", "catalogOrder");

-- CreateIndex
CREATE UNIQUE INDEX "Price_productId_key" ON "Price"("productId");

-- CreateIndex
CREATE UNIQUE INDEX "Price_venueId_productId_key" ON "Price"("venueId", "productId");

-- CreateIndex
CREATE INDEX "Price_venueId_idx" ON "Price"("venueId");

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "Venue"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Price" ADD CONSTRAINT "Price_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "Venue"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Price" ADD CONSTRAINT "Price_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
