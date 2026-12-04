"use client";

import Image from "next/image";
import { useState } from "react";
import { useClinic } from "@/components/krissdent/clinic-frame";
import { PhotoLightbox, type LightboxPhoto } from "@/components/krissdent/photo-lightbox";
import { treatmentEmbedUrl, type TreatmentVisual } from "@/services/clinic-visuals/clinic-visuals";

export function TreatmentMediaBlock({ visual, title }: { visual: TreatmentVisual; title: string }) {
  const { copy } = useClinic();
  const [playing, setPlaying] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const embed = treatmentEmbedUrl(visual.videoKind, visual.videoSrc);
  const poster = visual.posterSrc ?? visual.photos[0]?.src ?? null;
  const hasVideo = Boolean(visual.videoSrc);
  const photos: LightboxPhoto[] = visual.photos.map((photo, index) => ({
    src: photo.src,
    alt: `${title} — ${index + 1}`,
  }));
  const hasPhotos = photos.length > 0;

  if (!hasVideo && !hasPhotos && !poster) return null;

  return (
    <div className="mt-6 grid gap-5">
      {hasVideo || poster ? (
        <div className="kd-card overflow-hidden">
          {playing && embed ? (
            <iframe
              src={`${embed}?autoplay=1&rel=0`}
              title={title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="aspect-video w-full bg-black"
            />
          ) : playing && visual.videoKind === "file" && visual.videoSrc ? (
            <video controls autoPlay playsInline poster={poster ?? undefined} src={visual.videoSrc} className="aspect-video w-full bg-black object-cover" />
          ) : (
            <div className="relative aspect-video bg-surface">
              {poster ? (
                <Image src={poster} alt="" fill className="object-cover" sizes="(min-width: 1024px) 60vw, 100vw" />
              ) : null}
              {hasVideo ? (
                visual.videoKind === "reels" && visual.videoSrc ? (
                  <a
                    href={visual.videoSrc}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="absolute inset-0 flex items-center justify-center bg-[#0F2A2A]/28"
                  >
                    <span className="inline-flex min-h-14 items-center gap-3 rounded-full bg-white/95 px-6 text-sm font-semibold text-foreground shadow-lg">
                      <PlayGlyph />
                      {copy.media.openExternal}
                    </span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => setPlaying(true)}
                    className="absolute inset-0 flex items-center justify-center bg-[#0F2A2A]/28"
                    aria-label={copy.media.play}
                  >
                    <span className="inline-flex min-h-14 min-w-14 items-center justify-center gap-3 rounded-full bg-white/95 px-6 text-sm font-semibold text-foreground shadow-lg">
                      <PlayGlyph />
                      {copy.media.play}
                    </span>
                  </button>
                )
              ) : hasPhotos ? (
                <button
                  type="button"
                  onClick={() => setLightboxIndex(0)}
                  className="absolute inset-0 flex items-center justify-center bg-[#0F2A2A]/18"
                  aria-label={copy.media.openPhoto}
                >
                  <span className="inline-flex size-12 items-center justify-center rounded-full border border-white/70 bg-white/95 text-teal shadow-lg">
                    <PlayGlyph />
                  </span>
                </button>
              ) : null}
            </div>
          )}
        </div>
      ) : null}

      {hasPhotos ? (
        <div>
          <p className="text-xs font-semibold tracking-[0.16em] text-amber uppercase">{copy.media.gallery}</p>
          <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {photos.map((photo, index) => (
              <li key={photo.src}>
                <button
                  type="button"
                  className="kd-card relative aspect-[4/3] w-full overflow-hidden"
                  onClick={() => setLightboxIndex(index)}
                  aria-label={copy.media.openPhoto}
                >
                  <Image src={photo.src} alt={photo.alt || ""} fill className="object-cover" sizes="(min-width: 640px) 30vw, 45vw" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <PhotoLightbox
        photos={photos}
        index={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onIndexChange={setLightboxIndex}
        closeLabel={copy.media.closeLightbox}
        prevLabel={copy.media.prevPhoto}
        nextLabel={copy.media.nextPhoto}
      />
    </div>
  );
}

function PlayGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="size-6 text-teal" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="11" fill="currentColor" opacity="0.12" />
      <path d="M10 8.5v7l6-3.5-6-3.5Z" fill="currentColor" />
    </svg>
  );
}
