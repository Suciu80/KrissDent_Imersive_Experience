-- Allow an event to be cancelled without removing its row.
-- Product and Price rows are not changed.

ALTER TABLE "Event" DROP CONSTRAINT "Event_status_check";
ALTER TABLE "Event" ADD CONSTRAINT "Event_status_check" CHECK (
    "status" IN ('draft', 'published', 'unpublished', 'cancelled')
);
