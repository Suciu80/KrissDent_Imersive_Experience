-- Editable venue and redemption text for each prize. Existing prizes and probabilities stay in place.

ALTER TABLE "WheelPrize" ADD COLUMN "venueNote" JSONB NOT NULL DEFAULT '{}';
ALTER TABLE "WheelPrize" ADD COLUMN "redemptionTerms" JSONB NOT NULL DEFAULT '{}';
