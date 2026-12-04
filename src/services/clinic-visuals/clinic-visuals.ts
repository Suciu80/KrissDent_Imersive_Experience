import { guides, services } from "@/content/krissdent-clinic";

export const treatmentVideoKinds = ["youtube", "vimeo", "reels", "file"] as const;
export type TreatmentVideoKind = (typeof treatmentVideoKinds)[number];

export type TreatmentPhoto = {
  src: string;
  width: number;
  height: number;
};

export type TreatmentVisual = {
  posterSrc: string | null;
  posterWidth: number | null;
  posterHeight: number | null;
  videoKind: TreatmentVideoKind | null;
  videoSrc: string | null;
  photos: TreatmentPhoto[];
};

export type ClinicAppearance = {
  heroImageSrc: string;
  heroImageWidth: number;
  heroImageHeight: number;
  /** Homepage statement card + /tratamente menu cover. */
  menuCover: TreatmentVisual;
  /** Visuals for the 8 clinic specialties (services). */
  specialties: Record<string, TreatmentVisual>;
  /** Visuals for “Vizita fără durere” procedure guides. */
  treatments: Record<string, TreatmentVisual>;
};

export const DEFAULT_HERO_SRC = "/images/cabinet.webp";

/** Public patient-education YouTube IDs (working embeds for demo Play). */
const guideVideos: Record<string, string> = {
  implant: "3hEHxrEJMhs",
  whitening: "IE1P9O3myWw",
  scaling: "RS1OjwhAMRM",
  ortho: "ZdoBlIBq0-4",
};

const specialtyVideos: Record<string, string> = {
  implant: "3hEHxrEJMhs",
  surgery: "3hEHxrEJMhs",
  endo: "RS1OjwhAMRM",
  ortho: "ZdoBlIBq0-4",
  prosthetics: "IE1P9O3myWw",
  perio: "RS1OjwhAMRM",
  prophylaxis: "RS1OjwhAMRM",
  aesthetics: "IE1P9O3myWw",
};

const specialtyImageMap: Record<string, { main: string; alt: string; w: number; h: number; w2: number; h2: number }> = {
  implant: { main: "implant", alt: "implant-2", w: 1600, h: 1200, w2: 1600, h2: 1069 },
  surgery: { main: "implant-2", alt: "implant", w: 1600, h: 1069, w2: 1600, h2: 1200 },
  endo: { main: "scaling", alt: "scaling-2", w: 1600, h: 1067, w2: 1600, h2: 1600 },
  ortho: { main: "ortho", alt: "ortho-2", w: 1600, h: 1067, w2: 1600, h2: 1200 },
  prosthetics: { main: "whitening-2", alt: "whitening", w: 1600, h: 1200, w2: 1600, h2: 1067 },
  perio: { main: "scaling-2", alt: "scaling", w: 1600, h: 1600, w2: 1600, h2: 1067 },
  prophylaxis: { main: "scaling", alt: "whitening", w: 1600, h: 1067, w2: 1600, h2: 1067 },
  aesthetics: { main: "whitening", alt: "whitening-2", w: 1600, h: 1067, w2: 1600, h2: 1200 },
};

const guideDefaults: Record<string, { w: number; h: number; w2: number; h2: number }> = {
  implant: { w: 1600, h: 1200, w2: 1600, h2: 1069 },
  whitening: { w: 1600, h: 1067, w2: 1600, h2: 1200 },
  scaling: { w: 1600, h: 1067, w2: 1600, h2: 1600 },
  ortho: { w: 1600, h: 1067, w2: 1600, h2: 1200 },
};

function visualFromFiles(
  id: string,
  main: string,
  alt: string,
  size: { w: number; h: number; w2: number; h2: number },
  videoId: string | null,
): TreatmentVisual {
  return {
    posterSrc: `/images/treatments/${main}.jpg`,
    posterWidth: size.w,
    posterHeight: size.h,
    videoKind: videoId ? "youtube" : null,
    videoSrc: videoId,
    photos: [
      { src: `/images/treatments/${main}.jpg`, width: size.w, height: size.h },
      { src: `/images/treatments/${alt}.jpg`, width: size.w2, height: size.h2 },
    ],
  };
}

const defaultGuideVisual = (id: string): TreatmentVisual => {
  const size = guideDefaults[id] ?? { w: 1600, h: 1200, w2: 1600, h2: 1200 };
  return visualFromFiles(id, id, `${id}-2`, size, guideVideos[id] ?? null);
};

const defaultSpecialtyVisual = (id: string): TreatmentVisual => {
  const map = specialtyImageMap[id] ?? {
    main: "implant",
    alt: "implant-2",
    w: 1600,
    h: 1200,
    w2: 1600,
    h2: 1069,
  };
  return visualFromFiles(id, map.main, map.alt, map, specialtyVideos[id] ?? null);
};

const defaultMenuCover = (): TreatmentVisual =>
  visualFromFiles(
    "menu",
    "implant",
    "whitening",
    { w: 1600, h: 1200, w2: 1600, h2: 1067 },
    "3hEHxrEJMhs",
  );

export function defaultClinicAppearance(): ClinicAppearance {
  const treatments: Record<string, TreatmentVisual> = {};
  for (const guide of guides) {
    treatments[guide.id] = defaultGuideVisual(guide.id);
  }
  const specialties: Record<string, TreatmentVisual> = {};
  for (const service of services) {
    specialties[service.id] = defaultSpecialtyVisual(service.id);
  }
  return {
    heroImageSrc: DEFAULT_HERO_SRC,
    heroImageWidth: 928,
    heroImageHeight: 1152,
    menuCover: defaultMenuCover(),
    specialties,
    treatments,
  };
}

export function mergeClinicAppearance(stored: Partial<ClinicAppearance> | null | undefined): ClinicAppearance {
  const base = defaultClinicAppearance();
  if (!stored || typeof stored !== "object") return base;

  const treatments = { ...base.treatments };
  if (stored.treatments && typeof stored.treatments === "object") {
    for (const guide of guides) {
      const row = stored.treatments[guide.id];
      if (!row || typeof row !== "object") continue;
      treatments[guide.id] = normalizeTreatmentVisual(row, base.treatments[guide.id]!);
    }
  }

  const specialties = { ...base.specialties };
  if (stored.specialties && typeof stored.specialties === "object") {
    for (const service of services) {
      const row = stored.specialties[service.id];
      if (!row || typeof row !== "object") continue;
      specialties[service.id] = normalizeTreatmentVisual(row, base.specialties[service.id]!);
    }
  }

  return {
    heroImageSrc: cleanSrc(stored.heroImageSrc) ?? base.heroImageSrc,
    heroImageWidth: positiveInt(stored.heroImageWidth) ?? base.heroImageWidth,
    heroImageHeight: positiveInt(stored.heroImageHeight) ?? base.heroImageHeight,
    menuCover: stored.menuCover && typeof stored.menuCover === "object"
      ? normalizeTreatmentVisual(stored.menuCover, base.menuCover)
      : base.menuCover,
    specialties,
    treatments,
  };
}

export function normalizeTreatmentVisual(row: Partial<TreatmentVisual>, fallback: TreatmentVisual): TreatmentVisual {
  const photos = Array.isArray(row.photos)
    ? row.photos
        .map((photo) => {
          if (!photo || typeof photo !== "object") return null;
          const src = cleanSrc(photo.src);
          const width = positiveInt(photo.width);
          const height = positiveInt(photo.height);
          if (!src || !width || !height) return null;
          return { src, width, height };
        })
        .filter((photo): photo is TreatmentPhoto => photo !== null)
    : fallback.photos;

  return {
    posterSrc: cleanSrc(row.posterSrc) ?? fallback.posterSrc,
    posterWidth: positiveInt(row.posterWidth) ?? fallback.posterWidth,
    posterHeight: positiveInt(row.posterHeight) ?? fallback.posterHeight,
    videoKind: readVideoKind(row.videoKind) ?? (row.videoSrc ? inferVideoKind(String(row.videoSrc)) : null),
    videoSrc: typeof row.videoSrc === "string" && row.videoSrc.trim() ? row.videoSrc.trim() : null,
    photos: photos.length > 0 ? photos : fallback.photos,
  };
}

export function treatmentHasMedia(visual: TreatmentVisual | undefined): boolean {
  if (!visual) return false;
  return Boolean(visual.videoSrc) || visual.photos.length > 0 || Boolean(visual.posterSrc);
}

export type VisualCatalog = "treatments" | "specialties" | "menuCover";

export function readVisualCatalog(value: unknown): VisualCatalog | null {
  return value === "treatments" || value === "specialties" || value === "menuCover" ? value : null;
}

export function readVideoKind(value: unknown): TreatmentVideoKind | null {
  return value === "youtube" || value === "vimeo" || value === "reels" || value === "file" ? value : null;
}

export function inferVideoKind(raw: string): TreatmentVideoKind | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/media/") && trimmed.toLowerCase().endsWith(".mp4")) return "file";
  if (readYoutubeId(trimmed)) return "youtube";
  if (readVimeoId(trimmed)) return "vimeo";
  if (isReelsUrl(trimmed)) return "reels";
  return null;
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
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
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

export function readVimeoId(value: string): string | null {
  const trimmed = value.trim();
  if (/^\d{6,12}$/.test(trimmed)) return trimmed;
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  if (host !== "vimeo.com" && host !== "player.vimeo.com") return null;
  const parts = url.pathname.split("/").filter(Boolean);
  if (host === "player.vimeo.com" && parts[0] === "video" && parts[1] && /^\d{6,12}$/.test(parts[1])) {
    return parts[1];
  }
  const id = parts.find((part) => /^\d{6,12}$/.test(part));
  return id ?? null;
}

export function isReelsUrl(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return false;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return false;
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  if (host === "instagram.com" || host === "www.instagram.com") {
    return url.pathname.includes("/reel/") || url.pathname.includes("/reels/");
  }
  if (host === "facebook.com" || host === "fb.watch" || host === "www.facebook.com") {
    return url.pathname.includes("/reel") || url.pathname.includes("/reels/") || host === "fb.watch";
  }
  return false;
}

export function treatmentEmbedUrl(kind: TreatmentVideoKind | null, src: string | null): string | null {
  if (!kind || !src) return null;
  if (kind === "youtube") {
    const id = readYoutubeId(src);
    return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
  }
  if (kind === "vimeo") {
    const id = readVimeoId(src);
    return id ? `https://player.vimeo.com/video/${id}` : null;
  }
  return null;
}

export function isManagedClinicMediaPath(src: string, venueSlug: string): boolean {
  if (!/^[a-z0-9-]+$/i.test(venueSlug)) return false;
  const pattern = new RegExp(`^/media/${escapeRegExp(venueSlug)}/clinic-visuals/[a-z0-9._-]+\\.(webp|mp4)$`, "i");
  return pattern.test(src);
}

export function clinicVisualMediaPath(venueSlug: string, fileName: string): string | null {
  if (!/^[a-z0-9-]+$/i.test(venueSlug)) return null;
  if (!/^[a-z0-9._-]+\.(webp|mp4)$/i.test(fileName)) return null;
  return `/media/${venueSlug}/clinic-visuals/${fileName}`;
}

function cleanSrc(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed.startsWith("/")) return null;
  if (trimmed.includes("..") || trimmed.includes("\\")) return null;
  return trimmed;
}

function positiveInt(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : null;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
