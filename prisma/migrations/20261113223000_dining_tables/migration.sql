-- Venue tables with a reprintable QR token. Existing calls, accounts, products, and media stay in place.

CREATE TABLE "DiningTable" (
    "id" TEXT NOT NULL,
    "venueId" TEXT NOT NULL,
    "label" VARCHAR(40) NOT NULL,
    "publicToken" VARCHAR(64) NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DiningTable_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DiningTable_publicToken_key" ON "DiningTable"("publicToken");
CREATE UNIQUE INDEX "DiningTable_venueId_label_key" ON "DiningTable"("venueId", "label");
CREATE INDEX "DiningTable_venueId_active_idx" ON "DiningTable"("venueId", "active");

ALTER TABLE "DiningTable" ADD CONSTRAINT "DiningTable_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "Venue"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DiningTable" ADD CONSTRAINT "DiningTable_label_check" CHECK (char_length(btrim("label")) >= 1);

ALTER TABLE "WaiterCall" ADD COLUMN "tableId" TEXT;
CREATE INDEX "WaiterCall_tableId_status_idx" ON "WaiterCall"("tableId", "status");
CREATE UNIQUE INDEX "WaiterCall_pending_table_key" ON "WaiterCall"("tableId") WHERE "status" = 'pending' AND "tableId" IS NOT NULL;

ALTER TABLE "WaiterCall" ADD CONSTRAINT "WaiterCall_tableId_fkey" FOREIGN KEY ("tableId") REFERENCES "DiningTable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO "Permission" ("key", "description") VALUES
    ('venue.tables.manage', 'Create and update dining tables for one venue');

INSERT INTO "RolePermission" ("roleKey", "permissionKey") VALUES
    ('SUPER_ADMIN', 'venue.tables.manage'),
    ('VENUE_ADMIN', 'venue.tables.manage');
