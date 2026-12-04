-- Additive event table. Product, Price, and access-control rows are not changed.

CREATE TABLE "Event" (
    "id" TEXT NOT NULL,
    "venueId" TEXT NOT NULL,
    "title" JSONB NOT NULL,
    "description" JSONB NOT NULL,
    "location" JSONB NOT NULL,
    "eventDate" VARCHAR(10) NOT NULL,
    "eventTime" VARCHAR(5) NOT NULL,
    "coverSrc" VARCHAR(240),
    "coverWidth" INTEGER,
    "coverHeight" INTEGER,
    "coverAlt" JSONB NOT NULL,
    "bookingUrl" VARCHAR(500),
    "status" VARCHAR(16) NOT NULL DEFAULT 'draft',
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Event_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Event_venueId_status_idx" ON "Event"("venueId", "status");
CREATE INDEX "Event_venueId_eventDate_idx" ON "Event"("venueId", "eventDate");

ALTER TABLE "Event" ADD CONSTRAINT "Event_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "Venue"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Event" ADD CONSTRAINT "Event_status_check" CHECK ("status" IN ('draft', 'published', 'unpublished'));
ALTER TABLE "Event" ADD CONSTRAINT "Event_date_check" CHECK ("eventDate" ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$');
ALTER TABLE "Event" ADD CONSTRAINT "Event_time_check" CHECK ("eventTime" ~ '^[0-9]{2}:[0-9]{2}$');
ALTER TABLE "Event" ADD CONSTRAINT "Event_cover_size_check" CHECK (
    ("coverWidth" IS NULL AND "coverHeight" IS NULL) OR ("coverWidth" > 0 AND "coverHeight" > 0)
);
