-- One cover image per venue menu category. Product rows are not changed.

CREATE TABLE "MenuCategoryCover" (
    "id" TEXT NOT NULL,
    "venueId" TEXT NOT NULL,
    "categoryKey" VARCHAR(40) NOT NULL,
    "imageSrc" VARCHAR(240) NOT NULL,
    "imageWidth" INTEGER NOT NULL,
    "imageHeight" INTEGER NOT NULL,
    "objectPosition" VARCHAR(40) NOT NULL DEFAULT 'center',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MenuCategoryCover_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "MenuCategoryCover_venueId_categoryKey_key" ON "MenuCategoryCover"("venueId", "categoryKey");

ALTER TABLE "MenuCategoryCover" ADD CONSTRAINT "MenuCategoryCover_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "Venue"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "MenuCategoryCover" ADD CONSTRAINT "MenuCategoryCover_size_check" CHECK ("imageWidth" > 0 AND "imageHeight" > 0);
ALTER TABLE "MenuCategoryCover" ADD CONSTRAINT "MenuCategoryCover_position_check" CHECK ("objectPosition" IN ('center', 'center top', 'center bottom', 'left center', 'right center'));
