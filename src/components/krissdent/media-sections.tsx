"use client";

import Image from "next/image";
import { useClinic } from "@/components/krissdent/clinic-frame";
import { Section, SectionHeading, WhatsAppButton } from "@/components/krissdent/sections";
import type { PublicEventView } from "@/services/events/event-record";
import type { PublicGalleryPhoto } from "@/services/gallery/gallery-record";
import type { LocalizedText } from "@/services/catalog/types";

function pick(text: LocalizedText, locale: "ro" | "en"): string {
  return (text[locale] ?? text.ro ?? text.original ?? "").trim();
}

export function PromotionsPage({ events }: { events: readonly PublicEventView[] }) {
  const { copy, locale } = useClinic();
  return (
    <Section>
      <SectionHeading as="h1" title={copy.promo.title} text={copy.promo.intro} />
      {events.length === 0 ? (
        <div className="mt-8 grid max-w-xl gap-4">
          <p className="text-base leading-7 text-muted">{copy.promo.empty}</p>
          <WhatsAppButton className="w-fit" />
        </div>
      ) : (
        <ul className="mt-8 grid gap-6 md:grid-cols-2">
          {events.map((event) => {
            const title = pick(event.title, locale);
            const description = pick(event.description, locale);
            const place = pick(event.location, locale);
            return (
              <li key={event.id} className="kd-card overflow-hidden">
                {event.coverSrc && event.coverWidth && event.coverHeight ? (
                  <Image
                    src={event.coverSrc}
                    width={event.coverWidth}
                    height={event.coverHeight}
                    alt={pick(event.coverAlt, locale) || title}
                    sizes="(min-width: 768px) 50vw, 100vw"
                    className="h-auto w-full object-cover"
                  />
                ) : null}
                <div className="p-6">
                  <h2 className="font-display text-2xl font-semibold text-foreground">{title}</h2>
                  <p className="mt-2 text-sm text-teal">
                    {copy.promo.when}: {event.eventDate}
                    {event.eventTime ? ` · ${event.eventTime}` : ""}
                    {place ? ` · ${copy.promo.where}: ${place}` : ""}
                  </p>
                  {description ? <p className="mt-3 whitespace-pre-line text-sm leading-6 text-muted">{description}</p> : null}
                  {event.bookingUrl ? (
                    <a
                      href={event.bookingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-4 inline-flex min-h-11 items-center rounded-full border border-teal px-5 text-sm font-semibold text-teal hover:bg-surface"
                    >
                      {copy.promo.book}
                    </a>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Section>
  );
}

export function GalleryBlock({ photos }: { photos: readonly PublicGalleryPhoto[] }) {
  const { copy, locale } = useClinic();
  if (photos.length === 0) return null;
  return (
    <Section tinted>
      <SectionHeading title={copy.gallery.title} text={copy.gallery.text} />
      <ul className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-3">
        {photos.map((photo) => {
          const caption = pick(photo.caption, locale);
          const title = pick(photo.title, locale);
          return (
            <li key={photo.id} className="kd-card overflow-hidden">
              <Image
                src={photo.imageSrc}
                width={photo.imageWidth}
                height={photo.imageHeight}
                alt={title || caption || copy.gallery.title}
                sizes="(min-width: 768px) 33vw, 50vw"
                className="h-auto w-full object-cover"
              />
              {caption ? <p className="px-3 py-2 text-xs leading-5 text-muted">{caption}</p> : null}
            </li>
          );
        })}
      </ul>
    </Section>
  );
}
