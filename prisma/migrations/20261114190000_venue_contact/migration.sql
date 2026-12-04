-- Venue contact details. One row per venue. Facebook stays empty until an administrator saves a page URL.

CREATE TABLE "VenueContact" (
    "id" TEXT NOT NULL,
    "venueId" TEXT NOT NULL,
    "phone" VARCHAR(40),
    "address" VARCHAR(240),
    "openingHours" JSONB NOT NULL DEFAULT '{}',
    "facebookUrl" VARCHAR(500),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VenueContact_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "VenueContact_venueId_key" ON "VenueContact"("venueId");

ALTER TABLE "VenueContact" ADD CONSTRAINT "VenueContact_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "Venue"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO "VenueContact" ("id", "venueId", "phone", "address", "openingHours", "facebookUrl", "createdAt", "updatedAt")
SELECT
    'csikisor-contact',
    "id",
    '+40 741 777 711',
    'Strada Covaci nr. 6, București, România.',
    '{"ro":"Luni – Joi: 15:00 – 00:00\nVineri – Sâmbătă: 15:00 – 02:00\nDuminică: 12:00 – 00:00","en":"Monday – Thursday: 15:00 – 00:00\nFriday – Saturday: 15:00 – 02:00\nSunday: 12:00 – 00:00","hu":"Hétfő – Csütörtök: 15:00 – 00:00\nPéntek – Szombat: 15:00 – 02:00\nVasárnap: 12:00 – 00:00","it":"Lunedì – Giovedì: 15:00 – 00:00\nVenerdì – Sabato: 15:00 – 02:00\nDomenica: 12:00 – 00:00"}'::jsonb,
    NULL,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM "Venue"
WHERE "slug" = 'csikisor'
  AND NOT EXISTS (SELECT 1 FROM "VenueContact" WHERE "VenueContact"."venueId" = "Venue"."id");
