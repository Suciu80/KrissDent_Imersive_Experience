-- Additive video table. Product, Price, Event, and GalleryPhoto rows are not changed.

CREATE TABLE "VenueVideo" (
    "id" TEXT NOT NULL,
    "venueId" TEXT NOT NULL,
    "title" JSONB NOT NULL,
    "description" JSONB NOT NULL,
    "sourceKind" VARCHAR(16) NOT NULL,
    "videoSrc" VARCHAR(240) NOT NULL,
    "videoWidth" INTEGER NOT NULL,
    "videoHeight" INTEGER NOT NULL,
    "coverSrc" VARCHAR(240),
    "coverWidth" INTEGER,
    "coverHeight" INTEGER,
    "sortOrder" INTEGER NOT NULL,
    "status" VARCHAR(16) NOT NULL DEFAULT 'draft',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VenueVideo_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "VenueVideo_venueId_status_idx" ON "VenueVideo"("venueId", "status");
CREATE INDEX "VenueVideo_venueId_sortOrder_idx" ON "VenueVideo"("venueId", "sortOrder");

ALTER TABLE "VenueVideo" ADD CONSTRAINT "VenueVideo_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "Venue"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "VenueVideo" ADD CONSTRAINT "VenueVideo_status_check" CHECK ("status" IN ('draft', 'published'));
ALTER TABLE "VenueVideo" ADD CONSTRAINT "VenueVideo_source_check" CHECK ("sourceKind" IN ('file', 'youtube'));
ALTER TABLE "VenueVideo" ADD CONSTRAINT "VenueVideo_size_check" CHECK ("videoWidth" > 0 AND "videoHeight" > 0);
ALTER TABLE "VenueVideo" ADD CONSTRAINT "VenueVideo_cover_check" CHECK (
    ("coverSrc" IS NULL AND "coverWidth" IS NULL AND "coverHeight" IS NULL)
    OR ("coverSrc" IS NOT NULL AND "coverWidth" > 0 AND "coverHeight" > 0)
);
