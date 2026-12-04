import "server-only";

import { connection } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { getDatabase } from "@/database/client";
import {
  compareEvents,
  isEventCoverPath,
  parseBookingLink,
  publicEventCopy,
  readEventText,
  type PublicEventView,
} from "@/services/events/event-record";

const venueSlug = "krissdent";

export async function publishedEvents(): Promise<PublicEventView[]> {
  await connection();
  try {
    const rows = await getDatabase().event.findMany({
      where: { status: "published", venue: { slug: venueSlug } },
      orderBy: [{ eventDate: "asc" }, { eventTime: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        title: true,
        description: true,
        location: true,
        coverAlt: true,
        eventDate: true,
        eventTime: true,
        coverSrc: true,
        coverWidth: true,
        coverHeight: true,
        bookingUrl: true,
        createdAt: true,
        venue: { select: { slug: true } },
      },
    });
    const events = rows.flatMap((row) => {
      const event = toPublicEvent(row);
      return event ? [event] : [];
    });
    events.sort(compareEvents);
    return events.map(({ createdAt: _createdAt, ...event }) => event);
  } catch (error) {
    unstable_rethrow(error);
    return [];
  }
}

function toPublicEvent(row: {
  id: string;
  title: unknown;
  description: unknown;
  location: unknown;
  coverAlt: unknown;
  eventDate: string;
  eventTime: string;
  coverSrc: string | null;
  coverWidth: number | null;
  coverHeight: number | null;
  bookingUrl: string | null;
  createdAt: Date;
  venue: { slug: string };
}): (PublicEventView & { createdAt: string }) | null {
  const link = row.bookingUrl ? parseBookingLink(row.bookingUrl) : { ok: true as const, url: null };
  const cover = row.coverSrc && isEventCoverPath(row.coverSrc, row.venue.slug, row.id) ? row.coverSrc : null;
  const event: PublicEventView & { createdAt: string } = {
    id: row.id,
    title: readEventText(row.title),
    description: readEventText(row.description),
    location: readEventText(row.location),
    coverAlt: readEventText(row.coverAlt),
    eventDate: row.eventDate,
    eventTime: row.eventTime,
    coverSrc: cover,
    coverWidth: cover ? row.coverWidth : null,
    coverHeight: cover ? row.coverHeight : null,
    bookingUrl: link.ok ? link.url : null,
    createdAt: row.createdAt.toISOString(),
  };
  return publicEventCopy(event, "ro") ? event : null;
}
