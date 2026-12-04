"use server";

import { randomBytes } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { getDatabase } from "@/database/client";
import type { Prisma } from "@/database/generated/client";
import { requireAdminPrincipal, type AdminContext } from "@/services/auth/admin-session";
import { AUDIT_ACTIONS, buildAuditEntry } from "@/services/auth/audit";
import { AuthorizationError, assertAuthorized, type Principal } from "@/services/auth/authorization";
import { PERMISSIONS, ROLES } from "@/services/auth/permissions";
import { readLocalized, translationSource } from "@/services/catalog/product-record";
import { optimizeVenuePhoto } from "@/services/gallery/venue-photo";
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
import { planCoverClear, planCoverCommit } from "@/services/events/event-record";
import {
  galleryImageLocation,
  galleryImagePath,
  isGalleryImagePath,
  moveGalleryOrder,
  coverAfterVisibility,
  planGalleryDeletion,
  planGalleryText,
  planGalleryVisibility,
  planMainCover,
  readGalleryStatus,
  toEditorGalleryPhoto,
  venuePhotoThumbPath,
  venuePhotoTooLargeMessage,
  venuePhotoTypeMessage,
  maxVenuePhotoBytes,
  type EditorGalleryPhoto,
  type GalleryTextInput,
  type GalleryWriteInput,
} from "@/services/gallery/gallery-record";

export type GallerySaveState =
  | { ok: true; message: string; syncKey: string; photo?: EditorGalleryPhoto }
  | { ok: false; error: string }
  | undefined;

export type GalleryTranslationField = { en: string; hu: string; it: string };

export type GalleryTranslationPreview = {
  ok: boolean;
  error?: string;
  title: GalleryTranslationField | null;
  caption: GalleryTranslationField | null;
};

const denied = "Nu poți modifica galeria pentru această locație.";
const missing = "Această fotografie nu a fost găsită.";
const failed = "Fotografia nu a putut fi salvată.";
const invalidImage = venuePhotoTypeMessage;
const photoFailed = "Imaginea nu a putut fi pregătită.";
const usageUnread = "Consumul de traducere nu a putut fi citit. Nu s-a trimis nicio cerere.";

const reasons = {
  length: "Un câmp depășește lungimea permisă.",
  confirm: "Confirmă ștergerea înainte de a continua.",
} as const;

const photoSelect = {
  id: true,
  status: true,
  sortOrder: true,
  cover: true,
  imageSrc: true,
  imageWidth: true,
  imageHeight: true,
  title: true,
  caption: true,
  venue: { select: { slug: true } },
} as const;

export async function addGalleryPhotoAction(_state: GallerySaveState, formData: FormData): Promise<GallerySaveState> {
  const venueId = formValue(formData, "venueId");
  const file = readUpload(formData.get("image"));
  if (!file) {
    return { ok: false, error: invalidImage };
  }
  const prepared = await readGalleryFile(file);
  if (!prepared.ok) {
    return prepared;
  }
  try {
    const admin = await requireAdminPrincipal();
    assertAuthorized(principalFromAdmin(admin), { permission: PERMISSIONS.MEDIA_MANAGE, venueId });
    const venue = await getDatabase().venue.findFirst({ where: { id: venueId }, select: { id: true, slug: true } });
    if (!venue) {
      return { ok: false, error: denied };
    }
    const photoId = randomBytes(12).toString("hex");
    const stored = await writeGalleryFile({
      actorId: admin.userId,
      venueId,
      photoId,
      slug: venue.slug,
      previousSrc: null,
      bytes: prepared.bytes,
      thumb: prepared.thumb,
      width: prepared.width,
      height: prepared.height,
      mode: "create",
    });
    if (!stored) {
      return { ok: false, error: photoFailed };
    }
    revalidatePath("/admin/gallery");
    return { ok: true, message: "Fotografia a fost adăugată.", syncKey: randomBytes(8).toString("hex"), photo: stored };
  } catch (error) {
    return failure(error);
  }
}

export async function setGalleryCoverAction(_state: GallerySaveState, formData: FormData): Promise<GallerySaveState> {
  const venueId = formValue(formData, "venueId");
  const photoId = formValue(formData, "photoId");
  try {
    const admin = await requireAdminPrincipal();
    assertAuthorized(principalFromAdmin(admin), { permission: PERMISSIONS.MEDIA_MANAGE, venueId });
    const rows = await getDatabase().galleryPhoto.findMany({
      where: { venueId },
      select: { id: true, status: true },
    });
    const known = rows.flatMap((row) => {
      const status = readGalleryStatus(row.status);
      return status ? [{ id: row.id, status }] : [];
    });
    const plan = planMainCover(known, photoId);
    if (!plan.ok) {
      return { ok: false, error: plan.reason === "draft" ? "Publică fotografia înainte de a o seta ca imagine principală." : missing };
    }
    await getDatabase().$transaction(async (transaction) => {
      await transaction.galleryPhoto.updateMany({ where: { venueId, cover: true }, data: { cover: false } });
      await transaction.galleryPhoto.update({ where: { id: plan.coverId }, data: { cover: true } });
      await transaction.auditLog.create({
        data: buildAuditEntry({
          actorId: admin.userId,
          venueId,
          action: AUDIT_ACTIONS.GALLERY_COVER,
          entityType: "GalleryPhoto",
          entityId: plan.coverId,
          metadata: { cover: true },
        }),
      });
    });
    revalidatePath("/");
    revalidatePath("/galerie");
    revalidatePath("/admin/gallery");
    return { ok: true, message: "Imaginea principală a fost salvată.", syncKey: randomBytes(8).toString("hex") };
  } catch (error) {
    return failure(error);
  }
}

export async function saveGalleryPhotoAction(_state: GallerySaveState, formData: FormData): Promise<GallerySaveState> {
  const intent = formValue(formData, "intent");
  if (intent === "publish" || intent === "hide") {
    return setGalleryVisibility(formData, intent);
  }
  if (intent === "up" || intent === "down") {
    return moveGalleryPhoto(formData, intent);
  }
  return saveGalleryText(formData);
}

export async function replaceGalleryPhotoAction(_state: GallerySaveState, formData: FormData): Promise<GallerySaveState> {
  const venueId = formValue(formData, "venueId");
  const photoId = formValue(formData, "photoId");
  const file = readUpload(formData.get("image"));
  if (!file) {
    return { ok: false, error: invalidImage };
  }
  const prepared = await readGalleryFile(file);
  if (!prepared.ok) {
    return prepared;
  }
  try {
    const admin = await requireAdminPrincipal();
    assertAuthorized(principalFromAdmin(admin), { permission: PERMISSIONS.MEDIA_MANAGE, venueId });
    const current = await getDatabase().galleryPhoto.findFirst({
      where: { id: photoId, venueId },
      select: { id: true, imageSrc: true, venue: { select: { slug: true } } },
    });
    if (!current) {
      return { ok: false, error: missing };
    }
    const stored = await writeGalleryFile({
      actorId: admin.userId,
      venueId,
      photoId: current.id,
      slug: current.venue.slug,
      previousSrc: current.imageSrc,
      bytes: prepared.bytes,
      thumb: prepared.thumb,
      width: prepared.width,
      height: prepared.height,
      mode: "replace",
    });
    if (!stored) {
      return { ok: false, error: photoFailed };
    }
    revalidatePath("/");
    revalidatePath("/galerie");
    revalidatePath("/admin/gallery");
    return { ok: true, message: "Imaginea a fost înlocuită.", syncKey: randomBytes(8).toString("hex"), photo: stored };
  } catch (error) {
    return failure(error);
  }
}

export async function deleteGalleryPhotoAction(_state: GallerySaveState, formData: FormData): Promise<GallerySaveState> {
  const plan = planGalleryDeletion(formValue(formData, "confirm"));
  if (!plan.ok) {
    return { ok: false, error: reasons.confirm };
  }
  const venueId = formValue(formData, "venueId");
  const photoId = formValue(formData, "photoId");
  try {
    const admin = await requireAdminPrincipal();
    assertAuthorized(principalFromAdmin(admin), { permission: PERMISSIONS.MEDIA_MANAGE, venueId });
    const removed = await getDatabase().$transaction(async (transaction) => {
      const photo = await transaction.galleryPhoto.findFirst({
        where: { id: photoId, venueId },
        select: { id: true, imageSrc: true, venue: { select: { slug: true } } },
      });
      if (!photo) {
        return null;
      }
      await transaction.galleryPhoto.delete({ where: { id: photo.id } });
      await transaction.auditLog.create({
        data: buildAuditEntry({
          actorId: admin.userId,
          venueId,
          action: AUDIT_ACTIONS.GALLERY_DELETED,
          entityType: "GalleryPhoto",
          entityId: photo.id,
          metadata: { imageRemoved: true },
        }),
      });
      return photo;
    });
    if (!removed) {
      return { ok: false, error: missing };
    }
    const cleanup = planCoverClear(removed.imageSrc, true);
    await removeGalleryFile(cleanup.deleteFile, removed.venue.slug, removed.id);
    revalidatePath("/");
    revalidatePath("/galerie");
    revalidatePath("/admin/gallery");
    return { ok: true, message: "Imaginea a fost ștearsă.", syncKey: randomBytes(8).toString("hex") };
  } catch (error) {
    return failure(error);
  }
}

export async function previewGalleryTranslation(input: {
  venueId: string;
  title: GalleryTextInput;
  caption: GalleryTextInput;
  replaceApproved: boolean;
}): Promise<GalleryTranslationPreview> {
  const empty = { title: null, caption: null };
  try {
    const admin = await requireAdminPrincipal();
    assertAuthorized(principalFromAdmin(admin), { permission: PERMISSIONS.MEDIA_MANAGE, venueId: input.venueId });
    const venue = await getDatabase().venue.findFirst({ where: { id: input.venueId }, select: { id: true } });
    if (!venue) {
      return { ok: false, error: denied, ...empty };
    }
    const fields = [
      ["title", input.title],
      ["caption", input.caption],
    ] as const;
    if (!fields.some(([, field]) => field.ro.trim())) {
      return { ok: false, error: "Introdu mai întâi titlul sau legenda în română.", ...empty };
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
    const translated: GalleryTranslationPreview = { ok: true, ...empty };
    for (const [key, field] of fields) {
      const source = field.ro.trim();
      const targets = requestedTargets(field, input.replaceApproved);
      if (!source || targets.length === 0) {
        continue;
      }
      const result = await translateRomanian(source, {
        targets,
        stored,
        reuseStored: !input.replaceApproved,
        usedCharacters: used,
        cache,
      });
      if (result.chargedCharacters > 0) {
        await recordSourceCharacters({
          actorId: admin.userId,
          venueId: input.venueId,
          sourceCharacters: result.chargedCharacters,
        });
      }
      used += result.chargedCharacters;
      translated[key] = packLocales(result);
      if (!result.ok) {
        return { ...translated, ok: false, error: translationFailureMessage(result.reason, remainingCharacters(used)) };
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

async function saveGalleryText(formData: FormData): Promise<GallerySaveState> {
  const venueId = formValue(formData, "venueId");
  const photoId = formValue(formData, "photoId");
  try {
    const admin = await requireAdminPrincipal();
    assertAuthorized(principalFromAdmin(admin), { permission: PERMISSIONS.MEDIA_MANAGE, venueId });
    const current = await getDatabase().galleryPhoto.findFirst({
      where: { id: photoId, venueId },
      select: { title: true, caption: true, status: true },
    });
    if (!current) {
      return { ok: false, error: missing };
    }
    const status = readGalleryStatus(current.status);
    if (!status) {
      return { ok: false, error: failed };
    }
    const plan = planGalleryText(
      { title: readLocalized(current.title), caption: readLocalized(current.caption), status },
      readWriteInput(formData),
    );
    if (!plan.ok) {
      return { ok: false, error: reasons[plan.reason] };
    }
    const row = await getDatabase().$transaction(async (transaction) => {
      const updated = await transaction.galleryPhoto.update({
        where: { id: photoId },
        data: { title: asJson(plan.text.title), caption: asJson(plan.text.caption) },
        select: photoSelect,
      });
      await transaction.auditLog.create({
        data: buildAuditEntry({
          actorId: admin.userId,
          venueId,
          action: AUDIT_ACTIONS.GALLERY_UPDATED,
          entityType: "GalleryPhoto",
          entityId: photoId,
          metadata: {},
        }),
      });
      return updated;
    });
    revalidatePath("/");
    revalidatePath("/admin/gallery");
    return {
      ok: true,
      message: "Fotografia a fost salvată.",
      syncKey: randomBytes(8).toString("hex"),
      photo: toEditorGalleryPhoto({ ...row, venueSlug: row.venue.slug }) ?? undefined,
    };
  } catch (error) {
    return failure(error);
  }
}

async function setGalleryVisibility(formData: FormData, intent: "publish" | "hide"): Promise<GallerySaveState> {
  const venueId = formValue(formData, "venueId");
  const photoId = formValue(formData, "photoId");
  try {
    const admin = await requireAdminPrincipal();
    assertAuthorized(principalFromAdmin(admin), { permission: PERMISSIONS.MEDIA_MANAGE, venueId });
    const current = await getDatabase().galleryPhoto.findFirst({
      where: { id: photoId, venueId },
      select: { status: true, cover: true },
    });
    const status = current ? readGalleryStatus(current.status) : null;
    if (!status || !current) {
      return { ok: false, error: missing };
    }
    const plan = planGalleryVisibility(status, intent);
    const row = await getDatabase().$transaction(async (transaction) => {
      const updated = await transaction.galleryPhoto.update({
        where: { id: photoId },
        data: { status: plan.status, cover: coverAfterVisibility(current.cover, plan.status) },
        select: photoSelect,
      });
      await transaction.auditLog.create({
        data: buildAuditEntry({
          actorId: admin.userId,
          venueId,
          action: intent === "publish" ? AUDIT_ACTIONS.GALLERY_PUBLISHED : AUDIT_ACTIONS.GALLERY_HIDDEN,
          entityType: "GalleryPhoto",
          entityId: photoId,
          metadata: { status: plan.status },
        }),
      });
      return updated;
    });
    revalidatePath("/");
    revalidatePath("/galerie");
    revalidatePath("/admin/gallery");
    return {
      ok: true,
      message: intent === "publish" ? "Fotografia a fost publicată." : "Fotografia a fost ascunsă.",
      syncKey: randomBytes(8).toString("hex"),
      photo: toEditorGalleryPhoto({ ...row, venueSlug: row.venue.slug }) ?? undefined,
    };
  } catch (error) {
    return failure(error);
  }
}

async function moveGalleryPhoto(formData: FormData, direction: "up" | "down"): Promise<GallerySaveState> {
  const venueId = formValue(formData, "venueId");
  const photoId = formValue(formData, "photoId");
  try {
    const admin = await requireAdminPrincipal();
    assertAuthorized(principalFromAdmin(admin), { permission: PERMISSIONS.MEDIA_MANAGE, venueId });
    const rows = await getDatabase().galleryPhoto.findMany({
      where: { venueId },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      select: { id: true },
    });
    const next = moveGalleryOrder(rows.map((row) => row.id), photoId, direction);
    if (!next) {
      return { ok: true, message: "Ordinea este deja la limită.", syncKey: randomBytes(8).toString("hex") };
    }
    await getDatabase().$transaction(async (transaction) => {
      for (const [index, id] of next.entries()) {
        await transaction.galleryPhoto.update({ where: { id }, data: { sortOrder: index } });
      }
      await transaction.auditLog.create({
        data: buildAuditEntry({
          actorId: admin.userId,
          venueId,
          action: AUDIT_ACTIONS.GALLERY_UPDATED,
          entityType: "GalleryPhoto",
          entityId: photoId,
          metadata: { moved: direction },
        }),
      });
    });
    revalidatePath("/");
    revalidatePath("/admin/gallery");
    return { ok: true, message: "Ordinea a fost salvată.", syncKey: randomBytes(8).toString("hex") };
  } catch (error) {
    return failure(error);
  }
}

async function writeGalleryFile(input: {
  actorId: string;
  venueId: string;
  photoId: string;
  slug: string;
  previousSrc: string | null;
  bytes: Buffer;
  thumb: Buffer;
  width: number;
  height: number;
  mode: "create" | "replace";
}): Promise<EditorGalleryPhoto | null> {
  const relative = galleryImagePath(input.slug, input.photoId, randomBytes(8).toString("hex"));
  const location = relative ? galleryImageLocation(relative, input.slug, input.photoId) : null;
  if (!relative || !location) {
    return null;
  }
  const absolute = absoluteGallery(location);
  await mkdir(path.dirname(absolute), { recursive: true });
  await writeFile(absolute, input.bytes);
  const thumbSrc = venuePhotoThumbPath(relative);
  try {
    if (thumbSrc) {
      await writeFile(path.join(path.dirname(absolute), thumbSrc.slice(thumbSrc.lastIndexOf("/") + 1)), input.thumb);
    }
    const updated = await getDatabase().$transaction(async (transaction) => {
      if (input.mode === "create") {
        const latest = await transaction.galleryPhoto.findFirst({
          where: { venueId: input.venueId },
          orderBy: { sortOrder: "desc" },
          select: { sortOrder: true },
        });
        const row = await transaction.galleryPhoto.create({
          data: {
            id: input.photoId,
            venueId: input.venueId,
            title: asJson(emptyLocalized()),
            caption: asJson(emptyLocalized()),
            imageSrc: relative,
            imageWidth: input.width,
            imageHeight: input.height,
            sortOrder: (latest?.sortOrder ?? -1) + 1,
            status: "draft",
          },
          select: photoSelect,
        });
        await transaction.auditLog.create({
          data: buildAuditEntry({
            actorId: input.actorId,
            venueId: input.venueId,
            action: AUDIT_ACTIONS.GALLERY_CREATED,
            entityType: "GalleryPhoto",
            entityId: row.id,
            metadata: { image: relative },
          }),
        });
        return toEditorGalleryPhoto({ ...row, venueSlug: row.venue.slug });
      }
      const row = await transaction.galleryPhoto.update({
        where: { id: input.photoId },
        data: { imageSrc: relative, imageWidth: input.width, imageHeight: input.height },
        select: photoSelect,
      });
      await transaction.auditLog.create({
        data: buildAuditEntry({
          actorId: input.actorId,
          venueId: input.venueId,
          action: AUDIT_ACTIONS.GALLERY_UPDATED,
          entityType: "GalleryPhoto",
          entityId: row.id,
          metadata: { image: relative },
        }),
      });
      return toEditorGalleryPhoto({ ...row, venueSlug: row.venue.slug });
    });
    const cleanup = planCoverCommit({
      previousSrc: input.previousSrc,
      nextSrc: relative,
      databaseUpdated: Boolean(updated),
    });
    await removeGalleryFile(cleanup.deleteFile, input.slug, input.photoId);
    return updated;
  } catch (error) {
    const cleanup = planCoverCommit({
      previousSrc: input.previousSrc,
      nextSrc: relative,
      databaseUpdated: false,
    });
    await removeGalleryFile(cleanup.deleteFile, input.slug, input.photoId);
    throw error;
  }
}

async function readGalleryFile(
  file: Blob,
): Promise<{ ok: true; bytes: Buffer; thumb: Buffer; width: number; height: number } | { ok: false; error: string }> {
  if (file.size > maxVenuePhotoBytes) {
    return { ok: false, error: venuePhotoTooLargeMessage };
  }
  const optimized = await optimizeVenuePhoto(new Uint8Array(await file.arrayBuffer()));
  if (!optimized.ok) {
    if (optimized.reason === "size") return { ok: false, error: venuePhotoTooLargeMessage };
    if (optimized.reason === "invalid") return { ok: false, error: invalidImage };
    return { ok: false, error: photoFailed };
  }
  return { ok: true, bytes: optimized.image, thumb: optimized.thumb, width: optimized.width, height: optimized.height };
}

async function removeGalleryFile(src: string | null, slug: string, photoId: string) {
  if (!src || !isGalleryImagePath(src, slug, photoId)) {
    return;
  }
  const location = galleryImageLocation(src, slug, photoId);
  if (!location) {
    return;
  }
  const absolute = absoluteGallery(location);
  await unlink(absolute).catch(() => undefined);
  const thumb = venuePhotoThumbPath(src);
  if (thumb) {
    await unlink(path.join(path.dirname(absolute), thumb.slice(thumb.lastIndexOf("/") + 1))).catch(() => undefined);
  }
}

function absoluteGallery(location: { directory: string[]; filename: string }) {
  return path.join(process.cwd(), "public", ...location.directory, location.filename);
}

function readWriteInput(formData: FormData): GalleryWriteInput {
  return { title: readText(formData, "title"), caption: readText(formData, "caption") };
}

function readText(formData: FormData, prefix: string): GalleryTextInput {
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

function emptyLocalized() {
  return { original: null, lines: null, ro: null, en: null, hu: null, it: null };
}

function readUpload(value: FormDataEntryValue | null): Blob | null {
  if (!value || typeof value === "string" || value.size === 0) {
    return null;
  }
  return value;
}

function failure(error: unknown): GallerySaveState {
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

function requestedTargets(field: GalleryTextInput, replaceApproved: boolean): TranslationTarget[] {
  return (["en", "hu", "it"] as const).filter((locale) => replaceApproved || !field[locale].trim());
}

function packLocales(result: TranslationResult): GalleryTranslationField | null {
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
  const [products, events, photos] = await Promise.all([
    database.product.findMany({ where: { venueId }, select: { name: true, description: true } }),
    database.event.findMany({ where: { venueId }, select: { title: true, description: true, location: true, coverAlt: true } }),
    database.galleryPhoto.findMany({ where: { venueId }, select: { title: true, caption: true } }),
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
  for (const row of photos) {
    collectStored(stored, row.title);
    collectStored(stored, row.caption);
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
