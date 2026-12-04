import type { BrandLocale } from "@/configuration/brand";
import type { GalleryImage } from "@/content/gallery";
import { maxProductImageBytes, mergeLocalized, readLocalized } from "@/services/catalog/product-record";

export const maxVenuePhotoBytes = 25 * 1024 * 1024;
export const venuePhotoMaxWidth = 1600;
export const venuePhotoThumbWidth = 480;
export const venuePhotoTooLargeMessage = "Imaginea depășește 25 MB.";
export const venuePhotoTypeMessage = "Încarcă o imagine JPEG, PNG sau WebP de cel mult 25 MB.";
import { sourceText } from "@/services/catalog/menu-text";
import type { LocalizedText } from "@/services/catalog/types";

export const galleryStatuses = ["draft", "published"] as const;
export type GalleryStatus = (typeof galleryStatuses)[number];

export type GalleryTextInput = {
  ro: string;
  en: string;
  hu: string;
  it: string;
};

export type GalleryWriteInput = {
  title: GalleryTextInput;
  caption: GalleryTextInput;
};

export type StoredGalleryText = {
  title: LocalizedText;
  caption: LocalizedText;
  status: GalleryStatus;
};

export type EditorGalleryPhoto = {
  id: string;
  status: GalleryStatus;
  sortOrder: number;
  cover: boolean;
  imageSrc: string;
  imageWidth: number;
  imageHeight: number;
  title: GalleryTextInput;
  caption: GalleryTextInput;
};

export type PublicGalleryPhoto = {
  id: string;
  title: LocalizedText;
  caption: LocalizedText;
  imageSrc: string;
  imageWidth: number;
  imageHeight: number;
  sortOrder: number;
  cover: boolean;
};

const textLimits = { title: 200, caption: 4000 } as const;

export function readGalleryStatus(value: unknown): GalleryStatus | null {
  return value === "draft" || value === "published" ? value : null;
}

export function isPublicGalleryPhoto(status: GalleryStatus): boolean {
  return status === "published";
}

export function planGalleryVisibility(
  status: GalleryStatus,
  intent: "publish" | "hide",
): { status: GalleryStatus; changed: boolean } {
  const next: GalleryStatus = intent === "publish" ? "published" : "draft";
  return { status: next, changed: status !== next };
}

export function planMainCover(
  photos: readonly { id: string; status: GalleryStatus }[],
  photoId: string,
): { ok: true; coverId: string } | { ok: false; reason: "missing" | "draft" } {
  const photo = photos.find((item) => item.id === photoId);
  if (!photo) {
    return { ok: false, reason: "missing" };
  }
  if (photo.status !== "published") {
    return { ok: false, reason: "draft" };
  }
  return { ok: true, coverId: photo.id };
}

export function coverAfterVisibility(cover: boolean, nextStatus: GalleryStatus): boolean {
  return cover && nextStatus === "published";
}

export function planGalleryDeletion(confirm: string): { ok: true } | { ok: false; reason: "confirm" } {
  return confirm === "yes" ? { ok: true } : { ok: false, reason: "confirm" };
}

export function moveGalleryOrder(ids: readonly string[], id: string, direction: "up" | "down"): string[] | null {
  const index = ids.indexOf(id);
  if (index < 0) {
    return null;
  }
  const target = direction === "up" ? index - 1 : index + 1;
  if (target < 0 || target >= ids.length) {
    return null;
  }
  const next = [...ids];
  const [item] = next.splice(index, 1);
  next.splice(target, 0, item!);
  return next;
}

export function planGalleryText(
  existing: StoredGalleryText | null,
  input: GalleryWriteInput,
): { ok: true; text: StoredGalleryText } | { ok: false; reason: "length" } {
  const title = applyText(existing?.title ?? null, input.title, textLimits.title);
  const caption = applyText(existing?.caption ?? null, input.caption, textLimits.caption);
  if (!title || !caption) {
    return { ok: false, reason: "length" };
  }
  return {
    ok: true,
    text: {
      title,
      caption,
      status: existing?.status ?? "draft",
    },
  };
}

export function galleryImagePath(venueSlug: string, photoId: string, imageId: string): string | null {
  if (!isSlug(venueSlug) || !isPhotoId(photoId) || !/^[a-f0-9]{16}$/i.test(imageId)) {
    return null;
  }
  return `/media/${venueSlug}/gallery/${photoId}/${imageId}.webp`;
}

export function isGalleryImagePath(src: string, venueSlug: string, photoId: string): boolean {
  if (!isSlug(venueSlug) || !isPhotoId(photoId)) {
    return false;
  }
  const pattern = new RegExp(`^/media/${escapeRegExp(venueSlug)}/gallery/${escapeRegExp(photoId)}/[a-f0-9]{16}\\.webp$`, "i");
  return pattern.test(src);
}

export function galleryImageLocation(
  src: string,
  venueSlug: string,
  photoId: string,
): { directory: string[]; filename: string } | null {
  if (!isGalleryImagePath(src, venueSlug, photoId)) {
    return null;
  }
  return { directory: ["media", venueSlug, "gallery", photoId], filename: src.slice(src.lastIndexOf("/") + 1) };
}

export function gallerySelectionError(file: { size: number; type: string }): string | null {
  const type = file.type.trim().toLowerCase();
  if (type && type !== "image/jpeg" && type !== "image/png" && type !== "image/webp") {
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

export function venuePhotoSelectionError(file: { size: number; type: string }): string | null {
  const type = file.type.trim().toLowerCase();
  if (type && type !== "image/jpeg" && type !== "image/png" && type !== "image/webp") {
    return venuePhotoTypeMessage;
  }
  if (file.size > maxVenuePhotoBytes) {
    return venuePhotoTooLargeMessage;
  }
  if (file.size <= 0) {
    return venuePhotoTypeMessage;
  }
  return null;
}

export function venuePhotoThumbPath(src: string): string | null {
  if (!/^\/media\/[a-z0-9-]+\/(?:gallery|brewery-story)\/[a-z0-9]+\/[a-f0-9]{16}\.webp$/i.test(src)) {
    return null;
  }
  return src.replace(/\.webp$/i, "-thumb.webp");
}

/** The stored file must fit in the server action body, with room for the form fields. */
export function venuePhotoFitsRequestBody(limit: string): boolean {
  const bytes = parseByteSize(limit);
  return bytes !== null && maxVenuePhotoBytes + 1024 * 1024 <= bytes;
}

function parseByteSize(value: string): number | null {
  const match = /^(\d+(?:\.\d+)?)(b|kb|mb|gb)$/i.exec(value.trim());
  if (!match) {
    return null;
  }
  const amount = Number(match[1]);
  const unit = match[2]?.toLowerCase();
  const factor = unit === "b" ? 1 : unit === "kb" ? 1024 : unit === "mb" ? 1024 * 1024 : 1024 * 1024 * 1024;
  if (!Number.isFinite(amount)) {
    return null;
  }
  return Math.floor(amount * factor);
}

export function publicGalleryImage(photo: PublicGalleryPhoto, locale: BrandLocale): GalleryImage | null {
  if (!photo.imageSrc.startsWith("/media/") || photo.imageSrc.includes("..") || photo.imageWidth < 1 || photo.imageHeight < 1) {
    return null;
  }
  const caption = sourceText(photo.caption, locale) || sourceText(photo.title, locale);
  return {
    id: photo.id,
    kind: "image",
    src: photo.imageSrc,
    thumbSrc: venuePhotoThumbPath(photo.imageSrc) ?? undefined,
    width: photo.imageWidth,
    height: photo.imageHeight,
    caption,
  };
}

export function toEditorGalleryPhoto(row: {
  id: string;
  status: string;
  sortOrder: number;
  imageSrc: string;
  imageWidth: number;
  imageHeight: number;
  title: unknown;
  caption: unknown;
  cover: boolean;
  venueSlug: string;
}): EditorGalleryPhoto | null {
  const status = readGalleryStatus(row.status);
  if (!status || !row.imageSrc.startsWith("/") || row.imageSrc.includes("..") || row.imageWidth < 1 || row.imageHeight < 1) {
    return null;
  }
  return {
    id: row.id,
    status,
    sortOrder: row.sortOrder,
    cover: row.cover && status === "published",
    imageSrc: row.imageSrc,
    imageWidth: row.imageWidth,
    imageHeight: row.imageHeight,
    title: textFields(readLocalized(row.title)),
    caption: textFields(readLocalized(row.caption)),
  };
}

function applyText(existing: LocalizedText | null, input: GalleryTextInput, max: number): LocalizedText | null {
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

function textFields(text: LocalizedText): GalleryTextInput {
  return { ro: text.ro ?? "", en: text.en ?? "", hu: text.hu ?? "", it: text.it ?? "" };
}

function isSlug(value: string): boolean {
  return /^[a-z0-9-]+$/i.test(value);
}

function isPhotoId(value: string): boolean {
  return /^[a-z0-9]+$/i.test(value);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
