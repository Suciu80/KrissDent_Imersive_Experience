"use client";

import Link from "next/link";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { LanguageSelector } from "@/components/public/language-selector";
import { useLocalePreference } from "@/components/public/use-locale-preference";
import { brand, publicLocales, type PublicLocale } from "@/configuration/brand";
import { clinic, whatsappHref } from "@/content/krissdent-clinic";
import { clinicCopy, type ClinicCopy } from "@/content/krissdent-copy";
import { hoursForLocale, mapsHref, telephoneHref, type PublicVenueContact } from "@/services/venue/venue-contact";

/** Contact details after merging the admin-edited values (database) over the real clinic defaults. */
export type ClinicContact = {
  address: string;
  phoneDisplay: string;
  phoneHref: string | null;
  email: string;
  hours: string;
  facebookUrl: string;
  mapHref: string | null;
  whatsappHref: string;
};

type ClinicPage = {
  locale: PublicLocale;
  copy: ClinicCopy;
  href: (path: string) => string;
  contact: ClinicContact;
  signedIn: boolean;
};

const ClinicContext = createContext<ClinicPage | null>(null);

export function useClinic(): ClinicPage {
  const page = useContext(ClinicContext);
  if (!page) throw new Error("This component must be rendered inside ClinicFrame.");
  return page;
}

export function ClinicFrame({
  visit,
  children,
}: {
  visit: { signedIn: boolean; contact: PublicVenueContact };
  children: ReactNode;
}) {
  const [rawLocale, changeLocale] = useLocalePreference(`${brand.id}.locale`, "ro");
  const locale: PublicLocale = rawLocale === "en" ? "en" : "ro";
  const copy = clinicCopy[locale];
  const [menuOpen, setMenuOpen] = useState(false);

  const href = (path: string) => `${path}?lang=${locale}`;
  const stored = visit.contact;
  const phone = stored.phone?.trim() || "";
  const address = stored.address?.trim() || clinic.address;
  const contact: ClinicContact = {
    address,
    phoneDisplay: phone || clinic.phoneDisplay,
    phoneHref: phone ? telephoneHref(phone) : telephoneHref(clinic.phoneE164),
    email: clinic.email,
    hours: hoursForLocale(stored.openingHours, locale) ?? clinic.hours[locale],
    facebookUrl: stored.facebookUrl ?? clinic.facebookUrl,
    mapHref: mapsHref(address),
    whatsappHref: whatsappHref(clinic.whatsappNumber, copy.contact.whatsappMessage),
  };

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const items = [
    { href: href("/"), label: copy.nav.home },
    { href: href("/gura-zanei-maseluta"), label: copy.nav.game },
    { href: href("/tratamente"), label: copy.nav.treatments },
    { href: href("/vizita-fara-durere"), label: copy.nav.visit },
    { href: href("/echipa"), label: copy.nav.team },
    { href: href("/promotii"), label: copy.nav.promo },
    { href: href("/contact"), label: copy.nav.contact },
  ];

  return (
    <ClinicContext.Provider value={{ locale, copy, href, contact, signedIn: visit.signedIn }}>
      <div lang={locale} className="relative flex min-h-full flex-1 flex-col overflow-x-clip bg-background">
        <a
          href="#content"
          className="absolute top-0 left-4 z-50 -translate-y-full bg-foreground px-4 py-3 text-sm font-semibold text-background focus:translate-y-4"
        >
          {copy.skip}
        </a>
        <div className="h-1 bg-gradient-to-r from-teal via-gold to-teal" aria-hidden="true" />
        <header className="sticky top-0 z-40 border-b border-line bg-white/90 backdrop-blur">
          <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-2 sm:px-8">
            <Link href={href("/")} aria-label={copy.logoAlt} className="shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={brand.logo.src} width={brand.logo.width} height={brand.logo.height} alt={copy.logoAlt} className="h-11 w-auto sm:h-12" />
            </Link>
            <nav aria-label={copy.navigation} className="hidden items-center gap-1 lg:flex">
              {items.map((item) => (
                <Link key={item.href} href={item.href} className="rounded-lg px-3 py-2 text-sm font-medium text-foreground hover:text-teal">
                  {item.label}
                </Link>
              ))}
            </nav>
            <div className="flex items-center gap-1">
              <LanguageSelector label={copy.language} locales={publicLocales} value={locale} onChange={changeLocale} />
              <button
                type="button"
                aria-expanded={menuOpen}
                aria-controls="kd-mobile-nav"
                aria-label={menuOpen ? copy.closeNavigation : copy.openNavigation}
                onClick={() => setMenuOpen((open) => !open)}
                className="inline-flex size-11 items-center justify-center rounded-lg border border-line text-foreground lg:hidden"
              >
                <span aria-hidden="true" className="text-xl leading-none">{menuOpen ? "×" : "≡"}</span>
              </button>
            </div>
          </div>
          {menuOpen ? (
            <nav id="kd-mobile-nav" aria-label={copy.navigation} className="border-t border-line bg-white px-4 py-2 lg:hidden">
              <ul className="grid">
                {items.map((item) => (
                  <li key={item.href}>
                    <Link href={item.href} onClick={() => setMenuOpen(false)} className="flex min-h-12 items-center text-base font-medium text-foreground">
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
        </header>
        <main id="content" tabIndex={-1} className="flex-1 outline-none">
          {children}
        </main>
        <footer className="mt-16 border-t border-line bg-surface">
          <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-10 sm:px-8 md:grid-cols-3">
            <div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={brand.logo.src} width={brand.logo.width} height={brand.logo.height} alt={copy.logoAlt} className="h-12 w-auto" />
              <p className="mt-3 text-sm leading-6 text-muted">{clinic.tagline[locale]}</p>
            </div>
            <address className="grid gap-1 text-sm leading-6 text-foreground not-italic">
              <span>{contact.address}</span>
              {contact.phoneHref ? <a href={contact.phoneHref} className="hover:text-teal">{contact.phoneDisplay}</a> : <span>{contact.phoneDisplay}</span>}
              <a href={`mailto:${contact.email}`} className="hover:text-teal">{contact.email}</a>
            </address>
            <div className="grid gap-1 text-sm leading-6 text-foreground">
              <span className="whitespace-pre-line">{contact.hours}</span>
              <a href={contact.facebookUrl} target="_blank" rel="noopener noreferrer" className="hover:text-teal">{copy.contact.facebook}</a>
            </div>
          </div>
          <div className="border-t border-line px-4 py-4 text-center text-xs text-muted">
            © {clinic.name}. {copy.footer.rights}{" "}
            <Link href={href("/confidentialitate")} className="underline underline-offset-2 hover:text-teal">
              {copy.footer.privacy}
            </Link>
            <span className="mx-2 text-line" aria-hidden="true">
              ·
            </span>
            <Link
              href="/admin"
              className="tracking-wide text-muted/80 underline-offset-4 transition hover:text-teal hover:underline"
            >
              {copy.footer.admin}
            </Link>
          </div>
        </footer>
      </div>
    </ClinicContext.Provider>
  );
}
