-- "Gura Zânei Măseluță": one row per draw. Only a hash of the email/phone is stored.
-- The unique key allows one attempt per contact per clinic day.

CREATE TABLE "ToothAttempt" (
    "id" TEXT NOT NULL,
    "venueId" TEXT NOT NULL,
    "contactKey" VARCHAR(64) NOT NULL,
    "dayKey" VARCHAR(10) NOT NULL,
    "toothIndex" INTEGER NOT NULL,
    "outcome" VARCHAR(8) NOT NULL,
    "prizeId" TEXT,
    "claimCode" VARCHAR(16),
    "claimedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ToothAttempt_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ToothAttempt_claimCode_key" ON "ToothAttempt"("claimCode");
CREATE UNIQUE INDEX "ToothAttempt_venueId_contactKey_dayKey_key" ON "ToothAttempt"("venueId", "contactKey", "dayKey");
CREATE INDEX "ToothAttempt_venueId_createdAt_idx" ON "ToothAttempt"("venueId", "createdAt");
CREATE INDEX "ToothAttempt_prizeId_idx" ON "ToothAttempt"("prizeId");

ALTER TABLE "ToothAttempt" ADD CONSTRAINT "ToothAttempt_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "Venue"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
