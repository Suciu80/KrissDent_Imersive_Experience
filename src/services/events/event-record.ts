import type { BrandLocale } from "@/configuration/brand";
import { maxProductImageBytes, mergeLocalized, readLocalized } from "@/services/catalog/product-record";
import { sourceText } from "@/services/catalog/menu-text";
import type { LocalizedText } from "@/services/catalog/types";

export const eventStatuses = ["draft", "published", "unpublished", "cancelled"] as const;
export type EventStatus = (typeof eventStatuses)[number];

export const eventTextLimits = {
  title: 200,
  description: 4000,
  location: 240,
  coverAlt: 200,
  bookingUrl: 500,
} as const;

export type EventTextInput = {
  ro: string;
  en: string;
  hu: string;
  it: string;
};

export type EventWriteInput = {
  title: EventTextInput;
  description: EventTextInput;
  location: EventTextInput;
  coverAlt: EventTextInput;
  eventDate: string;
  eventTime: string;
  bookingUrl: string;
};

export type StoredEventContent = {
  title: LocalizedText;
  description: LocalizedText;
  location: LocalizedText;
  coverAlt: LocalizedText;
  eventDate: string;
  eventTime: string;
  bookingUrl: string | null;
  status: EventStatus;
};

export type PublicEventView = {
  id: string;
  title: LocalizedText;
  description: LocalizedText;
  location: LocalizedText;
  coverAlt: LocalizedText;
  eventDate: string;
  eventTime: string;
  coverSrc: string | null;
  coverWidth: number | null;
  coverHeight: number | null;
  bookingUrl: string | null;
};

export type PublicEventCopy = {
  title: string;
  description: string;
  location: string;
  dateLabel: string;
  date: string;
  timeLabel: string;
  time: string;
  locationLabel: string;
  alt: string;
  bookingLabel: string;
  bookingUrl: string | null;
  coverSrc: string | null;
  coverWidth: number | null;
  coverHeight: number | null;
};

const localeTags: Record<BrandLocale, string> = {
  ro: "ro-RO",
  en: "en-GB",
  hu: "hu-HU",
  it: "it-IT",
};

const publicLabels: Record<BrandLocale, { date: string; time: string; location: string; booking: string }> = {
  ro: { date: "Dată", time: "Ora", location: "Locație", booking: "Rezervare sau contact" },
  en: { date: "Date", time: "Time", location: "Location", booking: "Booking or contact" },
  hu: { date: "Dátum", time: "Időpont", location: "Helyszín", booking: "Foglalás vagy kapcsolat" },
  it: { date: "Data", time: "Ora", location: "Luogo", booking: "Prenotazione o contatto" },
};

export function readEventStatus(value: unknown): EventStatus | null {
  return value === "draft" || value === "published" || value === "unpublished" || value === "cancelled" ? value : null;
}

export function isPublicEvent(status: EventStatus): boolean {
  return status === "published";
}

export function isEventDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) {
    return false;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function isEventTime(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function parseBookingLink(value: string): { ok: true; url: string | null } | { ok: false } {
  const trimmed = value.trim();
  if (!trimmed) {
    return { ok: true, url: null };
  }
  if (trimmed.length > eventTextLimits.bookingUrl || /[\u0000-\u001f\s]/.test(trimmed)) {
    return { ok: false };
  }
  let protocol = "";
  try {
    protocol = new URL(trimmed).protocol;
  } catch {
    return { ok: false };
  }
  if (protocol === "https:" || protocol === "http:") {
    const url = new URL(trimmed);
    if (!url.hostname || url.username || url.password) {
      return { ok: false };
    }
    return { ok: true, url: url.toString() };
  }
  if (protocol === "tel:") {
    const number = trimmed.slice(4);
    if (!/^\+?[0-9().-]{6,40}$/.test(number)) {
      return { ok: false };
    }
    return { ok: true, url: `tel:${number}` };
  }
  if (protocol === "mailto:") {
    const address = trimmed.slice(7);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
      return { ok: false };
    }
    return { ok: true, url: `mailto:${address}` };
  }
  return { ok: false };
}

export function planEventWrite(
  existing: StoredEventContent | null,
  input: EventWriteInput,
): { ok: true; content: StoredEventContent } | { ok: false; reason: "title" | "date" | "time" | "link" | "length" } {
  const title = applyText(existing?.title ?? null, input.title, eventTextLimits.title);
  const description = applyText(existing?.description ?? null, input.description, eventTextLimits.description);
  const location = applyText(existing?.location ?? null, input.location, eventTextLimits.location);
  const coverAlt = applyText(existing?.coverAlt ?? null, input.coverAlt, eventTextLimits.coverAlt);
  if (!title || !description || !location || !coverAlt) {
    return { ok: false, reason: "length" };
  }
  if (!title.ro?.trim()) {
    return { ok: false, reason: "title" };
  }
  const eventDate = input.eventDate.trim();
  const eventTime = input.eventTime.trim();
  if (!isEventDate(eventDate)) {
    return { ok: false, reason: "date" };
  }
  if (!isEventTime(eventTime)) {
    return { ok: false, reason: "time" };
  }
  const link = parseBookingLink(input.bookingUrl);
  if (!link.ok) {
    return { ok: false, reason: "link" };
  }
  return {
    ok: true,
    content: {
      title,
      description,
      location,
      coverAlt,
      eventDate,
      eventTime,
      bookingUrl: link.url,
      status: existing?.status ?? "draft",
    },
  };
}

export function planPublication(
  status: EventStatus,
  intent: "publish" | "unpublish",
): { ok: true; status: EventStatus; changed: boolean } | { ok: false; reason: "not_published" } {
  if (intent === "publish") {
    if (status === "published") {
      return { ok: true, status, changed: false };
    }
    return { ok: true, status: "published", changed: true };
  }
  if (status !== "published") {
    return { ok: false, reason: "not_published" };
  }
  return { ok: true, status: "unpublished", changed: true };
}

/** Keeps the event row and its audit history. A cancelled event is not public. */
export function planCancellation(status: EventStatus): { ok: true; status: "cancelled"; changed: boolean } {
  if (status === "cancelled") {
    return { ok: true, status: "cancelled", changed: false };
  }
  return { ok: true, status: "cancelled", changed: true };
}

export function planEventDeletion(confirm: string): { ok: true } | { ok: false; reason: "confirm" } {
  return confirm === "yes" ? { ok: true } : { ok: false, reason: "confirm" };
}

/** Clears a file chosen in the browser. The stored cover is left unchanged. */
export function discardUnsavedCover(fileName: string | null): { fileName: null; savedCoverChanged: false } {
  void fileName;
  return { fileName: null, savedCoverChanged: false };
}

export function coverDeleteTarget(input: { hasUnsavedPreview: boolean; hasSavedImage: boolean }): "preview" | "saved" | "none" {
  if (input.hasUnsavedPreview) {
    return "preview";
  }
  if (input.hasSavedImage) {
    return "saved";
  }
  return "none";
}

export function coverControlLabels(input: { hasUnsavedPreview: boolean; hasSavedImage: boolean }): {
  primary: "Adaugă imagine" | "Schimbă imaginea";
  delete: "Șterge imaginea" | null;
} {
  if (!input.hasUnsavedPreview && !input.hasSavedImage) {
    return { primary: "Adaugă imagine", delete: null };
  }
  return { primary: "Schimbă imaginea", delete: "Șterge imaginea" };
}

/**
 * The previous file stays in place until the database points at the new one.
 * A failed update deletes only the new, unreferenced file.
 */
export function planCoverCommit(input: {
  previousSrc: string | null;
  nextSrc: string;
  databaseUpdated: boolean;
}): { publicSrc: string | null; deleteFile: string | null } {
  if (!input.databaseUpdated) {
    return { publicSrc: input.previousSrc, deleteFile: input.nextSrc };
  }
  return {
    publicSrc: input.nextSrc,
    deleteFile: input.previousSrc && input.previousSrc !== input.nextSrc ? input.previousSrc : null,
  };
}

/** The stored file is removed only after the database no longer references it. */
export function planCoverClear(previousSrc: string | null, databaseCleared: boolean): { publicSrc: string | null; deleteFile: string | null } {
  if (!databaseCleared) {
    return { publicSrc: previousSrc, deleteFile: null };
  }
  return { publicSrc: null, deleteFile: previousSrc };
}

export function eventCoverPath(venueSlug: string, eventId: string, imageId: string): string | null {
  if (!isSlug(venueSlug) || !isEventId(eventId) || !/^[a-f0-9]{16}$/i.test(imageId)) {
    return null;
  }
  return `/media/${venueSlug}/events/${eventId}/${imageId}.webp`;
}

export function isEventCoverPath(src: string, venueSlug: string, eventId: string): boolean {
  if (!isSlug(venueSlug) || !isEventId(eventId)) {
    return false;
  }
  const pattern = new RegExp(`^/media/${escapeRegExp(venueSlug)}/events/${escapeRegExp(eventId)}/[a-f0-9]{16}\\.webp$`, "i");
  return pattern.test(src);
}

export function eventCoverLocation(
  src: string,
  venueSlug: string,
  eventId: string,
): { directory: string[]; filename: string } | null {
  if (!isEventCoverPath(src, venueSlug, eventId)) {
    return null;
  }
  const filename = src.slice(src.lastIndexOf("/") + 1);
  return { directory: ["media", venueSlug, "events", eventId], filename };
}

export function compareEvents(
  left: { eventDate: string; eventTime: string; createdAt: string },
  right: { eventDate: string; eventTime: string; createdAt: string },
): number {
  return left.eventDate.localeCompare(right.eventDate) || left.eventTime.localeCompare(right.eventTime) || left.createdAt.localeCompare(right.createdAt);
}

export function publicEventCopy(event: PublicEventView, locale: BrandLocale): PublicEventCopy | null {
  const title = sourceText(event.title, locale);
  if (!title) {
    return null;
  }
  const labels = publicLabels[locale];
  const link = event.bookingUrl ? parseBookingLink(event.bookingUrl) : { ok: true as const, url: null };
  const cover =
    event.coverSrc && event.coverWidth && event.coverHeight && event.coverSrc.startsWith("/media/") && !event.coverSrc.includes("..")
      ? event.coverSrc
      : null;
  return {
    title,
    description: sourceText(event.description, locale) ?? "",
    location: sourceText(event.location, locale) ?? "",
    dateLabel: labels.date,
    date: formatEventDate(event.eventDate, locale),
    timeLabel: labels.time,
    time: isEventTime(event.eventTime) ? event.eventTime : "",
    locationLabel: labels.location,
    alt: sourceText(event.coverAlt, locale) || title,
    bookingLabel: labels.booking,
    bookingUrl: link.ok ? link.url : null,
    coverSrc: cover,
    coverWidth: cover ? event.coverWidth : null,
    coverHeight: cover ? event.coverHeight : null,
  };
}

export function readEventText(value: unknown): LocalizedText {
  return readLocalized(value);
}

const coverTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

/** Client-side check before the existing server upload. Empty browser types are left to the byte check. */
export function coverSelectionError(file: { size: number; type: string }): string | null {
  const type = file.type.trim().toLowerCase();
  if (type && !coverTypes.has(type)) {
    return "Încarcă o imagine JPEG, PNG sau WebP de cel mult 5 MB.";
  }
  if (file.size > maxProductImageBytes) {
    return "Imaginea depășește 5 MB.";
  }
  if (file.size <= 0) {
    return "Încarcă o imagine JPEG, PNG sau WebP de cel mult 5 MB.";
  }
  return null;
}

export type EditorEvent = {
  id: string;
  status: EventStatus;
  eventDate: string;
  eventTime: string;
  bookingUrl: string;
  coverSrc: string | null;
  coverWidth: number | null;
  coverHeight: number | null;
  title: EventTextInput;
  description: EventTextInput;
  location: EventTextInput;
  coverAlt: EventTextInput;
};

export function toEditorEvent(row: {
  id: string;
  status: string;
  eventDate: string;
  eventTime: string;
  bookingUrl: string | null;
  coverSrc: string | null;
  coverWidth: number | null;
  coverHeight: number | null;
  title: unknown;
  description: unknown;
  location: unknown;
  coverAlt: unknown;
  venueSlug: string;
}): EditorEvent | null {
  const status = readEventStatus(row.status);
  if (!status) {
    return null;
  }
  const cover = row.coverSrc && isEventCoverPath(row.coverSrc, row.venueSlug, row.id) ? row.coverSrc : null;
  return {
    id: row.id,
    status,
    eventDate: row.eventDate,
    eventTime: row.eventTime,
    bookingUrl: row.bookingUrl ?? "",
    coverSrc: cover,
    coverWidth: cover ? row.coverWidth : null,
    coverHeight: cover ? row.coverHeight : null,
    title: textFields(readEventText(row.title)),
    description: textFields(readEventText(row.description)),
    location: textFields(readEventText(row.location)),
    coverAlt: textFields(readEventText(row.coverAlt)),
  };
}

function textFields(text: LocalizedText): EventTextInput {
  return {
    ro: text.ro ?? "",
    en: text.en ?? "",
    hu: text.hu ?? "",
    it: text.it ?? "",
  };
}

function applyText(existing: LocalizedText | null, input: EventTextInput, max: number): LocalizedText | null {
  const current = existing ?? readLocalized(null);
  for (const value of [input.ro, input.en, input.hu, input.it]) {
    if (value.trim().length > max) {
      return null;
    }
  }
  const romanian = input.ro.trim();
  return mergeLocalized(current, {
    ...(romanian ? { original: romanian, ro: romanian } : {}),
    en: input.en,
    hu: input.hu,
    it: input.it,
  });
}

function formatEventDate(value: string, locale: BrandLocale): string {
  if (!isEventDate(value)) {
    return "";
  }
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat(localeTags[locale], {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

function isSlug(value: string): boolean {
  return /^[a-z0-9-]+$/i.test(value);
}

function isEventId(value: string): boolean {
  return /^[a-z0-9]+$/i.test(value);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
