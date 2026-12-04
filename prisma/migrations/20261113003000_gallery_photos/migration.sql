-- Additive gallery table. Product, Price, Event, and access-control rows are not changed.

CREATE TABLE "GalleryPhoto" (
    "id" TEXT NOT NULL,
    "venueId" TEXT NOT NULL,
    "title" JSONB NOT NULL,
    "caption" JSONB NOT NULL,
    "imageSrc" VARCHAR(240) NOT NULL,
    "imageWidth" INTEGER NOT NULL,
    "imageHeight" INTEGER NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "status" VARCHAR(16) NOT NULL DEFAULT 'draft',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GalleryPhoto_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "GalleryPhoto_venueId_status_idx" ON "GalleryPhoto"("venueId", "status");
CREATE INDEX "GalleryPhoto_venueId_sortOrder_idx" ON "GalleryPhoto"("venueId", "sortOrder");

ALTER TABLE "GalleryPhoto" ADD CONSTRAINT "GalleryPhoto_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "Venue"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "GalleryPhoto" ADD CONSTRAINT "GalleryPhoto_status_check" CHECK ("status" IN ('draft', 'published'));
ALTER TABLE "GalleryPhoto" ADD CONSTRAINT "GalleryPhoto_size_check" CHECK ("imageWidth" > 0 AND "imageHeight" > 0);
