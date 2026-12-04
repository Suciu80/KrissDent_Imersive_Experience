"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

export type LightboxPhoto = {
  src: string;
  alt?: string;
};

type PhotoLightboxProps = {
  photos: readonly LightboxPhoto[];
  index: number | null;
  onClose: () => void;
  onIndexChange: (index: number) => void;
  closeLabel: string;
  prevLabel: string;
  nextLabel: string;
};

/** Fullscreen gallery viewer: Escape / backdrop / × close, arrows + swipe navigation. */
export function PhotoLightbox({
  photos,
  index,
  onClose,
  onIndexChange,
  closeLabel,
  prevLabel,
  nextLabel,
}: PhotoLightboxProps) {
  const titleId = useId();
  const touchStartX = useRef<number | null>(null);
  const open = index !== null && photos.length > 0;
  const current = open ? photos[index]! : null;

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        step(-1);
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        step(1);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- step uses latest index via closure refresh each open
  }, [open, index, photos.length]);

  function step(delta: number) {
    if (index === null || photos.length === 0) return;
    const next = (index + delta + photos.length) % photos.length;
    onIndexChange(next);
  }

  if (!open || !current) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/95 p-3 sm:p-6"
      onClick={onClose}
      onTouchStart={(event) => {
        touchStartX.current = event.changedTouches[0]?.clientX ?? null;
      }}
      onTouchEnd={(event) => {
        const start = touchStartX.current;
        const end = event.changedTouches[0]?.clientX;
        touchStartX.current = null;
        if (start == null || end == null) return;
        const delta = end - start;
        if (Math.abs(delta) < 48) return;
        step(delta > 0 ? -1 : 1);
      }}
    >
      <p id={titleId} className="sr-only">
        {current.alt || "Galerie foto"}
      </p>

      <button
        type="button"
        aria-label={closeLabel}
        className="absolute top-3 right-3 z-10 inline-flex size-11 items-center justify-center rounded-full bg-black/55 text-2xl leading-none text-white hover:bg-black/75"
        onClick={(event) => {
          event.stopPropagation();
          onClose();
        }}
      >
        ×
      </button>

      {photos.length > 1 ? (
        <>
          <button
            type="button"
            aria-label={prevLabel}
            className="absolute top-1/2 left-2 z-10 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-md bg-black/50 text-2xl text-white hover:bg-black/70 sm:left-4"
            onClick={(event) => {
              event.stopPropagation();
              step(-1);
            }}
          >
            ‹
          </button>
          <button
            type="button"
            aria-label={nextLabel}
            className="absolute top-1/2 right-2 z-10 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-md bg-black/50 text-2xl text-white hover:bg-black/70 sm:right-4"
            onClick={(event) => {
              event.stopPropagation();
              step(1);
            }}
          >
            ›
          </button>
        </>
      ) : null}

      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={current.src}
        alt={current.alt || ""}
        className="max-h-[min(92vh,920px)] max-w-full object-contain select-none"
        draggable={false}
        onClick={(event) => event.stopPropagation()}
      />
    </div>
  );
}

export function usePhotoLightbox(photos: readonly LightboxPhoto[]) {
  const [index, setIndex] = useState<number | null>(null);
  return {
    index,
    openAt: (next: number) => setIndex(next),
    close: () => setIndex(null),
    setIndex,
    photos,
  };
}

export function LightboxTrigger({
  children,
  className,
  onOpen,
  label,
}: {
  children: ReactNode;
  className?: string;
  onOpen: () => void;
  label: string;
}) {
  return (
    <button type="button" className={className} onClick={onOpen} aria-label={label}>
      {children}
    </button>
  );
}
