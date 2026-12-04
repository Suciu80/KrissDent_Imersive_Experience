import type { BrandLocale } from "@/configuration/brand";
import type { PresentationVideo } from "@/content/videos";
import { mergeLocalized, readLocalized } from "@/services/catalog/product-record";
import { sourceText } from "@/services/catalog/menu-text";
import type { LocalizedText } from "@/services/catalog/types";

export const videoStatuses = ["draft", "published"] as const;
export type VideoStatus = (typeof videoStatuses)[number];
export const videoSources = ["file", "youtube"] as const;
export type VideoSource = (typeof videoSources)[number];

export const maxVideoBytes = 32 * 1024 * 1024;

export type VideoTextInput = {
  ro: string;
  en: string;
  hu: string;
  it: string;
};

export type VideoWriteInput = {
  title: VideoTextInput;
  description: VideoTextInput;
};

export type StoredVideoText = {
  title: LocalizedText;
  description: LocalizedText;
  status: VideoStatus;
};

export type EditorVenueVideo = {
  id: string;
  status: VideoStatus;
  sourceKind: VideoSource;
  sortOrder: number;
  videoSrc: string;
  videoWidth: number;
  videoHeight: number;
  coverSrc: string | null;
  coverWidth: number | null;
  coverHeight: number | null;
  title: VideoTextInput;
  description: VideoTextInput;
};

export type PublicVenueVideo = {
  id: string;
  title: LocalizedText;
  description: LocalizedText;
  sourceKind: VideoSource;
  videoSrc: string;
  videoWidth: number;
  videoHeight: number;
  coverSrc: string | null;
  venueSlug: string;
};

const textLimits = { title: 200, description: 4000 } as const;

export function readVideoStatus(value: unknown): VideoStatus | null {
  return value === "draft" || value === "published" ? value : null;
}

export function readVideoSource(value: unknown): VideoSource | null {
  return value === "file" || value === "youtube" ? value : null;
}

export function isPublicVenueVideo(status: VideoStatus): boolean {
  return status === "published";
}

export function planVideoVisibility(
  status: VideoStatus,
  intent: "publish" | "hide",
): { status: VideoStatus; changed: boolean } {
  const next: VideoStatus = intent === "publish" ? "published" : "draft";
  return { status: next, changed: status !== next };
}

export function planVideoDeletion(confirm: string): { ok: true } | { ok: false; reason: "confirm" } {
  return confirm === "yes" ? { ok: true } : { ok: false, reason: "confirm" };
}

export function moveVideoOrder(ids: readonly string[], id: string, direction: "up" | "down"): string[] | null {
  const index = ids.indexOf(id);
  if (index < 0) return null;
  const target = direction === "up" ? index - 1 : index + 1;
  if (target < 0 || target >= ids.length) return null;
  const next = [...ids];
  const [item] = next.splice(index, 1);
  next.splice(target, 0, item!);
  return next;
}

export function videoControlLabels(input: { hasUnsavedSelection: boolean; hasSavedVideo: boolean }): {
  primary: "Adaugă videoclip" | "Schimbă videoclipul";
  delete: "Șterge videoclipul" | null;
} {
  if (!input.hasUnsavedSelection && !input.hasSavedVideo) {
    return { primary: "Adaugă videoclip", delete: null };
  }
  return {
    primary: input.hasSavedVideo ? "Schimbă videoclipul" : "Adaugă videoclip",
    delete: "Șterge videoclipul",
  };
}

export function videoDeleteTarget(input: { hasUnsavedSelection: boolean; hasSavedVideo: boolean }): "selection" | "saved" | "none" {
  if (input.hasUnsavedSelection) return "selection";
  if (input.hasSavedVideo) return "saved";
  return "none";
}

export function planVideoText(
  existing: StoredVideoText | null,
  input: VideoWriteInput,
): { ok: true; text: StoredVideoText } | { ok: false; reason: "length" } {
  const title = applyText(existing?.title ?? null, input.title, textLimits.title);
  const description = applyText(existing?.description ?? null, input.description, textLimits.description);
  if (!title || !description) return { ok: false, reason: "length" };
  return { ok: true, text: { title, description, status: existing?.status ?? "draft" } };
}

export function readYoutubeId(value: string): string | null {
  const trimmed = value.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) return trimmed;
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  if (url.username || url.password || (url.protocol !== "https:" && url.protocol !== "http:")) return null;
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  if (host === "youtu.be") {
    const id = url.pathname.split("/").filter(Boolean)[0] ?? "";
    return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  }
  if (host !== "youtube.com" && host !== "m.youtube.com" && host !== "music.youtube.com") return null;
  const parts = url.pathname.split("/").filter(Boolean);
  if (parts[0] === "watch") {
    const id = url.searchParams.get("v") ?? "";
    return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  }
  if ((parts[0] === "embed" || parts[0] === "shorts") && parts[1] && /^[A-Za-z0-9_-]{11}$/.test(parts[1])) {
    return parts[1];
  }
  return null;
}

export function youtubeEmbedUrl(id: string): string | null {
  if (!/^[A-Za-z0-9_-]{11}$/.test(id)) return null;
  return `https://www.youtube-nocookie.com/embed/${id}`;
}

export function validateMp4(bytes: Uint8Array): boolean {
  const window = bytes.subarray(0, Math.min(bytes.length, 64));
  for (let index = 4; index + 4 <= window.length; index += 1) {
    if (window[index] === 0x66 && window[index + 1] === 0x74 && window[index + 2] === 0x79 && window[index + 3] === 0x70) {
      return true;
    }
  }
  return false;
}

export function readMp4Frame(bytes: Uint8Array): { width: number; height: number } | null {
  for (let index = 0; index + 90 < bytes.length; index += 1) {
    if (bytes[index] !== 0x74 || bytes[index + 1] !== 0x6b || bytes[index + 2] !== 0x68 || bytes[index + 3] !== 0x64) {
      continue;
    }
    const version = bytes[index + 4];
    const base = version === 1 ? index + 4 + 88 : index + 4 + 76;
    if (base + 8 > bytes.length) continue;
    const width = (bytes[base]! << 8) | bytes[base + 1]!;
    const height = (bytes[base + 4]! << 8) | bytes[base + 5]!;
    if (width > 0 && height > 0 && width < 10000 && height < 10000) {
      return { width, height };
    }
  }
  return null;
}

export function videoSelectionError(file: { size: number; type: string }): string | null {
  const type = file.type.trim().toLowerCase();
  if (type && type !== "video/mp4") return "Încarcă un fișier MP4 de cel mult 32 MB.";
  if (file.size <= 0 || file.size > maxVideoBytes) {
    return file.size > maxVideoBytes ? "Videoclipul depășește 32 MB." : "Încarcă un fișier MP4 de cel mult 32 MB.";
  }
  return null;
}

export function videoFilePath(venueSlug: string, videoId: string, fileId: string): string | null {
  if (!isSlug(venueSlug) || !isVideoId(videoId) || !/^[a-f0-9]{16}$/i.test(fileId)) return null;
  return `/media/${venueSlug}/videos/${videoId}/${fileId}.mp4`;
}

export function isVenueVideoPath(src: string, venueSlug: string, videoId: string): boolean {
  if (!isSlug(venueSlug) || !isVideoId(videoId)) return false;
  const pattern = new RegExp(`^/media/${escapeRegExp(venueSlug)}/videos/${escapeRegExp(videoId)}/[a-f0-9]{16}\\.mp4$`, "i");
  return pattern.test(src);
}

export function videoCoverPath(venueSlug: string, videoId: string, fileId: string): string | null {
  if (!isSlug(venueSlug) || !isVideoId(videoId) || !/^[a-f0-9]{16}$/i.test(fileId)) return null;
  return `/media/${venueSlug}/videos/${videoId}/cover-${fileId}.webp`;
}

export function isVenueCoverPath(src: string, venueSlug: string, videoId: string): boolean {
  if (!isSlug(venueSlug) || !isVideoId(videoId)) return false;
  const pattern = new RegExp(
    `^/media/${escapeRegExp(venueSlug)}/videos/${escapeRegExp(videoId)}/cover-[a-f0-9]{16}\\.webp$`,
    "i",
  );
  return pattern.test(src);
}

export function videoMediaLocation(
  src: string,
  venueSlug: string,
  videoId: string,
): { directory: string[]; filename: string } | null {
  if (!isVenueVideoPath(src, venueSlug, videoId) && !isVenueCoverPath(src, venueSlug, videoId)) return null;
  return { directory: ["media", venueSlug, "videos", videoId], filename: src.slice(src.lastIndexOf("/") + 1) };
}

export function publicVenueVideo(video: PublicVenueVideo, locale: BrandLocale): PresentationVideo | null {
  const caption = sourceText(video.description, locale) || sourceText(video.title, locale);
  const poster = video.coverSrc && isVenueCoverPath(video.coverSrc, video.venueSlug, video.id) ? video.coverSrc : null;
  if (video.videoWidth < 1 || video.videoHeight < 1) return null;
  if (video.sourceKind === "youtube") {
    if (!youtubeEmbedUrl(video.videoSrc)) return null;
    return {
      id: video.id,
      kind: "video",
      source: "youtube",
      src: video.videoSrc,
      width: video.videoWidth,
      height: video.videoHeight,
      poster,
      caption,
    };
  }
  if (!isVenueVideoPath(video.videoSrc, video.venueSlug, video.id)) return null;
  return {
    id: video.id,
    kind: "video",
    source: "file",
    src: video.videoSrc,
    width: video.videoWidth,
    height: video.videoHeight,
    poster,
    caption,
  };
}

export function toEditorVenueVideo(row: {
  id: string;
  status: string;
  sourceKind: string;
  sortOrder: number;
  videoSrc: string;
  videoWidth: number;
  videoHeight: number;
  coverSrc: string | null;
  coverWidth: number | null;
  coverHeight: number | null;
  title: unknown;
  description: unknown;
  venueSlug: string;
}): EditorVenueVideo | null {
  const status = readVideoStatus(row.status);
  const sourceKind = readVideoSource(row.sourceKind);
  if (!status || !sourceKind || row.videoWidth < 1 || row.videoHeight < 1) return null;
  if (sourceKind === "file" && !isVenueVideoPath(row.videoSrc, row.venueSlug, row.id)) return null;
  if (sourceKind === "youtube" && !youtubeEmbedUrl(row.videoSrc)) return null;
  const cover =
    row.coverSrc && isVenueCoverPath(row.coverSrc, row.venueSlug, row.id) && row.coverWidth && row.coverHeight
      ? { src: row.coverSrc, width: row.coverWidth, height: row.coverHeight }
      : { src: null, width: null, height: null };
  return {
    id: row.id,
    status,
    sourceKind,
    sortOrder: row.sortOrder,
    videoSrc: row.videoSrc,
    videoWidth: row.videoWidth,
    videoHeight: row.videoHeight,
    coverSrc: cover.src,
    coverWidth: cover.width,
    coverHeight: cover.height,
    title: textFields(readLocalized(row.title)),
    description: textFields(readLocalized(row.description)),
  };
}

function applyText(existing: LocalizedText | null, input: VideoTextInput, max: number): LocalizedText | null {
  const current = existing ?? readLocalized(null);
  for (const value of [input.ro, input.en, input.hu, input.it]) {
    if (value.trim().length > max) return null;
  }
  const romanian = input.ro.trim();
  return mergeLocalized(current, {
    ...(romanian ? { original: romanian, ro: romanian } : {}),
    en: input.en,
    hu: input.hu,
    it: input.it,
  });
}

function textFields(text: LocalizedText): VideoTextInput {
  return { ro: text.ro ?? "", en: text.en ?? "", hu: text.hu ?? "", it: text.it ?? "" };
}

function isSlug(value: string): boolean {
  return /^[a-z0-9-]+$/i.test(value);
}

function isVideoId(value: string): boolean {
  return /^[a-z0-9]+$/i.test(value);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
