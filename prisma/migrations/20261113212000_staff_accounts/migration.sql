-- Staff account state and empty waiter-call records. Existing accounts, products, prices, and media are unchanged.

ALTER TABLE "Membership" ADD COLUMN "active" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Membership" ADD COLUMN "revokedAt" TIMESTAMP(3);

UPDATE "Role" SET "name" = 'Ospătar' WHERE "key" = 'STAFF';

CREATE TABLE "WaiterCall" (
    "id" TEXT NOT NULL,
    "venueId" TEXT NOT NULL,
    "tableLabel" VARCHAR(40) NOT NULL,
    "status" VARCHAR(16) NOT NULL DEFAULT 'pending',
    "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acknowledgedAt" TIMESTAMP(3),
    "acknowledgedById" TEXT,

    CONSTRAINT "WaiterCall_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "WaiterCall_venueId_status_requestedAt_idx" ON "WaiterCall"("venueId", "status", "requestedAt");

ALTER TABLE "WaiterCall" ADD CONSTRAINT "WaiterCall_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "Venue"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "WaiterCall" ADD CONSTRAINT "WaiterCall_acknowledgedById_fkey" FOREIGN KEY ("acknowledgedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "WaiterCall" ADD CONSTRAINT "WaiterCall_status_check" CHECK ("status" IN ('pending', 'acknowledged'));
ALTER TABLE "WaiterCall" ADD CONSTRAINT "WaiterCall_acknowledgement_check" CHECK (
    ("status" = 'pending' AND "acknowledgedAt" IS NULL AND "acknowledgedById" IS NULL)
    OR ("status" = 'acknowledged' AND "acknowledgedAt" IS NOT NULL AND "acknowledgedById" IS NOT NULL)
);
