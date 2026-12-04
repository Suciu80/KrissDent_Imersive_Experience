"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { useClinic } from "@/components/krissdent/clinic-frame";
import { GoldenToothIcon } from "@/components/krissdent/golden-tooth-icon";
import { PhotoLightbox } from "@/components/krissdent/photo-lightbox";
import { Reveal } from "@/components/krissdent/reveal";
import { TreatmentMediaBlock } from "@/components/krissdent/treatment-media";
import { clinic, doctors, guides, services } from "@/content/krissdent-clinic";
import type { ClinicAppearance } from "@/services/clinic-visuals/clinic-visuals";
import { DEFAULT_HERO_SRC, treatmentHasMedia } from "@/services/clinic-visuals/clinic-visuals";
import { youtubeEmbedUrl, type PublicVenueVideo } from "@/services/videos/video-record";

export function SectionHeading({ title, text, as: Tag = "h2" }: { title: string; text?: string; as?: "h1" | "h2" }) {
  return (
    <header className="max-w-2xl">
      <div className="kd-gold-rule" aria-hidden="true" />
      <Tag className="mt-4 font-display text-4xl leading-tight font-semibold text-foreground sm:text-5xl">{title}</Tag>
      {text ? <p className="mt-3 text-base leading-7 text-muted">{text}</p> : null}
    </header>
  );
}

export function Section({ children, tinted = false }: { children: ReactNode; tinted?: boolean }) {
  return (
    <section className={tinted ? "bg-surface" : undefined}>
      <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-8 sm:py-16">{children}</div>
    </section>
  );
}

export function WhatsAppButton({ className = "" }: { className?: string }) {
  const { copy, contact } = useClinic();
  return (
    <a
      href={contact.whatsappHref}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex min-h-12 items-center justify-center rounded-full bg-teal px-6 text-sm font-semibold text-white shadow-sm hover:bg-brand-deep ${className}`}
    >
      {copy.contact.whatsapp}
    </a>
  );
}

export function Hero({ appearance }: { appearance: ClinicAppearance }) {
  const { copy, href } = useClinic();
  const [teamOpen, setTeamOpen] = useState(false);
  const heroSrc = appearance.heroImageSrc.startsWith("/media/") ? appearance.heroImageSrc : DEFAULT_HERO_SRC;
  const teamPhotos = [{ src: "/images/team/krissdent-team.jpeg", alt: copy.team.photoAlt }];

  return (
    <section className="relative isolate overflow-hidden bg-[#FAF8F5]">
      <div className="kd-hero-cabinet pointer-events-none absolute inset-x-0 top-0 -z-10 h-[min(72vh,40rem)] sm:h-[min(78vh,46rem)]">
        <Image
          src={heroSrc}
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover object-[center_28%]"
        />
        <div className="absolute inset-0 bg-[#FAF8F5]/28" aria-hidden="true" />
        <div className="kd-hero-cabinet-fade absolute inset-x-0 bottom-0 h-2/5" aria-hidden="true" />
        <span className="sr-only">{copy.hero.backgroundAlt}</span>
      </div>

      <div className="relative mx-auto w-full max-w-6xl px-4 pt-10 pb-12 sm:px-8 sm:pt-14 sm:pb-16">
        <div className="kd-hero-copy">
          <p className="kd-hero-copy-text text-xs font-semibold tracking-[0.2em] text-amber uppercase">{copy.hero.eyebrow}</p>
          <h1 className="kd-hero-copy-text mt-4 max-w-3xl font-display text-5xl leading-[1.05] font-semibold text-foreground sm:text-6xl">
            {copy.hero.title}
          </h1>
          <p className="kd-hero-copy-text mt-5 max-w-xl text-lg leading-8 text-foreground">{copy.hero.subtitle}</p>
        </div>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <Link href={href("/gura-zanei-maseluta")} className="kd-fairy-cta group w-full sm:w-auto">
            <span className="kd-fairy-cta-shine" aria-hidden="true" />
            <GoldenToothIcon className="size-7 shrink-0" />
            <span>{copy.hero.play}</span>
          </Link>
          <WhatsAppButton className="w-full sm:w-auto" />
        </div>

        <Reveal className="mt-8 max-w-xl" delayMs={120}>
          <figure className="kd-card overflow-hidden border border-[#E8E0D4] p-1.5 shadow-[0_18px_40px_-24px_rgba(13,148,136,0.45)]">
            <button
              type="button"
              className="relative block w-full overflow-hidden rounded-[1rem]"
              onClick={() => setTeamOpen(true)}
              aria-label={copy.media.openPhoto}
            >
              <Image
                src="/images/team/krissdent-team.jpeg"
                width={1230}
                height={1278}
                alt={copy.team.photoAlt}
                priority
                sizes="(min-width: 640px) 36rem, 92vw"
                className="h-auto w-full object-cover"
              />
            </button>
            <figcaption className="px-3 py-2.5 text-center text-sm text-muted">{copy.team.photoCaption}</figcaption>
          </figure>
        </Reveal>
      </div>

      <PhotoLightbox
        photos={teamPhotos}
        index={teamOpen ? 0 : null}
        onClose={() => setTeamOpen(false)}
        onIndexChange={() => setTeamOpen(true)}
        closeLabel={copy.media.closeLightbox}
        prevLabel={copy.media.prevPhoto}
        nextLabel={copy.media.nextPhoto}
      />
    </section>
  );
}

export function GameTeaser() {
  const { copy, href } = useClinic();
  return (
    <Section tinted>
      <div className="grid items-center gap-8 md:grid-cols-[minmax(0,1fr)_auto]">
        <SectionHeading title={copy.sections.gameTitle} text={copy.sections.gameText} />
        <Link href={href("/gura-zanei-maseluta")} className="kd-fairy-cta group">
          <span className="kd-fairy-cta-shine" aria-hidden="true" />
          <GoldenToothIcon className="size-7 shrink-0" />
          <span>{copy.hero.play}</span>
        </Link>
      </div>
    </Section>
  );
}

export function ServicesMenuCard({ appearance }: { appearance: ClinicAppearance }) {
  const { copy, href } = useClinic();
  const visual = appearance.menuCover;
  const thumb = visual.posterSrc ?? visual.photos[0]?.src ?? "/images/treatments/implant.jpg";
  const showBadge = treatmentHasMedia(visual);

  return (
    <Section>
      <SectionHeading title={copy.sections.servicesTitle} text={copy.sections.servicesText} />
      <Reveal className="mt-8" delayMs={80}>
        <Link
          href={href("/tratamente")}
          className="kd-card kd-treatment-card group grid overflow-hidden hover:border-teal md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]"
        >
          <div className="relative aspect-[16/10] overflow-hidden bg-surface md:aspect-auto md:min-h-[18rem]">
            <Image
              src={thumb}
              alt=""
              fill
              className="object-cover transition-transform duration-500 group-hover:scale-[1.04] group-active:scale-[1.03]"
              sizes="(min-width: 768px) 55vw, 92vw"
            />
            <span
              className="absolute inset-0 flex items-center justify-center bg-[#0F2A2A]/18 transition-opacity duration-500 group-hover:bg-[#0F2A2A]/28"
              aria-hidden="true"
            >
              <span className="inline-flex size-14 items-center justify-center rounded-full border border-white/70 bg-white/95 text-teal shadow-lg">
                <svg viewBox="0 0 24 24" className="size-6 translate-x-px" focusable="false">
                  <path d="M10 8.5v7l6-3.5-6-3.5Z" fill="currentColor" />
                </svg>
              </span>
            </span>
            {showBadge ? (
              <span className="absolute top-3 left-3 rounded-full border border-[#C9A24D]/70 bg-white/95 px-2.5 py-1 text-[0.65rem] font-semibold tracking-[0.12em] text-amber uppercase">
                {copy.sections.servicesMenuBadge}
              </span>
            ) : null}
          </div>
          <span className="flex flex-col justify-center p-6 sm:p-8">
            <span className="font-display text-3xl leading-tight font-semibold text-foreground sm:text-4xl">
              {copy.sections.servicesCardTitle}
            </span>
            <span className="mt-3 text-base leading-7 text-muted">{copy.sections.servicesCardText}</span>
            <span className="mt-6 inline-flex min-h-12 w-fit items-center rounded-full border border-teal px-5 text-xs font-semibold tracking-[0.16em] text-teal uppercase transition-colors group-hover:bg-teal group-hover:text-white">
              {copy.sections.openMenu}
            </span>
          </span>
        </Link>
      </Reveal>
    </Section>
  );
}

export function SpecialtyMenu({ appearance }: { appearance: ClinicAppearance }) {
  const { copy, locale } = useClinic();
  return (
    <Section>
      <p className="text-xs font-semibold tracking-[0.2em] text-amber uppercase">{copy.treatments.eyebrow}</p>
      <SectionHeading as="h1" title={copy.treatments.title} text={copy.treatments.intro} />
      <div className="mt-10 grid gap-12">
        {services.map((service, index) => {
          const visual = appearance.specialties[service.id] ?? {
            posterSrc: null,
            posterWidth: null,
            posterHeight: null,
            videoKind: null,
            videoSrc: null,
            photos: [],
          };
          return (
            <Reveal key={service.id} delayMs={Math.min(index * 40, 160)}>
              <article id={service.id} className="scroll-mt-24">
                <h2 className="font-display text-3xl font-semibold text-foreground">{service.title[locale]}</h2>
                <p className="mt-2 max-w-2xl text-base leading-7 text-muted">{service.text[locale]}</p>
                <TreatmentMediaBlock visual={visual} title={service.title[locale]} />
              </article>
            </Reveal>
          );
        })}
      </div>
    </Section>
  );
}

export function GuideTeasers({ appearance }: { appearance: ClinicAppearance }) {
  const { copy, locale, href } = useClinic();
  return (
    <Section tinted>
      <SectionHeading title={copy.sections.visitTitle} text={copy.sections.visitText} />
      <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {guides.map((guide, index) => {
          const visual = appearance.treatments[guide.id];
          const thumb = visual?.posterSrc ?? visual?.photos[0]?.src ?? `/images/treatments/${guide.id}.jpg`;
          const showBadge = treatmentHasMedia(visual);
          return (
            <li key={guide.id}>
              <Reveal delayMs={index * 70}>
                <Link
                  href={`${href("/vizita-fara-durere")}#${guide.id}`}
                  className="kd-card kd-treatment-card group flex h-full flex-col overflow-hidden hover:border-teal"
                >
                  <div className="relative aspect-video overflow-hidden bg-surface">
                    <Image
                      src={thumb}
                      alt=""
                      fill
                      className="object-cover transition-transform duration-500 group-hover:scale-[1.04] group-active:scale-[1.03]"
                      sizes="(min-width: 1024px) 22vw, (min-width: 640px) 45vw, 92vw"
                    />
                    <span
                      className="absolute inset-0 flex items-center justify-center bg-[#0F2A2A]/18 transition-opacity duration-500 group-hover:bg-[#0F2A2A]/28"
                      aria-hidden="true"
                    >
                      <span className="inline-flex size-12 items-center justify-center rounded-full border border-white/70 bg-white/95 text-teal shadow-lg">
                        <svg viewBox="0 0 24 24" className="size-5 translate-x-px" focusable="false">
                          <path d="M10 8.5v7l6-3.5-6-3.5Z" fill="currentColor" />
                        </svg>
                      </span>
                    </span>
                    {showBadge ? (
                      <span className="absolute top-3 left-3 rounded-full border border-[#C9A24D]/70 bg-white/95 px-2.5 py-1 text-[0.65rem] font-semibold tracking-[0.12em] text-amber uppercase">
                        {copy.sections.mediaBadge}
                      </span>
                    ) : null}
                  </div>
                  <span className="flex flex-1 flex-col p-5">
                    <span className="text-lg font-semibold text-foreground">{guide.title[locale]}</span>
                    <span className="mt-2 text-sm leading-6 text-muted">{guide.intro[locale]}</span>
                    <span className="mt-4 text-xs font-semibold tracking-[0.16em] text-amber uppercase">{copy.sections.open}</span>
                  </span>
                </Link>
              </Reveal>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

export function GuideList({ appearance }: { appearance: ClinicAppearance }) {
  const { copy, locale } = useClinic();
  return (
    <Section>
      <SectionHeading as="h1" title={copy.visit.title} text={copy.visit.intro} />
      <div className="mt-8 rounded-2xl border border-gold/50 bg-surface p-5">
        <p className="font-semibold text-foreground">{copy.visit.reassureTitle}</p>
        <p className="mt-1 text-sm leading-6 text-muted">{copy.visit.reassure}</p>
      </div>
      <div className="mt-10 grid gap-12">
        {guides.map((guide) => {
          const visual = appearance.treatments[guide.id] ?? {
            posterSrc: null,
            posterWidth: null,
            posterHeight: null,
            videoKind: null,
            videoSrc: null,
            photos: [],
          };
          return (
            <article key={guide.id} id={guide.id} className="scroll-mt-24">
              <h2 className="font-display text-3xl font-semibold text-foreground">{guide.title[locale]}</h2>
              <p className="mt-2 max-w-2xl text-base leading-7 text-muted">{guide.intro[locale]}</p>
              <TreatmentMediaBlock visual={visual} title={guide.title[locale]} />
              <p className="mt-8 text-xs font-semibold tracking-[0.16em] text-amber uppercase">{copy.media.steps}</p>
              <ol className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {guide.steps.map((step, index) => (
                  <li key={index} className="kd-card flex gap-4 p-5">
                    <span aria-hidden="true" className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-teal text-base font-semibold text-white">
                      {index + 1}
                    </span>
                    <div>
                      <p className="text-xs font-semibold tracking-[0.14em] text-amber uppercase">
                        {copy.visit.step} {index + 1}
                      </p>
                      <h3 className="mt-1 text-base font-semibold text-foreground">{step.title[locale]}</h3>
                      <p className="mt-1 text-sm leading-6 text-muted">{step.text[locale]}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </article>
          );
        })}
      </div>
      <p className="mt-10 text-xs leading-5 text-muted">{copy.visit.note}</p>
    </Section>
  );
}

export function TeamTeaser() {
  const { copy, href } = useClinic();
  const [open, setOpen] = useState(false);
  const photos = [{ src: "/images/team/krissdent-team.jpeg", alt: copy.team.photoAlt }];
  return (
    <Section>
      <div className="grid items-center gap-8 md:grid-cols-2">
        <div className="kd-card overflow-hidden p-2">
          <button type="button" className="relative block w-full overflow-hidden rounded-[1rem]" onClick={() => setOpen(true)} aria-label={copy.media.openPhoto}>
            <Image
              src="/images/team/krissdent-team.jpeg"
              width={1230}
              height={1278}
              alt={copy.team.photoAlt}
              sizes="(min-width: 768px) 45vw, 100vw"
              className="h-auto w-full object-cover"
            />
          </button>
        </div>
        <div>
          <SectionHeading title={copy.sections.teamTitle} text={copy.sections.teamText} />
          <Link href={href("/echipa")} className="mt-6 inline-flex min-h-12 items-center rounded-full border border-teal px-6 text-sm font-semibold text-teal hover:bg-teal hover:text-white">
            {copy.sections.seeMore}
          </Link>
        </div>
      </div>
      <PhotoLightbox
        photos={photos}
        index={open ? 0 : null}
        onClose={() => setOpen(false)}
        onIndexChange={() => setOpen(true)}
        closeLabel={copy.media.closeLightbox}
        prevLabel={copy.media.prevPhoto}
        nextLabel={copy.media.nextPhoto}
      />
    </Section>
  );
}

export function TeamPage({ videos }: { videos: readonly PublicVenueVideo[] }) {
  const { copy, locale } = useClinic();
  const [open, setOpen] = useState(false);
  const photos = [{ src: "/images/team/krissdent-team.jpeg", alt: copy.team.photoAlt }];
  return (
    <>
      <Section>
        <SectionHeading as="h1" title={copy.team.title} text={copy.team.intro} />
        <figure className="kd-card mt-8 overflow-hidden p-2">
          <button
            type="button"
            className="relative mx-auto block w-full overflow-hidden rounded-[1rem]"
            onClick={() => setOpen(true)}
            aria-label={copy.media.openPhoto}
          >
            <Image
              src="/images/team/krissdent-team.jpeg"
              width={1230}
              height={1278}
              alt={copy.team.photoAlt}
              priority
              sizes="(min-width: 1024px) 60vw, 100vw"
              className="mx-auto h-auto max-h-[44rem] w-auto max-w-full object-contain"
            />
          </button>
          <figcaption className="px-3 py-3 text-center text-sm text-muted">{copy.team.photoCaption}</figcaption>
        </figure>
      </Section>
      <PhotoLightbox
        photos={photos}
        index={open ? 0 : null}
        onClose={() => setOpen(false)}
        onIndexChange={() => setOpen(true)}
        closeLabel={copy.media.closeLightbox}
        prevLabel={copy.media.prevPhoto}
        nextLabel={copy.media.nextPhoto}
      />
      <Section tinted>
        <SectionHeading title={copy.team.doctors} />
        <ul className="mt-8 grid gap-4 md:grid-cols-2">
          {doctors.map((doctor) => (
            <li key={doctor.id} className="kd-card p-6">
              <h3 className="font-display text-2xl font-semibold text-foreground">{doctor.name}</h3>
              <p className="mt-1 text-sm font-semibold text-teal">{doctor.role[locale]}</p>
              {doctor.bio ? <p className="mt-3 text-sm leading-6 text-muted">{doctor.bio[locale]}</p> : null}
            </li>
          ))}
        </ul>
      </Section>
      <Section>
        <SectionHeading title={copy.team.videosTitle} text={copy.team.videosText} />
        <ClinicVideos videos={videos} />
      </Section>
    </>
  );
}

function pickText(value: unknown, locale: string): string {
  if (!value || typeof value !== "object") return "";
  const record = value as Record<string, unknown>;
  for (const key of [locale, "ro", "original"]) {
    const candidate = record[key];
    if (typeof candidate === "string" && candidate.trim()) return candidate.trim();
  }
  return "";
}

function ClinicVideos({ videos }: { videos: readonly PublicVenueVideo[] }) {
  const { copy, locale } = useClinic();
  if (videos.length === 0) return <p className="mt-6 text-sm text-muted">{copy.team.noVideos}</p>;
  return (
    <ul className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
      {videos.map((video) => {
        const title = pickText(video.title, locale);
        const embed = video.sourceKind === "youtube" ? youtubeEmbedUrl(video.videoSrc) : null;
        return (
          <li key={video.id} className="kd-card overflow-hidden">
            {embed ? (
              <iframe
                src={embed}
                title={title || copy.team.videosTitle}
                loading="lazy"
                allowFullScreen
                className="aspect-[9/16] w-full"
              />
            ) : (
              <video
                controls
                playsInline
                preload="metadata"
                poster={video.coverSrc ?? undefined}
                src={video.videoSrc}
                aria-label={title || copy.team.play}
                className="aspect-[9/16] w-full bg-black object-cover"
              />
            )}
            {title ? <p className="px-3 py-2 text-sm text-foreground">{title}</p> : null}
          </li>
        );
      })}
    </ul>
  );
}

export function ContactBlock({ heading = false }: { heading?: boolean }) {
  const { copy, contact } = useClinic();
  const rows: { label: string; value: ReactNode }[] = [
    {
      label: copy.contact.address,
      value: contact.mapHref ? (
        <a href={contact.mapHref} target="_blank" rel="noopener noreferrer" className="underline decoration-line underline-offset-4 hover:text-teal">
          {contact.address}
        </a>
      ) : (
        contact.address
      ),
    },
    {
      label: copy.contact.phone,
      value: contact.phoneHref ? (
        <a href={contact.phoneHref} className="underline decoration-line underline-offset-4 hover:text-teal">
          {contact.phoneDisplay}
        </a>
      ) : (
        contact.phoneDisplay
      ),
    },
    { label: copy.contact.email, value: <a href={`mailto:${contact.email}`} className="underline decoration-line underline-offset-4 hover:text-teal">{contact.email}</a> },
    { label: copy.contact.hours, value: <span className="whitespace-pre-line">{contact.hours}</span> },
    {
      label: copy.contact.social,
      value: (
        <a href={contact.facebookUrl} target="_blank" rel="noopener noreferrer" className="underline decoration-line underline-offset-4 hover:text-teal">
          {copy.contact.facebook}
        </a>
      ),
    },
  ];
  return (
    <Section tinted={!heading}>
      <SectionHeading
        as={heading ? "h1" : "h2"}
        title={heading ? copy.contact.title : copy.sections.contactTitle}
        text={heading ? copy.contact.intro : copy.sections.contactText}
      />
      <div className="mt-8 grid gap-8 md:grid-cols-[minmax(0,1fr)_auto] md:items-start">
        <dl className="kd-card grid gap-5 p-6 sm:grid-cols-2">
          {rows.map((row) => (
            <div key={row.label}>
              <dt className="text-xs font-semibold tracking-[0.18em] text-amber uppercase">{row.label}</dt>
              <dd className="mt-2 text-base leading-6 text-foreground">{row.value}</dd>
            </div>
          ))}
        </dl>
        <div className="grid gap-3">
          <WhatsAppButton />
          {contact.phoneHref ? (
            <a href={contact.phoneHref} className="inline-flex min-h-12 items-center justify-center rounded-full border border-teal px-6 text-sm font-semibold text-teal hover:bg-teal hover:text-white">
              {copy.contact.call}
            </a>
          ) : null}
          <p className="text-center text-xs text-muted">{clinic.name}</p>
        </div>
      </div>
    </Section>
  );
}
