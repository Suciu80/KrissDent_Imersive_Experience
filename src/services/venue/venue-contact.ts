import type { BrandLocale } from "@/configuration/brand";

export type VenueHours = Record<BrandLocale, string>;

export type PublicVenueContact = {
  phone: string | null;
  email: string | null;
  address: string | null;
  openingHours: VenueHours;
  facebookUrl: string | null;
};

export const emptyOpeningHours: VenueHours = { ro: "", en: "", hu: "", it: "" };

export const emptyVenueContact: PublicVenueContact = {
  phone: null,
  email: null,
  address: null,
  openingHours: emptyOpeningHours,
  facebookUrl: null,
};

const hourLimit = 400;
const addressLimit = 240;
const phoneLimit = 40;

export function telephoneHref(phone: string): string | null {
  const compact = phone.replace(/[^\d+]/g, "");
  if (!/^\+\d{8,15}$/.test(compact)) {
    return null;
  }
  return `tel:${compact}`;
}

export function mapsHref(address: string): string | null {
  const query = address.trim();
  if (!query || query.length > addressLimit) {
    return null;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function readFacebookUrl(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase();
  const allowed = host === "facebook.com" || host === "www.facebook.com" || host === "m.facebook.com";
  if (url.protocol !== "https:" || !allowed || url.username || url.password) {
    return null;
  }
  return url.toString();
}

export function readOpeningHours(value: unknown): VenueHours {
  const source = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  return {
    ro: hourText(source.ro),
    en: hourText(source.en),
    hu: hourText(source.hu),
    it: hourText(source.it),
  };
}

export function hoursForLocale(hours: VenueHours, locale: BrandLocale): string | null {
  const value = hours[locale].trim();
  return value || null;
}

export function planVenueContact(input: {
  phone: string;
  address: string;
  hours: VenueHours;
  facebook: string;
}): { ok: true; phone: string | null; address: string | null; hours: VenueHours; facebookUrl: string | null } | { ok: false; error: string } {
  const phone = input.phone.trim();
  const address = input.address.trim();
  const hours = readOpeningHours(input.hours);
  if (phone.length > phoneLimit || (phone && !telephoneHref(phone))) {
    return { ok: false, error: "Numărul de telefon trebuie să înceapă cu + și să conțină între 8 și 15 cifre." };
  }
  if (address.length > addressLimit) {
    return { ok: false, error: "Adresa depășește lungimea permisă." };
  }
  for (const value of Object.values(hours)) {
    if (value.length > hourLimit) {
      return { ok: false, error: "Programul depășește lungimea permisă." };
    }
  }
  const facebook = input.facebook.trim();
  const facebookUrl = facebook ? readFacebookUrl(facebook) : null;
  if (facebook && !facebookUrl) {
    return { ok: false, error: "Adresa Facebook trebuie să fie un link https către facebook.com." };
  }
  return {
    ok: true,
    phone: phone || null,
    address: address || null,
    hours,
    facebookUrl,
  };
}

function hourText(value: unknown) {
  return typeof value === "string" ? value.replace(/\r\n/g, "\n").trim() : "";
}
