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
import { planCoverClear, planCoverCommit } from "@/services/events/event-record";
import {
  isVenueCoverPath,
  isVenueVideoPath,
  maxVideoBytes,
  moveVideoOrder,
  planVideoDeletion,
  planVideoText,
  planVideoVisibility,
  readMp4Frame,
  readVideoStatus,
  readYoutubeId,
  toEditorVenueVideo,
  validateMp4,
  videoCoverPath,
  videoFilePath,
  videoMediaLocation,
  type EditorVenueVideo,
  type VideoTextInput,
  type VideoWriteInput,
} from "@/services/videos/video-record";

export type VideoSaveState =
  | { ok: true; message: string; syncKey: string; video?: EditorVenueVideo }
  | { ok: false; error: string }
  | undefined;

export type VideoTranslationField = { en: string; hu: string; it: string };

export type VideoTranslationPreview = {
  ok: boolean;
  error?: string;
  title: VideoTranslationField | null;
  description: VideoTranslationField | null;
};

const denied = "Nu poți modifica videoclipurile pentru această locație.";
const missing = "Acest videoclip nu a fost găsit.";
const failed = "Videoclipul nu a putut fi salvat.";
const invalidVideo = "Încarcă un fișier MP4 de cel mult 32 MB.";
const invalidLink = "Introdu un link YouTube valid.";
const invalidImage = "Încarcă o imagine JPEG, PNG sau WebP de cel mult 5 MB.";
const photoFailed = "Imaginea nu a putut fi pregătită.";
const usageUnread = "Consumul de traducere nu a putut fi citit. Nu s-a trimis nicio cerere.";

const reasons = {
  length: "Un câmp depășește lungimea permisă.",
  confirm: "Confirmă ștergerea înainte de a continua.",
} as const;

const videoSelect = {
  id: true,
  status: true,
  sourceKind: true,
  sortOrder: true,
  videoSrc: true,
  videoWidth: true,
  videoHeight: true,
  coverSrc: true,
  coverWidth: true,
  coverHeight: true,
  title: true,
  description: true,
  venue: { select: { slug: true } },
} as const;

export async function addVenueVideoAction(_state: VideoSaveState, formData: FormData): Promise<VideoSaveState> {
  return formValue(formData, "source") === "youtube" ? addYoutubeVideo(formData) : addFileVideo(formData);
}

export async function saveVenueVideoAction(_state: VideoSaveState, formData: FormData): Promise<VideoSaveState> {
  const intent = formValue(formData, "intent");
  if (intent === "publish" || intent === "hide") return setVideoVisibility(formData, intent);
  if (intent === "up" || intent === "down") return moveVenueVideo(formData, intent);
  return saveVideoText(formData);
}

export async function replaceVenueVideoAction(_state: VideoSaveState, formData: FormData): Promise<VideoSaveState> {
  return formValue(formData, "source") === "youtube" ? replaceWithYoutube(formData) : replaceWithFile(formData);
}

export async function uploadVenueVideoCoverAction(_state: VideoSaveState, formData: FormData): Promise<VideoSaveState> {
  if (formValue(formData, "intent") === "remove") return clearVideoCover(formData);
  return storeVideoCover(formData);
}

export async function deleteVenueVideoAction(_state: VideoSaveState, formData: FormData): Promise<VideoSaveState> {
  const plan = planVideoDeletion(formValue(formData, "confirm"));
  if (!plan.ok) return { ok: false, error: reasons.confirm };
  const venueId = formValue(formData, "venueId");
  const videoId = formValue(formData, "videoId");
  try {
    const admin = await requireAdminPrincipal();
    assertAuthorized(principalFromAdmin(admin), { permission: PERMISSIONS.MEDIA_MANAGE, venueId });
    const removed = await getDatabase().$transaction(async (transaction) => {
      const video = await transaction.venueVideo.findFirst({
        where: { id: videoId, venueId },
        select: { id: true, sourceKind: true, videoSrc: true, coverSrc: true, venue: { select: { slug: true } } },
      });
      if (!video) return null;
      await transaction.venueVideo.delete({ where: { id: video.id } });
      await transaction.auditLog.create({
        data: buildAuditEntry({
          actorId: admin.userId,
          venueId,
          action: AUDIT_ACTIONS.VIDEO_DELETED,
          entityType: "VenueVideo",
          entityId: video.id,
          metadata: { source: video.sourceKind },
        }),
      });
      return video;
    });
    if (!removed) return { ok: false, error: missing };
    const cleanup = planCoverClear(removed.sourceKind === "file" ? removed.videoSrc : null, true);
    await removeMediaFile(cleanup.deleteFile, removed.venue.slug, removed.id);
    const cover = planCoverClear(removed.coverSrc, true);
    await removeMediaFile(cover.deleteFile, removed.venue.slug, removed.id);
    revalidatePath("/");
    revalidatePath("/admin/videos");
    return { ok: true, message: "Videoclipul a fost șters.", syncKey: randomBytes(8).toString("hex") };
  } catch (error) {
    return failure(error);
  }
}

export async function previewVideoTranslation(input: {
  venueId: string;
  title: VideoTextInput;
  description: VideoTextInput;
  replaceApproved: boolean;
}): Promise<VideoTranslationPreview> {
  const empty = { title: null, description: null };
  try {
    const admin = await requireAdminPrincipal();
    assertAuthorized(principalFromAdmin(admin), { permission: PERMISSIONS.MEDIA_MANAGE, venueId: input.venueId });
    const venue = await getDatabase().venue.findFirst({ where: { id: input.venueId }, select: { id: true } });
    if (!venue) return { ok: false, error: denied, ...empty };
    const fields = [
      ["title", input.title],
      ["description", input.description],
    ] as const;
    if (!fields.some(([, field]) => field.ro.trim())) {
      return { ok: false, error: "Introdu mai întâi titlul sau descrierea în română.", ...empty };
    }
    if (translationConfigStatus() !== "ready") return { ok: false, error: translationSetupMessage, ...empty };
    const usage = await readUsage();
    if (usage === null) return { ok: false, error: usageUnread, ...empty };
    const stored = await storedTranslations(input.venueId);
    const cache = new Map<string, Partial<Record<TranslationTarget, string>>>();
    let used = usage;
    const translated: VideoTranslationPreview = { ok: true, ...empty };
    for (const [key, field] of fields) {
      const source = field.ro.trim();
      const targets = requestedTargets(field, input.replaceApproved);
      if (!source || targets.length === 0) continue;
      const result = await translateRomanian(source, {
        targets,
        stored,
        reuseStored: !input.replaceApproved,
        usedCharacters: used,
        cache,
      });
      if (result.chargedCharacters > 0) {
        await recordSourceCharacters({ actorId: admin.userId, venueId: input.venueId, sourceCharacters: result.chargedCharacters });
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
    if (error instanceof AuthorizationError) return { ok: false, error: denied, ...empty };
    return { ok: false, error: "Traducerea nu a putut fi pregătită.", ...empty };
  }
}

async function addFileVideo(formData: FormData): Promise<VideoSaveState> {
  const venueId = formValue(formData, "venueId");
  const prepared = await readVideoFile(readUpload(formData.get("video")));
  if (!prepared.ok) return prepared;
  try {
    const admin = await requireAdminPrincipal();
    assertAuthorized(principalFromAdmin(admin), { permission: PERMISSIONS.MEDIA_MANAGE, venueId });
    const venue = await getDatabase().venue.findFirst({ where: { id: venueId }, select: { id: true, slug: true } });
    if (!venue) return { ok: false, error: denied };
    const videoId = randomBytes(12).toString("hex");
    const stored = await writeVideoFile({
      actorId: admin.userId,
      venueId,
      videoId,
      slug: venue.slug,
      previousSrc: null,
      bytes: prepared.bytes,
      width: prepared.width,
      height: prepared.height,
      mode: "create",
    });
    if (!stored) return { ok: false, error: failed };
    revalidatePath("/admin/videos");
    return { ok: true, message: "Videoclipul a fost adăugat.", syncKey: randomBytes(8).toString("hex"), video: stored };
  } catch (error) {
    return failure(error);
  }
}

async function addYoutubeVideo(formData: FormData): Promise<VideoSaveState> {
  const venueId = formValue(formData, "venueId");
  const youtubeId = readYoutubeId(formValue(formData, "youtubeUrl"));
  if (!youtubeId) return { ok: false, error: invalidLink };
  try {
    const admin = await requireAdminPrincipal();
    assertAuthorized(principalFromAdmin(admin), { permission: PERMISSIONS.MEDIA_MANAGE, venueId });
    const venue = await getDatabase().venue.findFirst({ where: { id: venueId }, select: { id: true } });
    if (!venue) return { ok: false, error: denied };
    const row = await getDatabase().$transaction(async (transaction) => {
      const latest = await transaction.venueVideo.findFirst({
        where: { venueId },
        orderBy: { sortOrder: "desc" },
        select: { sortOrder: true },
      });
      const created = await transaction.venueVideo.create({
        data: {
          venueId,
          title: asJson(emptyLocalized()),
          description: asJson(emptyLocalized()),
          sourceKind: "youtube",
          videoSrc: youtubeId,
          videoWidth: 1280,
          videoHeight: 720,
          sortOrder: (latest?.sortOrder ?? -1) + 1,
          status: "draft",
        },
        select: videoSelect,
      });
      await transaction.auditLog.create({
        data: buildAuditEntry({
          actorId: admin.userId,
          venueId,
          action: AUDIT_ACTIONS.VIDEO_CREATED,
          entityType: "VenueVideo",
          entityId: created.id,
          metadata: { source: "youtube" },
        }),
      });
      return created;
    });
    revalidatePath("/admin/videos");
    return {
      ok: true,
      message: "Videoclipul a fost adăugat.",
      syncKey: randomBytes(8).toString("hex"),
      video: toEditorVenueVideo({ ...row, venueSlug: row.venue.slug }) ?? undefined,
    };
  } catch (error) {
    return failure(error);
  }
}

async function replaceWithFile(formData: FormData): Promise<VideoSaveState> {
  const venueId = formValue(formData, "venueId");
  const videoId = formValue(formData, "videoId");
  const prepared = await readVideoFile(readUpload(formData.get("video")));
  if (!prepared.ok) return prepared;
  try {
    const admin = await requireAdminPrincipal();
    assertAuthorized(principalFromAdmin(admin), { permission: PERMISSIONS.MEDIA_MANAGE, venueId });
    const current = await getDatabase().venueVideo.findFirst({
      where: { id: videoId, venueId },
      select: { id: true, sourceKind: true, videoSrc: true, venue: { select: { slug: true } } },
    });
    if (!current) return { ok: false, error: missing };
    const stored = await writeVideoFile({
      actorId: admin.userId,
      venueId,
      videoId: current.id,
      slug: current.venue.slug,
      previousSrc: current.sourceKind === "file" ? current.videoSrc : null,
      bytes: prepared.bytes,
      width: prepared.width,
      height: prepared.height,
      mode: "replace",
    });
    if (!stored) return { ok: false, error: failed };
    revalidatePath("/");
    revalidatePath("/admin/videos");
    return { ok: true, message: "Videoclipul a fost înlocuit.", syncKey: randomBytes(8).toString("hex"), video: stored };
  } catch (error) {
    return failure(error);
  }
}

async function replaceWithYoutube(formData: FormData): Promise<VideoSaveState> {
  const venueId = formValue(formData, "venueId");
  const videoId = formValue(formData, "videoId");
  const youtubeId = readYoutubeId(formValue(formData, "youtubeUrl"));
  if (!youtubeId) return { ok: false, error: invalidLink };
  try {
    const admin = await requireAdminPrincipal();
    assertAuthorized(principalFromAdmin(admin), { permission: PERMISSIONS.MEDIA_MANAGE, venueId });
    const current = await getDatabase().venueVideo.findFirst({
      where: { id: videoId, venueId },
      select: { id: true, sourceKind: true, videoSrc: true, venue: { select: { slug: true } } },
    });
    if (!current) return { ok: false, error: missing };
    const row = await getDatabase().$transaction(async (transaction) => {
      const updated = await transaction.venueVideo.update({
        where: { id: current.id },
        data: { sourceKind: "youtube", videoSrc: youtubeId, videoWidth: 1280, videoHeight: 720 },
        select: videoSelect,
      });
      await transaction.auditLog.create({
        data: buildAuditEntry({
          actorId: admin.userId,
          venueId,
          action: AUDIT_ACTIONS.VIDEO_UPDATED,
          entityType: "VenueVideo",
          entityId: current.id,
          metadata: { source: "youtube" },
        }),
      });
      return updated;
    });
    if (current.sourceKind === "file") {
      const cleanup = planCoverCommit({ previousSrc: current.videoSrc, nextSrc: youtubeId, databaseUpdated: true });
      await removeMediaFile(cleanup.deleteFile, current.venue.slug, current.id);
    }
    revalidatePath("/");
    revalidatePath("/admin/videos");
    return {
      ok: true,
      message: "Videoclipul a fost înlocuit.",
      syncKey: randomBytes(8).toString("hex"),
      video: toEditorVenueVideo({ ...row, venueSlug: row.venue.slug }) ?? undefined,
    };
  } catch (error) {
    return failure(error);
  }
}

async function saveVideoText(formData: FormData): Promise<VideoSaveState> {
  const venueId = formValue(formData, "venueId");
  const videoId = formValue(formData, "videoId");
  try {
    const admin = await requireAdminPrincipal();
    assertAuthorized(principalFromAdmin(admin), { permission: PERMISSIONS.MEDIA_MANAGE, venueId });
    const current = await getDatabase().venueVideo.findFirst({
      where: { id: videoId, venueId },
      select: { title: true, description: true, status: true },
    });
    if (!current) return { ok: false, error: missing };
    const status = readVideoStatus(current.status);
    if (!status) return { ok: false, error: failed };
    const plan = planVideoText(
      { title: readLocalized(current.title), description: readLocalized(current.description), status },
      readWriteInput(formData),
    );
    if (!plan.ok) return { ok: false, error: reasons[plan.reason] };
    const row = await getDatabase().$transaction(async (transaction) => {
      const updated = await transaction.venueVideo.update({
        where: { id: videoId },
        data: { title: asJson(plan.text.title), description: asJson(plan.text.description) },
        select: videoSelect,
      });
      await transaction.auditLog.create({
        data: buildAuditEntry({
          actorId: admin.userId,
          venueId,
          action: AUDIT_ACTIONS.VIDEO_UPDATED,
          entityType: "VenueVideo",
          entityId: videoId,
          metadata: {},
        }),
      });
      return updated;
    });
    revalidatePath("/");
    revalidatePath("/admin/videos");
    return {
      ok: true,
      message: "Videoclipul a fost salvat.",
      syncKey: randomBytes(8).toString("hex"),
      video: toEditorVenueVideo({ ...row, venueSlug: row.venue.slug }) ?? undefined,
    };
  } catch (error) {
    return failure(error);
  }
}

async function setVideoVisibility(formData: FormData, intent: "publish" | "hide"): Promise<VideoSaveState> {
  const venueId = formValue(formData, "venueId");
  const videoId = formValue(formData, "videoId");
  try {
    const admin = await requireAdminPrincipal();
    assertAuthorized(principalFromAdmin(admin), { permission: PERMISSIONS.MEDIA_MANAGE, venueId });
    const current = await getDatabase().venueVideo.findFirst({ where: { id: videoId, venueId }, select: { status: true } });
    const status = current ? readVideoStatus(current.status) : null;
    if (!status) return { ok: false, error: missing };
    const plan = planVideoVisibility(status, intent);
    const row = await getDatabase().$transaction(async (transaction) => {
      const updated = await transaction.venueVideo.update({
        where: { id: videoId },
        data: { status: plan.status },
        select: videoSelect,
      });
      await transaction.auditLog.create({
        data: buildAuditEntry({
          actorId: admin.userId,
          venueId,
          action: intent === "publish" ? AUDIT_ACTIONS.VIDEO_PUBLISHED : AUDIT_ACTIONS.VIDEO_HIDDEN,
          entityType: "VenueVideo",
          entityId: videoId,
          metadata: { status: plan.status },
        }),
      });
      return updated;
    });
    revalidatePath("/");
    revalidatePath("/admin/videos");
    return {
      ok: true,
      message: intent === "publish" ? "Videoclipul a fost publicat." : "Videoclipul a fost ascuns.",
      syncKey: randomBytes(8).toString("hex"),
      video: toEditorVenueVideo({ ...row, venueSlug: row.venue.slug }) ?? undefined,
    };
  } catch (error) {
    return failure(error);
  }
}

async function moveVenueVideo(formData: FormData, direction: "up" | "down"): Promise<VideoSaveState> {
  const venueId = formValue(formData, "venueId");
  const videoId = formValue(formData, "videoId");
  try {
    const admin = await requireAdminPrincipal();
    assertAuthorized(principalFromAdmin(admin), { permission: PERMISSIONS.MEDIA_MANAGE, venueId });
    const rows = await getDatabase().venueVideo.findMany({
      where: { venueId },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      select: { id: true },
    });
    const next = moveVideoOrder(rows.map((row) => row.id), videoId, direction);
    if (!next) return { ok: true, message: "Ordinea este deja la limită.", syncKey: randomBytes(8).toString("hex") };
    await getDatabase().$transaction(async (transaction) => {
      for (const [index, id] of next.entries()) {
        await transaction.venueVideo.update({ where: { id }, data: { sortOrder: index } });
      }
      await transaction.auditLog.create({
        data: buildAuditEntry({
          actorId: admin.userId,
          venueId,
          action: AUDIT_ACTIONS.VIDEO_UPDATED,
          entityType: "VenueVideo",
          entityId: videoId,
          metadata: { moved: direction },
        }),
      });
    });
    revalidatePath("/");
    revalidatePath("/admin/videos");
    return { ok: true, message: "Ordinea a fost salvată.", syncKey: randomBytes(8).toString("hex") };
  } catch (error) {
    return failure(error);
  }
}

async function storeVideoCover(formData: FormData): Promise<VideoSaveState> {
  const venueId = formValue(formData, "venueId");
  const videoId = formValue(formData, "videoId");
  const prepared = await readCoverFile(readUpload(formData.get("image")));
  if (!prepared.ok) return prepared;
  try {
    const admin = await requireAdminPrincipal();
    assertAuthorized(principalFromAdmin(admin), { permission: PERMISSIONS.MEDIA_MANAGE, venueId });
    const current = await getDatabase().venueVideo.findFirst({
      where: { id: videoId, venueId },
      select: { id: true, coverSrc: true, venue: { select: { slug: true } } },
    });
    if (!current) return { ok: false, error: missing };
    const relative = videoCoverPath(current.venue.slug, current.id, randomBytes(8).toString("hex"));
    const location = relative ? videoMediaLocation(relative, current.venue.slug, current.id) : null;
    if (!relative || !location) return { ok: false, error: photoFailed };
    const absolute = absoluteMedia(location);
    await mkdir(path.dirname(absolute), { recursive: true });
    await writeFile(absolute, prepared.bytes);
    try {
      const row = await getDatabase().$transaction(async (transaction) => {
        const updated = await transaction.venueVideo.update({
          where: { id: current.id },
          data: { coverSrc: relative, coverWidth: prepared.width, coverHeight: prepared.height },
          select: videoSelect,
        });
        await transaction.auditLog.create({
          data: buildAuditEntry({
            actorId: admin.userId,
            venueId,
            action: AUDIT_ACTIONS.VIDEO_UPDATED,
            entityType: "VenueVideo",
            entityId: current.id,
            metadata: { cover: relative },
          }),
        });
        return updated;
      });
      const cleanup = planCoverCommit({ previousSrc: current.coverSrc, nextSrc: relative, databaseUpdated: true });
      await removeMediaFile(cleanup.deleteFile, current.venue.slug, current.id);
      revalidatePath("/");
      revalidatePath("/admin/videos");
      return {
        ok: true,
        message: current.coverSrc ? "Imaginea a fost înlocuită." : "Imaginea a fost adăugată.",
        syncKey: randomBytes(8).toString("hex"),
        video: toEditorVenueVideo({ ...row, venueSlug: row.venue.slug }) ?? undefined,
      };
    } catch (error) {
      const cleanup = planCoverCommit({ previousSrc: current.coverSrc, nextSrc: relative, databaseUpdated: false });
      await removeMediaFile(cleanup.deleteFile, current.venue.slug, current.id);
      throw error;
    }
  } catch (error) {
    return failure(error);
  }
}

async function clearVideoCover(formData: FormData): Promise<VideoSaveState> {
  const venueId = formValue(formData, "venueId");
  const videoId = formValue(formData, "videoId");
  try {
    const admin = await requireAdminPrincipal();
    assertAuthorized(principalFromAdmin(admin), { permission: PERMISSIONS.MEDIA_MANAGE, venueId });
    const cleared = await getDatabase().$transaction(async (transaction) => {
      const video = await transaction.venueVideo.findFirst({
        where: { id: videoId, venueId },
        select: { id: true, coverSrc: true, venue: { select: { slug: true } } },
      });
      if (!video) return null;
      const row = await transaction.venueVideo.update({
        where: { id: video.id },
        data: { coverSrc: null, coverWidth: null, coverHeight: null },
        select: videoSelect,
      });
      await transaction.auditLog.create({
        data: buildAuditEntry({
          actorId: admin.userId,
          venueId,
          action: AUDIT_ACTIONS.VIDEO_UPDATED,
          entityType: "VenueVideo",
          entityId: video.id,
          metadata: { coverRemoved: true },
        }),
      });
      return { row, coverSrc: video.coverSrc, slug: video.venue.slug, id: video.id };
    });
    if (!cleared) return { ok: false, error: missing };
    const cleanup = planCoverClear(cleared.coverSrc, true);
    await removeMediaFile(cleanup.deleteFile, cleared.slug, cleared.id);
    revalidatePath("/");
    revalidatePath("/admin/videos");
    return {
      ok: true,
      message: "Imaginea a fost ștearsă.",
      syncKey: randomBytes(8).toString("hex"),
      video: toEditorVenueVideo({ ...cleared.row, venueSlug: cleared.row.venue.slug }) ?? undefined,
    };
  } catch (error) {
    return failure(error);
  }
}

async function writeVideoFile(input: {
  actorId: string;
  venueId: string;
  videoId: string;
  slug: string;
  previousSrc: string | null;
  bytes: Uint8Array;
  width: number;
  height: number;
  mode: "create" | "replace";
}): Promise<EditorVenueVideo | null> {
  const relative = videoFilePath(input.slug, input.videoId, randomBytes(8).toString("hex"));
  const location = relative ? videoMediaLocation(relative, input.slug, input.videoId) : null;
  if (!relative || !location) return null;
  const absolute = absoluteMedia(location);
  await mkdir(path.dirname(absolute), { recursive: true });
  await writeFile(absolute, input.bytes);
  try {
    const updated = await getDatabase().$transaction(async (transaction) => {
      if (input.mode === "create") {
        const latest = await transaction.venueVideo.findFirst({
          where: { venueId: input.venueId },
          orderBy: { sortOrder: "desc" },
          select: { sortOrder: true },
        });
        const row = await transaction.venueVideo.create({
          data: {
            id: input.videoId,
            venueId: input.venueId,
            title: asJson(emptyLocalized()),
            description: asJson(emptyLocalized()),
            sourceKind: "file",
            videoSrc: relative,
            videoWidth: input.width,
            videoHeight: input.height,
            sortOrder: (latest?.sortOrder ?? -1) + 1,
            status: "draft",
          },
          select: videoSelect,
        });
        await transaction.auditLog.create({
          data: buildAuditEntry({
            actorId: input.actorId,
            venueId: input.venueId,
            action: AUDIT_ACTIONS.VIDEO_CREATED,
            entityType: "VenueVideo",
            entityId: row.id,
            metadata: { source: "file" },
          }),
        });
        return toEditorVenueVideo({ ...row, venueSlug: row.venue.slug });
      }
      const row = await transaction.venueVideo.update({
        where: { id: input.videoId },
        data: { sourceKind: "file", videoSrc: relative, videoWidth: input.width, videoHeight: input.height },
        select: videoSelect,
      });
      await transaction.auditLog.create({
        data: buildAuditEntry({
          actorId: input.actorId,
          venueId: input.venueId,
          action: AUDIT_ACTIONS.VIDEO_UPDATED,
          entityType: "VenueVideo",
          entityId: row.id,
          metadata: { source: "file" },
        }),
      });
      return toEditorVenueVideo({ ...row, venueSlug: row.venue.slug });
    });
    const cleanup = planCoverCommit({ previousSrc: input.previousSrc, nextSrc: relative, databaseUpdated: Boolean(updated) });
    await removeMediaFile(cleanup.deleteFile, input.slug, input.videoId);
    return updated;
  } catch (error) {
    const cleanup = planCoverCommit({ previousSrc: input.previousSrc, nextSrc: relative, databaseUpdated: false });
    await removeMediaFile(cleanup.deleteFile, input.slug, input.videoId);
    throw error;
  }
}

async function readVideoFile(
  file: Blob | null,
): Promise<{ ok: true; bytes: Uint8Array; width: number; height: number } | { ok: false; error: string }> {
  if (!file || file.size > maxVideoBytes) {
    return { ok: false, error: file && file.size > maxVideoBytes ? "Videoclipul depășește 32 MB." : invalidVideo };
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!validateMp4(bytes)) return { ok: false, error: invalidVideo };
  const frame = readMp4Frame(bytes) ?? { width: 1280, height: 720 };
  return { ok: true, bytes, width: frame.width, height: frame.height };
}

async function readCoverFile(
  file: Blob | null,
): Promise<{ ok: true; bytes: Buffer; width: number; height: number } | { ok: false; error: string }> {
  if (!file || file.size > maxProductImageBytes) {
    return { ok: false, error: file && file.size > maxProductImageBytes ? "Imaginea depășește 5 MB." : invalidImage };
  }
  const optimized = await optimizeProductImage(new Uint8Array(await file.arrayBuffer()));
  if (!optimized.ok) return { ok: false, error: optimized.reason === "invalid" ? invalidImage : photoFailed };
  const metadata = await sharp(optimized.bytes).metadata();
  if (!metadata.width || !metadata.height) return { ok: false, error: photoFailed };
  return { ok: true, bytes: optimized.bytes, width: metadata.width, height: metadata.height };
}

async function removeMediaFile(src: string | null, slug: string, videoId: string) {
  if (!src || (!isVenueVideoPath(src, slug, videoId) && !isVenueCoverPath(src, slug, videoId))) return;
  const location = videoMediaLocation(src, slug, videoId);
  if (!location) return;
  await unlink(absoluteMedia(location)).catch(() => undefined);
}

function absoluteMedia(location: { directory: string[]; filename: string }) {
  return path.join(process.cwd(), "public", ...location.directory, location.filename);
}

function readWriteInput(formData: FormData): VideoWriteInput {
  return { title: readText(formData, "title"), description: readText(formData, "description") };
}

function readText(formData: FormData, prefix: string): VideoTextInput {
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
  if (!value || typeof value === "string" || value.size === 0) return null;
  return value;
}

function failure(error: unknown): VideoSaveState {
  unstable_rethrow(error);
  if (error instanceof AuthorizationError) return { ok: false, error: denied };
  return { ok: false, error: failed };
}

function principalFromAdmin(admin: AdminContext): Principal {
  if (admin.access.role === ROLES.SUPER_ADMIN) {
    return { userId: admin.userId, isSuperAdmin: true, memberships: [] };
  }
  return {
    userId: admin.userId,
    isSuperAdmin: false,
    memberships: admin.access.venueIds.map((venueId) => ({ venueId, role: ROLES.VENUE_ADMIN, canManageStaff: false })),
  };
}

function requestedTargets(field: VideoTextInput, replaceApproved: boolean): TranslationTarget[] {
  return (["en", "hu", "it"] as const).filter((locale) => replaceApproved || !field[locale].trim());
}

function packLocales(result: TranslationResult): VideoTranslationField | null {
  const partial = result.ok ? { en: result.en, hu: result.hu, it: result.it } : result.partial;
  const field = { en: partial.en?.trim() ?? "", hu: partial.hu?.trim() ?? "", it: partial.it?.trim() ?? "" };
  if (!field.en && !field.hu && !field.it) return null;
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
  const [products, events, photos, videos] = await Promise.all([
    database.product.findMany({ where: { venueId }, select: { name: true, description: true } }),
    database.event.findMany({ where: { venueId }, select: { title: true, description: true, location: true, coverAlt: true } }),
    database.galleryPhoto.findMany({ where: { venueId }, select: { title: true, caption: true } }),
    database.venueVideo.findMany({ where: { venueId }, select: { title: true, description: true } }),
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
  for (const row of videos) {
    collectStored(stored, row.title);
    collectStored(stored, row.description);
  }
  return stored;
}

function collectStored(stored: StoredTranslation[], value: unknown) {
  const text = readLocalized(value);
  const source = translationSource(text);
  if (!source) return;
  stored.push({ source, en: text.en, hu: text.hu, it: text.it });
}
