"use server";

import { randomBytes } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import sharp from "sharp";
import { getDatabase } from "@/database/client";
import type { Prisma } from "@/database/generated/client";
import { requireAdminPrincipal, type AdminContext } from "@/services/auth/admin-session";
import { AUDIT_ACTIONS, buildAuditEntry } from "@/services/auth/audit";
import { AuthorizationError, assertAuthorized, type Principal } from "@/services/auth/authorization";
import { PERMISSIONS, ROLES } from "@/services/auth/permissions";
import { optimizeProductImage } from "@/services/catalog/product-image";
import { maxProductImageBytes, readLocalized, translationSource } from "@/services/catalog/product-record";
import {
  remainingCharacters,
  translateRomanian,
  translationConfigStatus,
  type StoredTranslation,
  type TranslationResult,
  type TranslationTarget,
} from "@/services/catalog/product-translation";
import { translationFailureMessage, translationSetupMessage } from "@/services/catalog/translation-messages";
import { readMonthlySourceCharacters, recordSourceCharacters } from "@/services/catalog/translation-usage";
import {
  eventCoverLocation,
  eventCoverPath,
  planCancellation,
  planCoverClear,
  planCoverCommit,
  planEventDeletion,
  planEventWrite,
  planPublication,
  readEventStatus,
  toEditorEvent,
  type EditorEvent,
  type EventTextInput,
  type EventWriteInput,
  type StoredEventContent,
} from "@/services/events/event-record";

export type EventSaveState =
  | { ok: true; message: string; syncKey: string; event?: EditorEvent }
  | { ok: false; error: string }
  | undefined;

export type EventTranslationField = { en: string; hu: string; it: string };

export type EventTranslationPreview = {
  ok: boolean;
  error?: string;
  title: EventTranslationField | null;
  description: EventTranslationField | null;
  location: EventTranslationField | null;
  coverAlt: EventTranslationField | null;
};

const denied = "Nu poți modifica evenimentele pentru această locație.";
const missing = "Acest eveniment nu a fost găsit.";
const failed = "Evenimentul nu a putut fi salvat.";
const usageUnread = "Consumul de traducere nu a putut fi citit. Nu s-a trimis nicio cerere.";
const invalidImage = "Încarcă o imagine JPEG, PNG sau WebP de cel mult 5 MB.";
const photoFailed = "Imaginea de copertă nu a putut fi salvată.";

const reasons = {
  title: "Titlul în română este obligatoriu.",
  date: "Introdu o dată validă.",
  time: "Introdu ora locală, de exemplu 19:00.",
  link: "Linkul de rezervare sau contact trebuie să înceapă cu https://, http://, tel: sau mailto:.",
  length: "Un câmp depășește lungimea permisă.",
  not_published: "Acest eveniment nu este publicat.",
} as const;

export async function createEventAction(_state: EventSaveState, formData: FormData): Promise<EventSaveState> {
  const venueId = formValue(formData, "venueId");
  const plan = planEventWrite(null, readWriteInput(formData));
  if (!plan.ok) {
    return { ok: false, error: reasons[plan.reason] };
  }
  try {
    const admin = await requireAdminPrincipal();
    assertAuthorized(principalFromAdmin(admin), { permission: PERMISSIONS.EVENTS_MANAGE, venueId });
    const upload = formData.get("image");
    const file = readUpload(upload);
    const prepared = file ? await readCoverFile(file) : null;
    if (prepared && !prepared.ok) {
      return { ok: false, error: prepared.error };
    }
    const created = await getDatabase().$transaction(async (transaction) => {
      const venue = await transaction.venue.findFirst({ where: { id: venueId }, select: { id: true, slug: true } });
      if (!venue) {
        return null;
      }
      const event = await transaction.event.create({
        data: eventData(venueId, plan.content),
        select: { id: true, eventDate: true, status: true },
      });
      await transaction.auditLog.create({
        data: buildAuditEntry({
          actorId: admin.userId,
          venueId,
          action: AUDIT_ACTIONS.EVENT_CREATED,
          entityType: "Event",
          entityId: event.id,
          metadata: { status: event.status, eventDate: event.eventDate },
        }),
      });
      return { id: event.id, slug: venue.slug };
    });
    if (!created) {
      return { ok: false, error: missing };
    }
    if (prepared?.ok) {
      try {
        const stored = await storePreparedCover({
          actorId: admin.userId,
          venueId,
          eventId: created.id,
          slug: created.slug,
          previousSrc: null,
          bytes: prepared.bytes,
          width: prepared.width,
          height: prepared.height,
        });
        revalidatePath("/");
        revalidatePath("/admin/events");
        if (!stored) {
          return { ok: true, message: "Eveniment creat. Imaginea nu a putut fi salvată.", syncKey: randomBytes(8).toString("hex") };
        }
        return { ok: true, message: "Eveniment creat. Afișul a fost salvat.", syncKey: randomBytes(8).toString("hex") };
      } catch (error) {
        unstable_rethrow(error);
        revalidatePath("/");
        revalidatePath("/admin/events");
        return { ok: true, message: "Eveniment creat. Imaginea nu a putut fi salvată.", syncKey: randomBytes(8).toString("hex") };
      }
    }
    revalidatePath("/");
    revalidatePath("/admin/events");
    return { ok: true, message: "Eveniment creat.", syncKey: randomBytes(8).toString("hex") };
  } catch (error) {
    return failure(error);
  }
}

export async function saveEventAction(_state: EventSaveState, formData: FormData): Promise<EventSaveState> {
  const venueId = formValue(formData, "venueId");
  const eventId = formValue(formData, "eventId");
  const intent = formValue(formData, "intent");
  if (intent !== "save" && intent !== "publish" && intent !== "unpublish" && intent !== "cancel") {
    return { ok: false, error: failed };
  }
  try {
    const admin = await requireAdminPrincipal();
    assertAuthorized(principalFromAdmin(admin), { permission: PERMISSIONS.EVENTS_MANAGE, venueId });
    const saved = await getDatabase().$transaction(async (transaction) => {
      const current = await transaction.event.findFirst({
        where: { id: eventId, venueId },
        select: eventSelect,
      });
      if (!current) {
        return { status: "missing" } as const;
      }
      const existing = storedContent(current);
      if (!existing) {
        return { status: "failed" } as const;
      }
      const plan = planEventWrite(existing, readWriteInput(formData));
      if (!plan.ok) {
        return { status: "invalid", reason: plan.reason } as const;
      }
      let status = existing.status;
      let statusChanged = false;
      if (intent === "publish" || intent === "unpublish") {
        const publication = planPublication(existing.status, intent);
        if (!publication.ok) {
          return { status: "invalid", reason: publication.reason } as const;
        }
        status = publication.status;
        statusChanged = publication.changed;
      }
      if (intent === "cancel") {
        const cancellation = planCancellation(existing.status);
        status = cancellation.status;
        statusChanged = cancellation.changed;
      }
      const event = await transaction.event.update({
        where: { id: current.id },
        data: {
          ...eventData(venueId, { ...plan.content, status }),
          publishedAt: status === "published" && statusChanged ? new Date() : current.publishedAt,
        },
        select: eventSelect,
      });
      await transaction.auditLog.create({
        data: buildAuditEntry({
          actorId: admin.userId,
          venueId,
          action: AUDIT_ACTIONS.EVENT_UPDATED,
          entityType: "Event",
          entityId: event.id,
          metadata: { status, eventDate: event.eventDate },
        }),
      });
      if (statusChanged && status === "published") {
        await transaction.auditLog.create({
          data: buildAuditEntry({
            actorId: admin.userId,
            venueId,
            action: AUDIT_ACTIONS.EVENT_PUBLISHED,
            entityType: "Event",
            entityId: event.id,
            metadata: { status, eventDate: event.eventDate },
          }),
        });
      }
      if (statusChanged && status === "unpublished") {
        await transaction.auditLog.create({
          data: buildAuditEntry({
            actorId: admin.userId,
            venueId,
            action: AUDIT_ACTIONS.EVENT_UNPUBLISHED,
            entityType: "Event",
            entityId: event.id,
            metadata: { status, eventDate: event.eventDate },
          }),
        });
      }
      if (statusChanged && status === "cancelled") {
        await transaction.auditLog.create({
          data: buildAuditEntry({
            actorId: admin.userId,
            venueId,
            action: AUDIT_ACTIONS.EVENT_CANCELLED,
            entityType: "Event",
            entityId: event.id,
            metadata: { status, eventDate: event.eventDate },
          }),
        });
      }
      const editor = toEditorEvent({ ...event, venueSlug: event.venue.slug });
      return editor
        ? ({
            status: "saved",
            event: editor,
            published: statusChanged && status === "published",
            unpublished: statusChanged && status === "unpublished",
            cancelled: statusChanged && status === "cancelled",
          } as const)
        : ({ status: "failed" } as const);
    });
    if (saved.status === "missing") {
      return { ok: false, error: missing };
    }
    if (saved.status === "invalid") {
      return { ok: false, error: reasons[saved.reason] };
    }
    if (saved.status !== "saved") {
      return { ok: false, error: failed };
    }
    revalidatePath("/");
    revalidatePath("/admin/events");
    const message = saved.published
      ? "Eveniment publicat."
      : saved.unpublished
        ? "Publicarea a fost retrasă."
        : saved.cancelled
          ? "Evenimentul a fost anulat. Istoricul rămâne, iar evenimentul nu apare pe site."
          : "Eveniment salvat.";
    return { ok: true, message, syncKey: randomBytes(8).toString("hex"), event: saved.event };
  } catch (error) {
    return failure(error);
  }
}

export async function deleteEventAction(_state: EventSaveState, formData: FormData): Promise<EventSaveState> {
  const deletion = planEventDeletion(formValue(formData, "confirm"));
  if (!deletion.ok) {
    return { ok: false, error: "Confirmă ștergerea înainte de a continua." };
  }
  const venueId = formValue(formData, "venueId");
  const eventId = formValue(formData, "eventId");
  try {
    const admin = await requireAdminPrincipal();
    assertAuthorized(principalFromAdmin(admin), { permission: PERMISSIONS.EVENTS_MANAGE, venueId });
    const removed = await getDatabase().$transaction(async (transaction) => {
      const event = await transaction.event.findFirst({
        where: { id: eventId, venueId },
        select: { id: true, status: true, coverSrc: true, venue: { select: { slug: true } } },
      });
      if (!event) {
        return null;
      }
      await transaction.event.delete({ where: { id: event.id } });
      await transaction.auditLog.create({
        data: buildAuditEntry({
          actorId: admin.userId,
          venueId,
          action: AUDIT_ACTIONS.EVENT_DELETED,
          entityType: "Event",
          entityId: event.id,
          metadata: { status: event.status },
        }),
      });
      return { coverSrc: event.coverSrc, slug: event.venue.slug, id: event.id };
    });
    if (!removed) {
      return { ok: false, error: missing };
    }
    const location = removed.coverSrc ? eventCoverLocation(removed.coverSrc, removed.slug, removed.id) : null;
    if (location) {
      await unlink(absoluteCover(location)).catch(() => undefined);
    }
    revalidatePath("/");
    revalidatePath("/admin/events");
    return { ok: true, message: "Eveniment șters.", syncKey: randomBytes(8).toString("hex") };
  } catch (error) {
    return failure(error);
  }
}

export async function uploadEventCoverAction(_state: EventSaveState, formData: FormData): Promise<EventSaveState> {
  if (formValue(formData, "intent") === "remove") {
    return clearEventCover(formData);
  }
  const venueId = formValue(formData, "venueId");
  const eventId = formValue(formData, "eventId");
  const file = readUpload(formData.get("image"));
  if (!file) {
    return { ok: false, error: "Alege o imagine JPEG, PNG sau WebP." };
  }
  const prepared = await readCoverFile(file);
  if (!prepared.ok) {
    return { ok: false, error: prepared.error };
  }
  try {
    const admin = await requireAdminPrincipal();
    assertAuthorized(principalFromAdmin(admin), { permission: PERMISSIONS.EVENTS_MANAGE, venueId });
    const event = await getDatabase().event.findFirst({
      where: { id: eventId, venueId },
      select: { id: true, coverSrc: true, venue: { select: { slug: true } } },
    });
    if (!event || !/^[a-z0-9-]+$/i.test(event.venue.slug)) {
      return { ok: false, error: missing };
    }
    const updated = await storePreparedCover({
      actorId: admin.userId,
      venueId,
      eventId: event.id,
      slug: event.venue.slug,
      previousSrc: event.coverSrc,
      bytes: prepared.bytes,
      width: prepared.width,
      height: prepared.height,
    });
    if (!updated) {
      return { ok: false, error: photoFailed };
    }
    revalidatePath("/");
    revalidatePath("/admin/events");
    return {
      ok: true,
      message: event.coverSrc ? "Imaginea a fost înlocuită." : "Afișul a fost salvat.",
      syncKey: randomBytes(8).toString("hex"),
      event: updated,
    };
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof AuthorizationError) {
      return { ok: false, error: denied };
    }
    return { ok: false, error: photoFailed };
  }
}

export async function previewEventTranslation(input: {
  venueId: string;
  title: EventTextInput;
  description: EventTextInput;
  location: EventTextInput;
  coverAlt: EventTextInput;
  replaceApproved: boolean;
}): Promise<EventTranslationPreview> {
  const empty = { title: null, description: null, location: null, coverAlt: null };
  try {
    const admin = await requireAdminPrincipal();
    assertAuthorized(principalFromAdmin(admin), { permission: PERMISSIONS.EVENTS_MANAGE, venueId: input.venueId });
    const venue = await getDatabase().venue.findFirst({ where: { id: input.venueId }, select: { id: true } });
    if (!venue) {
      return { ok: false, error: missing, ...empty };
    }
    const fields = [
      ["title", input.title],
      ["description", input.description],
      ["location", input.location],
      ["coverAlt", input.coverAlt],
    ] as const;
    if (!fields.some(([, field]) => field.ro.trim())) {
      return { ok: false, error: "Introdu mai întâi titlul, descrierea, locația sau textul alternativ în română.", ...empty };
    }
    if (translationConfigStatus() !== "ready") {
      return { ok: false, error: translationSetupMessage, ...empty };
    }
    const usage = await readUsage();
    if (usage === null) {
      return { ok: false, error: usageUnread, ...empty };
    }
    const stored = await storedTranslations(input.venueId);
    const cache = new Map<string, Partial<Record<TranslationTarget, string>>>();
    let used = usage;
    const translated: EventTranslationPreview = { ok: true, ...empty };
    for (const [key, field] of fields) {
      const source = field.ro.trim();
      const targets = requestedTargets(field, input.replaceApproved);
      if (!source || targets.length === 0) {
        continue;
      }
      const ran = await runTranslation({
        actorId: admin.userId,
        venueId: input.venueId,
        text: source,
        targets,
        stored,
        reuseStored: !input.replaceApproved,
        used,
        cache,
      });
      used = ran.used;
      translated[key] = packLocales(ran.result);
      if (!ran.result.ok) {
        return { ...translated, ok: false, error: translationFailureMessage(ran.result.reason, remainingCharacters(used)) };
      }
    }
    return translated;
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof AuthorizationError) {
      return { ok: false, error: denied, ...empty };
    }
    return { ok: false, error: "Traducerea nu a putut fi pregătită.", ...empty };
  }
}

const eventSelect = {
  id: true,
  status: true,
  eventDate: true,
  eventTime: true,
  bookingUrl: true,
  coverSrc: true,
  coverWidth: true,
  coverHeight: true,
  title: true,
  description: true,
  location: true,
  coverAlt: true,
  publishedAt: true,
  venue: { select: { slug: true } },
} as const;

function eventData(venueId: string, content: StoredEventContent) {
  return {
    venueId,
    title: asJson(content.title),
    description: asJson(content.description),
    location: asJson(content.location),
    coverAlt: asJson(content.coverAlt),
    eventDate: content.eventDate,
    eventTime: content.eventTime,
    bookingUrl: content.bookingUrl,
    status: content.status,
  };
}

function storedContent(row: {
  status: string;
  title: unknown;
  description: unknown;
  location: unknown;
  coverAlt: unknown;
  eventDate: string;
  eventTime: string;
  bookingUrl: string | null;
}): StoredEventContent | null {
  const status = readEventStatus(row.status);
  if (!status) {
    return null;
  }
  return {
    title: readLocalized(row.title),
    description: readLocalized(row.description),
    location: readLocalized(row.location),
    coverAlt: readLocalized(row.coverAlt),
    eventDate: row.eventDate,
    eventTime: row.eventTime,
    bookingUrl: row.bookingUrl,
    status,
  };
}

function readWriteInput(formData: FormData): EventWriteInput {
  return {
    title: textInput(formData, "title"),
    description: textInput(formData, "description"),
    location: textInput(formData, "location"),
    coverAlt: textInput(formData, "coverAlt"),
    eventDate: formValue(formData, "eventDate"),
    eventTime: formValue(formData, "eventTime"),
    bookingUrl: formValue(formData, "bookingUrl"),
  };
}

function textInput(formData: FormData, prefix: string): EventTextInput {
  return {
    ro: formValue(formData, `${prefix}Ro`),
    en: formValue(formData, `${prefix}En`),
    hu: formValue(formData, `${prefix}Hu`),
    it: formValue(formData, `${prefix}It`),
  };
}

function formValue(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function asJson(value: unknown): Prisma.InputJsonValue {
  return value as Prisma.InputJsonValue;
}

function absoluteCover(location: { directory: string[]; filename: string }) {
  return path.join(process.cwd(), "public", ...location.directory, location.filename);
}

async function readCoverFile(
  file: Blob,
): Promise<{ ok: true; bytes: Buffer; width: number; height: number } | { ok: false; error: string }> {
  if (file.size > maxProductImageBytes) {
    return { ok: false, error: "Imaginea depășește 5 MB." };
  }
  const optimized = await optimizeProductImage(new Uint8Array(await file.arrayBuffer()));
  if (!optimized.ok) {
    return { ok: false, error: optimized.reason === "invalid" ? invalidImage : "Imaginea nu a putut fi pregătită." };
  }
  const metadata = await sharp(optimized.bytes).metadata();
  if (!metadata.width || !metadata.height) {
    return { ok: false, error: photoFailed };
  }
  return { ok: true, bytes: optimized.bytes, width: metadata.width, height: metadata.height };
}

async function storePreparedCover(input: {
  actorId: string;
  venueId: string;
  eventId: string;
  slug: string;
  previousSrc: string | null;
  bytes: Buffer;
  width: number;
  height: number;
}): Promise<EditorEvent | null> {
  const relative = eventCoverPath(input.slug, input.eventId, randomBytes(8).toString("hex"));
  const location = relative ? eventCoverLocation(relative, input.slug, input.eventId) : null;
  if (!relative || !location) {
    return null;
  }
  const absolute = absoluteCover(location);
  await mkdir(path.dirname(absolute), { recursive: true });
  await writeFile(absolute, input.bytes);
  try {
    const updated = await getDatabase().$transaction(async (transaction) => {
      const row = await transaction.event.update({
        where: { id: input.eventId },
        data: { coverSrc: relative, coverWidth: input.width, coverHeight: input.height },
        select: eventSelect,
      });
      await transaction.auditLog.create({
        data: buildAuditEntry({
          actorId: input.actorId,
          venueId: input.venueId,
          action: AUDIT_ACTIONS.EVENT_UPDATED,
          entityType: "Event",
          entityId: input.eventId,
          metadata: { cover: relative },
        }),
      });
      return toEditorEvent({ ...row, venueSlug: row.venue.slug });
    });
    const cleanup = planCoverCommit({
      previousSrc: input.previousSrc,
      nextSrc: relative,
      databaseUpdated: Boolean(updated),
    });
    if (cleanup.deleteFile) {
      const stale = eventCoverLocation(cleanup.deleteFile, input.slug, input.eventId);
      if (stale) {
        await unlink(absoluteCover(stale)).catch(() => undefined);
      }
    }
    return updated;
  } catch (error) {
    const cleanup = planCoverCommit({
      previousSrc: input.previousSrc,
      nextSrc: relative,
      databaseUpdated: false,
    });
    if (cleanup.deleteFile) {
      const stale = eventCoverLocation(cleanup.deleteFile, input.slug, input.eventId);
      if (stale) {
        await unlink(absoluteCover(stale)).catch(() => undefined);
      }
    }
    throw error;
  }
}

async function clearEventCover(formData: FormData): Promise<EventSaveState> {
  const venueId = formValue(formData, "venueId");
  const eventId = formValue(formData, "eventId");
  try {
    const admin = await requireAdminPrincipal();
    assertAuthorized(principalFromAdmin(admin), { permission: PERMISSIONS.EVENTS_MANAGE, venueId });
    const cleared = await getDatabase().$transaction(async (transaction) => {
      const event = await transaction.event.findFirst({
        where: { id: eventId, venueId },
        select: { id: true, coverSrc: true, venue: { select: { slug: true } } },
      });
      if (!event) {
        return null;
      }
      const row = await transaction.event.update({
        where: { id: event.id },
        data: { coverSrc: null, coverWidth: null, coverHeight: null },
        select: eventSelect,
      });
      await transaction.auditLog.create({
        data: buildAuditEntry({
          actorId: admin.userId,
          venueId,
          action: AUDIT_ACTIONS.EVENT_UPDATED,
          entityType: "Event",
          entityId: event.id,
          metadata: { coverRemoved: true },
        }),
      });
      return { event: toEditorEvent({ ...row, venueSlug: row.venue.slug }), coverSrc: event.coverSrc, slug: event.venue.slug, id: event.id };
    });
    if (!cleared?.event) {
      return { ok: false, error: missing };
    }
    const cleanup = planCoverClear(cleared.coverSrc, true);
    if (cleanup.deleteFile) {
      const location = eventCoverLocation(cleanup.deleteFile, cleared.slug, cleared.id);
      if (location) {
        await unlink(absoluteCover(location)).catch(() => undefined);
      }
    }
    revalidatePath("/");
    revalidatePath("/admin/events");
    return { ok: true, message: "Imaginea a fost ștearsă.", syncKey: randomBytes(8).toString("hex"), event: cleared.event };
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof AuthorizationError) {
      return { ok: false, error: denied };
    }
    return { ok: false, error: photoFailed };
  }
}

function readUpload(value: FormDataEntryValue | null): Blob | null {
  if (!value || typeof value === "string" || value.size === 0) {
    return null;
  }
  return value;
}

function failure(error: unknown): EventSaveState {
  unstable_rethrow(error);
  if (error instanceof AuthorizationError) {
    return { ok: false, error: denied };
  }
  return { ok: false, error: failed };
}

function principalFromAdmin(admin: AdminContext): Principal {
  if (admin.access.role === ROLES.SUPER_ADMIN) {
    return { userId: admin.userId, isSuperAdmin: true, memberships: [] };
  }
  return {
    userId: admin.userId,
    isSuperAdmin: false,
    memberships: admin.access.venueIds.map((venueId) => ({
      venueId,
      role: ROLES.VENUE_ADMIN,
      canManageStaff: false,
    })),
  };
}

const translationLocales: readonly TranslationTarget[] = ["en", "hu", "it"];

function requestedTargets(field: EventTextInput, replaceApproved: boolean): TranslationTarget[] {
  return translationLocales.filter((locale) => replaceApproved || !field[locale].trim());
}

function packLocales(result: TranslationResult): EventTranslationField | null {
  const partial = result.ok ? { en: result.en, hu: result.hu, it: result.it } : result.partial;
  const field = {
    en: partial.en?.trim() ?? "",
    hu: partial.hu?.trim() ?? "",
    it: partial.it?.trim() ?? "",
  };
  if (!field.en && !field.hu && !field.it) {
    return null;
  }
  return field;
}

async function readUsage(): Promise<number | null> {
  try {
    return await readMonthlySourceCharacters();
  } catch {
    return null;
  }
}

async function storedTranslations(venueId: string): Promise<StoredTranslation[]> {
  const database = getDatabase();
  const [products, events] = await Promise.all([
    database.product.findMany({ where: { venueId }, select: { name: true, description: true } }),
    database.event.findMany({ where: { venueId }, select: { title: true, description: true, location: true, coverAlt: true } }),
  ]);
  const stored: StoredTranslation[] = [];
  for (const row of products) {
    collectStored(stored, row.name);
    collectStored(stored, row.description);
  }
  for (const row of events) {
    collectStored(stored, row.title);
    collectStored(stored, row.description);
    collectStored(stored, row.location);
    collectStored(stored, row.coverAlt);
  }
  return stored;
}

function collectStored(stored: StoredTranslation[], value: unknown) {
  const text = readLocalized(value);
  const source = translationSource(text);
  if (!source) {
    return;
  }
  stored.push({ source, en: text.en, hu: text.hu, it: text.it });
}

async function runTranslation(input: {
  actorId: string;
  venueId: string;
  text: string;
  targets: readonly TranslationTarget[];
  stored: readonly StoredTranslation[];
  reuseStored: boolean;
  used: number;
  cache: Map<string, Partial<Record<TranslationTarget, string>>>;
}): Promise<{ result: TranslationResult; used: number }> {
  const result = await translateRomanian(input.text, {
    targets: input.targets,
    stored: input.stored,
    reuseStored: input.reuseStored,
    usedCharacters: input.used,
    cache: input.cache,
  });
  if (result.chargedCharacters > 0) {
    await recordSourceCharacters({
      actorId: input.actorId,
      venueId: input.venueId,
      sourceCharacters: result.chargedCharacters,
    });
  }
  return { result, used: input.used + result.chargedCharacters };
}
