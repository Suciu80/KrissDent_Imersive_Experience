-- One published cover for the gallery and a separate brewery-story collection.
-- Product, price, gallery rows, and access-control rows are not changed.

ALTER TABLE "GalleryPhoto" ADD COLUMN "cover" BOOLEAN NOT NULL DEFAULT false;

CREATE UNIQUE INDEX "GalleryPhoto_one_cover" ON "GalleryPhoto"("venueId") WHERE "cover" = true;

CREATE TABLE "BreweryStoryPhoto" (
    "id" TEXT NOT NULL,
    "venueId" TEXT NOT NULL,
    "title" JSONB NOT NULL,
    "caption" JSONB NOT NULL,
    "imageSrc" VARCHAR(240) NOT NULL,
    "imageWidth" INTEGER NOT NULL,
    "imageHeight" INTEGER NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "status" VARCHAR(16) NOT NULL DEFAULT 'draft',
    "cover" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BreweryStoryPhoto_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "BreweryStoryPhoto_venueId_status_idx" ON "BreweryStoryPhoto"("venueId", "status");
CREATE INDEX "BreweryStoryPhoto_venueId_sortOrder_idx" ON "BreweryStoryPhoto"("venueId", "sortOrder");
CREATE UNIQUE INDEX "BreweryStoryPhoto_one_cover" ON "BreweryStoryPhoto"("venueId") WHERE "cover" = true;

ALTER TABLE "BreweryStoryPhoto" ADD CONSTRAINT "BreweryStoryPhoto_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "Venue"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "BreweryStoryPhoto" ADD CONSTRAINT "BreweryStoryPhoto_status_check" CHECK ("status" IN ('draft', 'published'));
ALTER TABLE "BreweryStoryPhoto" ADD CONSTRAINT "BreweryStoryPhoto_size_check" CHECK ("imageWidth" > 0 AND "imageHeight" > 0);
