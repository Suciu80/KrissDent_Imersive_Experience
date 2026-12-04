/**
 * Brand profile for this deployment: KrissDent Imersive Experience.
 * Reusable platform code reads clinic identity from here and from environment variables.
 *
 * Palette: Luxury Medical & Calm. White, medical teal (#0D9488), discreet gold (#D4AF37).
 * Legacy key names are kept so shared platform components keep compiling:
 *   `red` / `redDeep` now hold the teal tones, `amber` holds a darker gold that is safe for text on white.
 */

const logo = {
  src: "/images/brand/krissdent-logo.svg",
  width: 640,
  height: 200,
} as const;

/** The platform admin still stores 4 locales. The public KrissDent site uses only `publicLocales`. */
const locales = [
  { id: "ro", label: "RO", name: "Română" },
  { id: "en", label: "EN", name: "English" },
  { id: "hu", label: "HU", name: "Magyar" },
  { id: "it", label: "IT", name: "Italiano" },
] as const;

export const publicLocales = [
  { id: "ro", label: "RO", name: "Română" },
  { id: "en", label: "EN", name: "English" },
] as const;

export type PublicLocale = (typeof publicLocales)[number]["id"];

export type SocialLink = {
  label: string;
  href: string;
};

export const brand = {
  id: "krissdent",
  name: "KrissDent Imersive Experience",
  shortName: "KrissDent",
  defaultLocale: "ro",
  locales,
  logo,
  logos: {
    premiumQuality: logo,
    craftBeer: logo,
    chips: logo,
  },
  colors: {
    background: "#FFFFFF",
    surface: "#F3FAF9",
    foreground: "#0F2A2A",
    muted: "#4B6B69",
    red: "#0D9488",
    redDeep: "#0B7A70",
    amber: "#8A6D1A",
    teal: "#0D9488",
    gold: "#D4AF37",
  },
  contact: {
    phone: null as string | null,
    email: null as string | null,
    address: null as string | null,
    openingHours: null as string | null,
    social: [] as SocialLink[],
  },
  media: {
    food: "/images/placeholders/food.svg",
    beer: "/images/placeholders/beer.svg",
    brewery: "/images/placeholders/brewery.svg",
    videos: "/images/placeholders/video.svg",
    promotions: "/images/placeholders/promotion.svg",
    gallery: [
      "/images/placeholders/gallery-1.svg",
      "/images/placeholders/gallery-2.svg",
      "/images/placeholders/gallery-3.svg",
    ],
    events: "/images/placeholders/events.svg",
  },
} as const;

export type Brand = typeof brand;
export type BrandLocale = (typeof locales)[number]["id"];

export function isBrandLocale(
  value: string | null | undefined,
): value is BrandLocale {
  return locales.some((locale) => locale.id === value);
}

export function isPublicLocale(
  value: string | null | undefined,
): value is PublicLocale {
  return publicLocales.some((locale) => locale.id === value);
}
