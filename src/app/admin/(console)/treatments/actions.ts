"use server";

import { randomBytes } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { guides, services } from "@/content/krissdent-clinic";
import { getDatabase } from "@/database/client";
import { requireAdminPrincipal, type AdminContext } from "@/services/auth/admin-session";
import { AuthorizationError, assertAuthorized, type Principal } from "@/services/auth/authorization";
import { PERMISSIONS, ROLES } from "@/services/auth/permissions";
import { loadClinicAppearance, saveClinicAppearance } from "@/services/clinic-visuals/appearance-store";
import {
  clinicVisualMediaPath,
  inferVideoKind,
  isManagedClinicMediaPath,
  mergeClinicAppearance,
  readVisualCatalog,
  type ClinicAppearance,
  type TreatmentVisual,
  type VisualCatalog,
} from "@/services/clinic-visuals/clinic-visuals";
import { optimizeVenuePhoto } from "@/services/gallery/venue-photo";
import { validateMp4 } from "@/services/videos/video-record";

export type TreatmentSaveState = { ok: true; message: string } | { ok: false; error: string } | undefined;

const denied = "Nu poți modifica conținutul vizual pentru această locație.";
const failed = "Modificarea nu a putut fi salvată.";

export async function saveHeroImageAction(_state: TreatmentSaveState, formData: FormData): Promise<TreatmentSaveState> {
  const venueId = String(formData.get("venueId") ?? "");
  const file = await readUpload(formData.get("image"));
  if (!file) return { ok: false, error: "Încarcă o imagine JPG, PNG sau WEBP." };
  try {
    const { venue } = await authorizeVenue(venueId);
    const prepared = await optimizeVenuePhoto(file.bytes);
    if (!prepared.ok) return { ok: false, error: "Imaginea nu a putut fi pregătită." };

    const appearance = await loadClinicAppearance(venue.slug);
    const previous = appearance.heroImageSrc;
    const relative = clinicVisualMediaPath(venue.slug, `hero-${randomBytes(8).toString("hex")}.webp`);
    if (!relative) return { ok: false, error: failed };
    await writeManagedFile(relative, prepared.image);
    appearance.heroImageSrc = relative;
    appearance.heroImageWidth = prepared.width;
    appearance.heroImageHeight = prepared.height;
    await saveClinicAppearance(venue.slug, appearance);
    await maybeDeleteManaged(previous, venue.slug);
    revalidatePublic();
    return { ok: true, message: "Fundalul Hero a fost actualizat." };
  } catch (error) {
    if (error instanceof AuthorizationError) return { ok: false, error: denied };
    return { ok: false, error: failed };
  }
}

export async function resetHeroImageAction(_state: TreatmentSaveState, formData: FormData): Promise<TreatmentSaveState> {
  const venueId = String(formData.get("venueId") ?? "");
  try {
    const { venue } = await authorizeVenue(venueId);
    const appearance = await loadClinicAppearance(venue.slug);
    const previous = appearance.heroImageSrc;
    const defaults = mergeClinicAppearance(null);
    appearance.heroImageSrc = defaults.heroImageSrc;
    appearance.heroImageWidth = defaults.heroImageWidth;
    appearance.heroImageHeight = defaults.heroImageHeight;
    await saveClinicAppearance(venue.slug, appearance);
    await maybeDeleteManaged(previous, venue.slug);
    revalidatePublic();
    return { ok: true, message: "Fundalul Hero a revenit la imaginea demo." };
  } catch (error) {
    if (error instanceof AuthorizationError) return { ok: false, error: denied };
    return { ok: false, error: failed };
  }
}

export async function saveTreatmentVideoAction(_state: TreatmentSaveState, formData: FormData): Promise<TreatmentSaveState> {
  const venueId = String(formData.get("venueId") ?? "");
  const catalog = readVisualCatalog(formData.get("catalog")) ?? "treatments";
  const treatmentId = String(formData.get("treatmentId") ?? "");
  if (!isValidItem(catalog, treatmentId)) return { ok: false, error: "Elementul nu a fost găsit." };
  const link = String(formData.get("videoUrl") ?? "").trim();
  const file = await readUpload(formData.get("videoFile"));

  try {
    const { venue } = await authorizeVenue(venueId);
    const appearance = await loadClinicAppearance(venue.slug);
    const current = readVisual(appearance, catalog, treatmentId);
    const previousVideo = current.videoKind === "file" ? current.videoSrc : null;

    if (file) {
      if (file.bytes.length > 32 * 1024 * 1024) return { ok: false, error: "Videoclipul depășește 32 MB." };
      if (!validateMp4(file.bytes)) return { ok: false, error: "Încarcă un fișier MP4 valid." };
      const relative = clinicVisualMediaPath(venue.slug, `${catalog}-${treatmentId}-video-${randomBytes(8).toString("hex")}.mp4`);
      if (!relative) return { ok: false, error: failed };
      await writeManagedFile(relative, Buffer.from(file.bytes));
      current.videoKind = "file";
      current.videoSrc = relative;
    } else if (link) {
      const kind = inferVideoKind(link);
      if (!kind || kind === "file") {
        return { ok: false, error: "Link invalid. Folosește YouTube, Vimeo sau un Reel (Instagram/Facebook)." };
      }
      current.videoKind = kind;
      current.videoSrc = link;
    } else {
      current.videoKind = null;
      current.videoSrc = null;
    }

    writeVisual(appearance, catalog, treatmentId, current);
    await saveClinicAppearance(venue.slug, appearance);
    if (previousVideo && previousVideo !== current.videoSrc) await maybeDeleteManaged(previousVideo, venue.slug);
    revalidatePublic();
    return { ok: true, message: "Videoclipul a fost salvat." };
  } catch (error) {
    if (error instanceof AuthorizationError) return { ok: false, error: denied };
    return { ok: false, error: failed };
  }
}

export async function addTreatmentPhotoAction(_state: TreatmentSaveState, formData: FormData): Promise<TreatmentSaveState> {
  const venueId = String(formData.get("venueId") ?? "");
  const catalog = readVisualCatalog(formData.get("catalog")) ?? "treatments";
  const treatmentId = String(formData.get("treatmentId") ?? "");
  if (!isValidItem(catalog, treatmentId)) return { ok: false, error: "Elementul nu a fost găsit." };
  const file = await readUpload(formData.get("image"));
  if (!file) return { ok: false, error: "Încarcă o imagine JPG, PNG sau WEBP." };

  try {
    const { venue } = await authorizeVenue(venueId);
    const prepared = await optimizeVenuePhoto(file.bytes);
    if (!prepared.ok) return { ok: false, error: "Imaginea nu a putut fi pregătită." };

    const appearance = await loadClinicAppearance(venue.slug);
    const current = readVisual(appearance, catalog, treatmentId);
    const relative = clinicVisualMediaPath(venue.slug, `${catalog}-${treatmentId}-photo-${randomBytes(8).toString("hex")}.webp`);
    if (!relative) return { ok: false, error: failed };
    await writeManagedFile(relative, prepared.image);
    current.photos = [...current.photos, { src: relative, width: prepared.width, height: prepared.height }];
    if (!current.posterSrc) {
      current.posterSrc = relative;
      current.posterWidth = prepared.width;
      current.posterHeight = prepared.height;
    }
    writeVisual(appearance, catalog, treatmentId, current);
    await saveClinicAppearance(venue.slug, appearance);
    revalidatePublic();
    return { ok: true, message: "Fotografia a fost adăugată." };
  } catch (error) {
    if (error instanceof AuthorizationError) return { ok: false, error: denied };
    return { ok: false, error: failed };
  }
}

export async function removeTreatmentPhotoAction(_state: TreatmentSaveState, formData: FormData): Promise<TreatmentSaveState> {
  const venueId = String(formData.get("venueId") ?? "");
  const catalog = readVisualCatalog(formData.get("catalog")) ?? "treatments";
  const treatmentId = String(formData.get("treatmentId") ?? "");
  const photoSrc = String(formData.get("photoSrc") ?? "");
  if (!isValidItem(catalog, treatmentId)) return { ok: false, error: "Elementul nu a fost găsit." };

  try {
    const { venue } = await authorizeVenue(venueId);
    const appearance = await loadClinicAppearance(venue.slug);
    const current = readVisual(appearance, catalog, treatmentId);
    current.photos = current.photos.filter((photo) => photo.src !== photoSrc);
    if (current.posterSrc === photoSrc) {
      const first = current.photos[0];
      current.posterSrc = first?.src ?? null;
      current.posterWidth = first?.width ?? null;
      current.posterHeight = first?.height ?? null;
    }
    writeVisual(appearance, catalog, treatmentId, current);
    await saveClinicAppearance(venue.slug, appearance);
    await maybeDeleteManaged(photoSrc, venue.slug);
    revalidatePublic();
    return { ok: true, message: "Fotografia a fost ștearsă." };
  } catch (error) {
    if (error instanceof AuthorizationError) return { ok: false, error: denied };
    return { ok: false, error: failed };
  }
}

export async function setTreatmentPosterAction(_state: TreatmentSaveState, formData: FormData): Promise<TreatmentSaveState> {
  const venueId = String(formData.get("venueId") ?? "");
  const catalog = readVisualCatalog(formData.get("catalog")) ?? "treatments";
  const treatmentId = String(formData.get("treatmentId") ?? "");
  const photoSrc = String(formData.get("photoSrc") ?? "");
  if (!isValidItem(catalog, treatmentId)) return { ok: false, error: "Elementul nu a fost găsit." };
  try {
    const { venue } = await authorizeVenue(venueId);
    const appearance = await loadClinicAppearance(venue.slug);
    const current = readVisual(appearance, catalog, treatmentId);
    const photo = current.photos.find((item) => item.src === photoSrc);
    if (!photo) return { ok: false, error: "Fotografia nu a fost găsită." };
    current.posterSrc = photo.src;
    current.posterWidth = photo.width;
    current.posterHeight = photo.height;
    writeVisual(appearance, catalog, treatmentId, current);
    await saveClinicAppearance(venue.slug, appearance);
    revalidatePublic();
    return { ok: true, message: "Thumbnail-ul a fost setat." };
  } catch (error) {
    if (error instanceof AuthorizationError) return { ok: false, error: denied };
    return { ok: false, error: failed };
  }
}

function isValidItem(catalog: VisualCatalog, id: string): boolean {
  if (catalog === "menuCover") return id === "cover";
  if (catalog === "specialties") return services.some((service) => service.id === id);
  return guides.some((guide) => guide.id === id);
}

function readVisual(appearance: ClinicAppearance, catalog: VisualCatalog, id: string): TreatmentVisual {
  if (catalog === "menuCover") return { ...appearance.menuCover, photos: [...appearance.menuCover.photos] };
  const map = catalog === "specialties" ? appearance.specialties : appearance.treatments;
  const existing = map[id];
  if (!existing) throw new Error("missing visual");
  return { ...existing, photos: [...existing.photos] };
}

function writeVisual(appearance: ClinicAppearance, catalog: VisualCatalog, id: string, visual: TreatmentVisual) {
  if (catalog === "menuCover") {
    appearance.menuCover = visual;
    return;
  }
  if (catalog === "specialties") {
    appearance.specialties[id] = visual;
    return;
  }
  appearance.treatments[id] = visual;
}

async function authorizeVenue(venueId: string) {
  const admin = await requireAdminPrincipal();
  assertAuthorized(principalFromAdmin(admin), { permission: PERMISSIONS.MEDIA_MANAGE, venueId });
  const venue = await getDatabase().venue.findFirst({ where: { id: venueId }, select: { id: true, slug: true } });
  if (!venue) throw new AuthorizationError("missing_venue");
  return { admin, venue };
}

function revalidatePublic() {
  revalidatePath("/");
  revalidatePath("/vizita-fara-durere");
  revalidatePath("/tratamente");
  revalidatePath("/admin/treatments");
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

async function readUpload(value: FormDataEntryValue | null): Promise<{ bytes: Uint8Array; type: string } | null> {
  if (!value || typeof value === "string") return null;
  if (value.size <= 0) return null;
  const bytes = new Uint8Array(await value.arrayBuffer());
  return { bytes, type: value.type };
}

async function writeManagedFile(relative: string, bytes: Buffer) {
  const absolute = path.join(process.cwd(), "public", ...relative.split("/").filter(Boolean));
  await mkdir(path.dirname(absolute), { recursive: true });
  await writeFile(absolute, bytes);
}

async function maybeDeleteManaged(src: string | null | undefined, venueSlug: string) {
  if (!src || !isManagedClinicMediaPath(src, venueSlug)) return;
  try {
    await unlink(path.join(process.cwd(), "public", ...src.split("/").filter(Boolean)));
  } catch {
    // Missing file is fine.
  }
}
