-- Admin-editable win chance and "who handed the prize over" for "Gura Zânei Măseluță".

ALTER TABLE "ToothAttempt" ADD COLUMN "claimedById" VARCHAR(40);

CREATE TABLE "ToothSetting" (
    "id" TEXT NOT NULL,
    "venueId" TEXT NOT NULL,
    "winBps" INTEGER NOT NULL DEFAULT 3000,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ToothSetting_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ToothSetting_venueId_key" ON "ToothSetting"("venueId");

ALTER TABLE "ToothSetting" ADD CONSTRAINT "ToothSetting_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "Venue"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
