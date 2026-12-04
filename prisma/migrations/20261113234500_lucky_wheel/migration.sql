-- Prize catalog and the general public presentation code.
-- The spin engine, participant identity, and redemption records are not part of this migration.

CREATE TABLE "WheelPrize" (
    "id" TEXT NOT NULL,
    "venueId" TEXT NOT NULL,
    "kind" VARCHAR(16) NOT NULL,
    "name" JSONB NOT NULL,
    "description" JSONB NOT NULL,
    "quantity" INTEGER NOT NULL,
    "weight" INTEGER NOT NULL DEFAULT 1,
    "validFrom" TIMESTAMP(3),
    "validUntil" TIMESTAMP(3),
    "active" BOOLEAN NOT NULL DEFAULT false,
    "imageSrc" VARCHAR(180),
    "imageWidth" INTEGER,
    "imageHeight" INTEGER,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "replacedById" TEXT,
    "archivedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WheelPrize_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "VenuePresentation" (
    "id" TEXT NOT NULL,
    "venueId" TEXT NOT NULL,
    "publicToken" VARCHAR(64) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VenuePresentation_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "VenuePresentation_venueId_key" ON "VenuePresentation"("venueId");
CREATE UNIQUE INDEX "VenuePresentation_publicToken_key" ON "VenuePresentation"("publicToken");
CREATE INDEX "WheelPrize_venueId_kind_archivedAt_idx" ON "WheelPrize"("venueId", "kind", "archivedAt");
CREATE INDEX "WheelPrize_venueId_sortOrder_idx" ON "WheelPrize"("venueId", "sortOrder");
CREATE UNIQUE INDEX "WheelPrize_one_open_grand" ON "WheelPrize"("venueId") WHERE "kind" = 'grand' AND "archivedAt" IS NULL;

ALTER TABLE "WheelPrize" ADD CONSTRAINT "WheelPrize_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "Venue"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "VenuePresentation" ADD CONSTRAINT "VenuePresentation_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "Venue"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "WheelPrize" ADD CONSTRAINT "WheelPrize_kind_check" CHECK ("kind" IN ('ordinary', 'grand'));
ALTER TABLE "WheelPrize" ADD CONSTRAINT "WheelPrize_quantity_check" CHECK ("quantity" >= 0 AND "quantity" <= 100000);
ALTER TABLE "WheelPrize" ADD CONSTRAINT "WheelPrize_weight_check" CHECK ("weight" >= 0 AND "weight" <= 100);
ALTER TABLE "WheelPrize" ADD CONSTRAINT "WheelPrize_sort_check" CHECK ("sortOrder" >= 0 AND "sortOrder" <= 999);

INSERT INTO "Permission" ("key", "description") VALUES
    ('venue.lucky_wheel.manage', 'Manage lucky wheel prizes for one venue');

INSERT INTO "RolePermission" ("roleKey", "permissionKey") VALUES
    ('SUPER_ADMIN', 'venue.lucky_wheel.manage'),
    ('VENUE_ADMIN', 'venue.lucky_wheel.manage');
