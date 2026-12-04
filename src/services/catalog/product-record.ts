import type { CatalogAsset, CatalogProduct, CatalogQuantity, LocalizedText, RestaurantCatalog } from "@/services/catalog/types";

export const menuLocales = ["ro", "en", "hu", "it"] as const;
export type MenuLocale = (typeof menuLocales)[number];

export const maxProductImageBytes = 5 * 1024 * 1024;

export type ProductEditorial = {
  pages: number[];
  available: boolean;
  archivedAt: string | null;
  managed: boolean;
};

export type StoredMenuProduct = {
  catalogProductId: string;
  type: "food" | "beverage";
  sortOrder: number;
  catalogOrder: number;
  sectionId: string;
  name: LocalizedText;
  description: LocalizedText;
  quantity: CatalogQuantity | null;
  allergens: CatalogProduct["allergens"];
  images: CatalogAsset[];
  available: boolean;
  archivedAt: string | null;
};

const emptyText = (): LocalizedText => ({
  original: null,
  lines: null,
  ro: null,
  en: null,
  hu: null,
  it: null,
});

export function readLocalized(value: unknown): LocalizedText {
  const text = emptyText();
  if (!value || typeof value !== "object") {
    return text;
  }
  const record = value as Record<string, unknown>;
  if (typeof record.original === "string") {
    text.original = record.original;
  }
  if (Array.isArray(record.lines)) {
    text.lines = record.lines.filter((line): line is string => typeof line === "string");
  }
  for (const locale of menuLocales) {
    text[locale] = typeof record[locale] === "string" ? record[locale] : null;
  }
  return text;
}

/** An empty edit keeps the stored translation. A non-empty edit replaces only that locale. */
export function mergeLocalized(
  existing: LocalizedText,
  edits: Partial<Record<"original" | MenuLocale, string>>,
): LocalizedText {
  const next: LocalizedText = { ...existing, lines: existing.lines ? [...existing.lines] : existing.lines };
  const original = edits.original?.trim();
  if (original) {
    next.original = original;
  }
  for (const locale of menuLocales) {
    const value = edits[locale]?.trim();
    if (value) {
      next[locale] = value;
    }
  }
  return next;
}

export function readQuantity(value: unknown): CatalogQuantity | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const record = value as Record<string, unknown>;
  if (typeof record.original !== "string" || !record.original.trim()) {
    return null;
  }
  return {
    label: typeof record.label === "string" ? record.label : null,
    sourceLine: typeof record.sourceLine === "string" ? record.sourceLine : null,
    original: record.original,
    components: Array.isArray(record.components) ? (record.components as CatalogQuantity["components"]) : null,
    parseStatus: typeof record.parseStatus === "string" ? record.parseStatus : undefined,
  };
}

export function mergeQuantity(existing: CatalogQuantity | null, input: string): CatalogQuantity | null {
  const trimmed = input.trim();
  if (!trimmed) {
    return existing;
  }
  return {
    label: existing?.label ?? null,
    sourceLine: trimmed,
    original: trimmed,
    components: existing?.components ?? null,
    parseStatus: existing?.parseStatus,
  };
}

export function readAllergens(value: unknown): CatalogProduct["allergens"] {
  if (!value || typeof value !== "object") {
    return null;
  }
  const record = value as Record<string, unknown>;
  const codes = Array.isArray(record.codes)
    ? record.codes.filter((code): code is string => typeof code === "string" && code.trim().length > 0)
    : [];
  if (codes.length === 0 || typeof record.original !== "string" || typeof record.legendId !== "string") {
    return null;
  }
  return { codes, original: record.original, legendId: record.legendId };
}

export function mergeAllergens(existing: CatalogProduct["allergens"], input: string): CatalogProduct["allergens"] {
  const trimmed = input.trim();
  if (!trimmed) {
    return existing;
  }
  const codes = [...new Set(trimmed.split(/[^A-Za-z0-9]+/).map((code) => code.toUpperCase()).filter(Boolean))];
  if (codes.length === 0) {
    return existing;
  }
  return {
    codes,
    original: codes.map((code) => `(${code})`).join(" "),
    legendId: existing?.legendId ?? "csikisor.ref.allergens",
  };
}

export function readEditorial(value: unknown): ProductEditorial {
  if (Array.isArray(value)) {
    return {
      pages: value.filter((page): page is number => typeof page === "number"),
      available: true,
      archivedAt: null,
      managed: false,
    };
  }
  if (!value || typeof value !== "object") {
    return { pages: [], available: true, archivedAt: null, managed: false };
  }
  const record = value as Record<string, unknown>;
  const pages = Array.isArray(record.pages) ? record.pages.filter((page): page is number => typeof page === "number") : [];
  return {
    pages,
    available: record.available !== false,
    archivedAt: typeof record.archivedAt === "string" ? record.archivedAt : null,
    managed: record.managed === true,
  };
}

export function writeEditorial(editorial: ProductEditorial) {
  return {
    pages: editorial.pages,
    available: editorial.available,
    archivedAt: editorial.archivedAt,
    managed: true,
  };
}

/** Temporary availability only. An archived product is left unchanged. */
export function planAvailabilityChange(
  editorial: ProductEditorial,
  available: boolean,
): { ok: true; editorial: ProductEditorial; changed: boolean } | { ok: false; reason: "archived" } {
  if (editorial.archivedAt !== null) {
    return { ok: false, reason: "archived" };
  }
  if (editorial.available === available) {
    return { ok: true, editorial, changed: false };
  }
  return { ok: true, editorial: { ...editorial, available }, changed: true };
}

export function readImages(value: unknown): CatalogAsset[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") {
      return [];
    }
    const record = item as Record<string, unknown>;
    if (typeof record.id !== "string" || typeof record.src !== "string") {
      return [];
    }
    return [
      {
        id: record.id,
        src: record.src,
        sourcePage: typeof record.sourcePage === "number" ? record.sourcePage : null,
        role: typeof record.role === "string" ? record.role : null,
        alt: record.alt ? readLocalized(record.alt) : null,
      },
    ];
  });
}

export function mergeImages(current: readonly CatalogAsset[], stored: readonly CatalogAsset[]): CatalogAsset[] {
  const seen = new Set(current.map((image) => image.src));
  return [...current, ...stored.filter((image) => image.src && !seen.has(image.src))];
}

export function singleProductImageSrc(sources: readonly string[]): string | null {
  const media = [...sources].reverse().find((src) => src.startsWith("/media/") && !src.includes(".."));
  return media ?? sources[0] ?? null;
}

export function productPhotoLabels(input: { hasUnsavedPreview: boolean; hasSavedImage: boolean }): {
  primary: "Adaugă fotografia" | "Schimbă fotografia";
  delete: "Șterge fotografia" | null;
} {
  if (!input.hasUnsavedPreview && !input.hasSavedImage) {
    return { primary: "Adaugă fotografia", delete: null };
  }
  return {
    primary: input.hasSavedImage ? "Schimbă fotografia" : "Adaugă fotografia",
    delete: "Șterge fotografia",
  };
}

export function productPhotoDeleteTarget(input: { hasUnsavedPreview: boolean; hasSavedImage: boolean }): "preview" | "saved" | "none" {
  if (input.hasUnsavedPreview) return "preview";
  if (input.hasSavedImage) return "saved";
  return "none";
}

/** The saved product photo is one image. A new upload replaces it and only a managed media file is deleted. */
export function planProductImageReplacement(
  existing: readonly CatalogAsset[],
  next: CatalogAsset,
): { images: CatalogAsset[]; deleteFiles: string[] } {
  return {
    images: [next],
    deleteFiles: existing
      .map((image) => image.src)
      .filter((src) => src !== next.src && isManagedProductImage(src)),
  };
}

export function planProductImageRemoval(
  existing: readonly CatalogAsset[],
  confirm: string,
): { ok: true; images: CatalogAsset[]; deleteFiles: string[] } | { ok: false; reason: "confirm" } {
  if (confirm !== "yes") return { ok: false, reason: "confirm" };
  return {
    ok: true,
    images: [],
    deleteFiles: existing.map((image) => image.src).filter((src) => isManagedProductImage(src)),
  };
}

export function productImageLocation(
  src: string,
  venueSlug: string,
  catalogProductId: string,
): { directory: string[]; filename: string } | null {
  if (!isManagedProductImage(src, venueSlug, catalogProductId)) return null;
  return {
    directory: ["media", venueSlug, "products", catalogProductId],
    filename: src.slice(src.lastIndexOf("/") + 1),
  };
}

function isManagedProductImage(src: string, venueSlug?: string, catalogProductId?: string): boolean {
  if (src.includes("..") || src.includes("\\") || src.includes("?")) return false;
  if (venueSlug && catalogProductId) {
    const pattern = new RegExp(
      `^/media/${escapeRegExp(venueSlug)}/products/${escapeRegExp(catalogProductId)}/[a-f0-9]{16}\\.webp$`,
      "i",
    );
    return pattern.test(src);
  }
  return /^\/media\/[a-z0-9-]+\/products\/[a-z0-9.]+\/[a-f0-9]{16}\.webp$/i.test(src);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function imageKind(bytes: Uint8Array): "jpg" | "png" | "webp" | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "jpg";
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "png";
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "webp";
  }
  return null;
}

export function validateProductImage(bytes: Uint8Array): { ok: true; extension: "jpg" | "png" | "webp" } | { ok: false } {
  if (bytes.length === 0 || bytes.length > maxProductImageBytes) {
    return { ok: false };
  }
  const extension = imageKind(bytes);
  return extension ? { ok: true, extension } : { ok: false };
}

const romanianMarks = /[ăâîșşțţĂÂÎȘŞȚŢ]/;
const hungarianMarks = /[áéíóöőúüűÁÉÍÓÖŐÚÜŰ]/;

/**
 * A printed "Romanian / Hungarian" name is safe when the left side is Romanian
 * and the right side is Hungarian. A slash inside one language, an English
 * gloss, or a Hungarian phrase that still contains Romanian letters is left intact.
 * A Hungarian proper name on the Romanian side does not block a clean right side.
 */
export function bilingualPortions(value: string): { romanian: string; hungarian: string } | null {
  const parts = value.split(" / ");
  if (parts.length !== 2) {
    return null;
  }
  const romanian = parts[0]?.trim() ?? "";
  const hungarian = parts[1]?.trim() ?? "";
  if (romanian.length < 2 || hungarian.length < 2) {
    return null;
  }
  if (!romanianMarks.test(romanian)) {
    return null;
  }
  if (!hungarianMarks.test(hungarian) || romanianMarks.test(hungarian)) {
    return null;
  }
  return { romanian, hungarian };
}

export type SplitProposal = {
  id: string;
  catalogProductId: string;
  field: "name" | "description";
  original: string;
  romanian: string;
  hungarian: string;
  writesRomanian: boolean;
  writesHungarian: boolean;
};

export function languageSplitProposal(
  id: string,
  catalogProductId: string,
  field: "name" | "description",
  text: LocalizedText,
): SplitProposal | null {
  const original = text.original?.trim() ?? "";
  const portions = bilingualPortions(original);
  if (!portions) {
    return null;
  }
  const writesRomanian = !romanianIsVerified(text);
  const hungarian = text.hu?.trim() ?? "";
  const writesHungarian = !hungarian || hungarian === original;
  if (!writesRomanian && !writesHungarian) {
    return null;
  }
  return {
    id,
    catalogProductId,
    field,
    original,
    romanian: portions.romanian,
    hungarian: portions.hungarian,
    writesRomanian,
    writesHungarian,
  };
}

export type FieldTranslationPlan = {
  source: string;
  romanian: string | null;
  printedHungarian: string | null;
  targets: Array<"en" | "hu" | "it">;
  review: boolean;
};

/** Uses a safe Romanian portion when the printed name is bilingual, and leaves an unsafe slash for review. */
export function planFieldTranslation(text: LocalizedText): FieldTranslationPlan {
  const original = text.original?.trim() ?? "";
  const portions = bilingualPortions(original);
  if (original.includes(" / ") && !portions && !translationSource(text)) {
    return { source: "", romanian: null, printedHungarian: null, targets: [], review: true };
  }
  const source = portions ? portions.romanian : translationSource(text);
  const romanian = portions && !romanianIsVerified(text) ? portions.romanian : null;
  const approvedHungarian = (text.hu?.trim() ?? "") !== "" && text.hu?.trim() !== original;
  const printedHungarian = portions && !approvedHungarian ? portions.hungarian : null;
  const targets = (["en", "hu", "it"] as const).filter((locale) => {
    if (!source) {
      return false;
    }
    if (locale === "hu" && (printedHungarian || approvedHungarian)) {
      return false;
    }
    return !(text[locale]?.trim());
  });
  return { source, romanian, printedHungarian, targets, review: false };
}

export function proposedLocales(
  plan: FieldTranslationPlan,
  generated: Partial<Record<"en" | "hu" | "it", string>>,
): { en: string; hu: string; it: string } | null {
  const field = {
    en: generated.en?.trim() ?? "",
    hu: (plan.printedHungarian ?? generated.hu ?? "").trim(),
    it: generated.it?.trim() ?? "",
  };
  if (!field.en && !field.hu && !field.it) {
    return null;
  }
  return field;
}

export function translationSource(text: LocalizedText): string {
  const draft = romanianDraft(text).trim();
  if (!draft || draft.includes(" / ")) {
    return "";
  }
  return draft;
}

export function missingLocales(text: LocalizedText): Array<"en" | "hu" | "it"> {
  return (["en", "hu", "it"] as const).filter((locale) => !text[locale]?.trim());
}

export function romanianIsVerified(text: LocalizedText): boolean {
  const romanian = text.ro?.trim() ?? "";
  if (!romanian) {
    return false;
  }
  const original = text.original?.trim() ?? "";
  if (original.includes(" / ") && romanian === original) {
    return false;
  }
  return true;
}

export function romanianDraft(text: LocalizedText): string {
  const romanian = text.ro?.trim() ?? "";
  if (romanian && romanianIsVerified(text)) {
    return romanian;
  }
  if (romanian && !text.original?.includes(" / ")) {
    return romanian;
  }
  const original = text.original?.trim() ?? "";
  if (!original || original.includes(" / ")) {
    return romanian && romanian !== original ? romanian : "";
  }
  return original;
}

/** Fills only an unverified Romanian value and an empty Hungarian value. */
export function applyLanguagePortions(
  existing: LocalizedText,
  portions: { romanian: string; hungarian: string },
): LocalizedText | null {
  const next: LocalizedText = { ...existing, lines: existing.lines ? [...existing.lines] : existing.lines };
  let changed = false;
  if (!romanianIsVerified(existing)) {
    next.ro = portions.romanian;
    changed = true;
  }
  const hungarian = existing.hu?.trim() ?? "";
  const original = existing.original?.trim() ?? "";
  if (!hungarian || hungarian === original) {
    next.hu = portions.hungarian;
    changed = true;
  }
  if (!changed) {
    return null;
  }
  return next;
}

export function isCatalogProductId(value: string): boolean {
  return /^csikisor\.prd\.(?:\d{3}|[a-f0-9]{8})$/.test(value);
}

export function overlayCatalogProducts(
  catalog: RestaurantCatalog,
  stored: readonly StoredMenuProduct[],
): RestaurantCatalog {
  const next = structuredClone(catalog);
  const byId = new Map(stored.map((product) => [product.catalogProductId, product]));
  const placed = new Set<string>();
  const relocated = new Map<string, CatalogProduct>();

  for (const group of next.categories) {
    for (const section of group.subcategories) {
      section.products = section.products.flatMap((product) => {
        const saved = byId.get(product.id);
        if (!saved) {
          return [product];
        }
        if (!saved.available || saved.archivedAt) {
          placed.add(product.id);
          return [];
        }
        if (saved.sectionId !== section.id) {
          relocated.set(product.id, product);
          return [];
        }
        placed.add(product.id);
        return [applyStored(product, saved)];
      });
    }
  }

  for (const saved of stored) {
    if (!saved.available || saved.archivedAt || placed.has(saved.catalogProductId)) {
      continue;
    }
    const section = next.categories.flatMap((group) => group.subcategories).find((item) => item.id === saved.sectionId);
    if (!section) {
      continue;
    }
    const base = relocated.get(saved.catalogProductId) ?? blankProduct(saved);
    section.products.push(applyStored(base, saved));
    placed.add(saved.catalogProductId);
  }

  for (const group of next.categories) {
    for (const section of group.subcategories) {
      section.products.sort((left, right) => left.catalogOrder - right.catalogOrder || left.sortOrder - right.sortOrder);
    }
    group.subcategories = group.subcategories.filter((section) => section.products.length > 0);
  }
  next.categories = next.categories.filter((group) => group.subcategories.length > 0);
  return next;
}

function applyStored(product: CatalogProduct, saved: StoredMenuProduct): CatalogProduct {
  return {
    ...product,
    type: saved.type,
    sortOrder: saved.sortOrder,
    catalogOrder: saved.catalogOrder,
    name: saved.name,
    description: saved.description,
    quantity: saved.quantity ?? product.quantity,
    allergens: saved.allergens ?? product.allergens,
    images: mergeImages(product.images, saved.images),
  };
}

function blankProduct(saved: StoredMenuProduct): CatalogProduct {
  return {
    id: saved.catalogProductId,
    type: saved.type,
    sortOrder: saved.sortOrder,
    catalogOrder: saved.catalogOrder,
    sourcePages: [],
    name: saved.name,
    description: saved.description,
    ingredients: null,
    quantity: saved.quantity,
    price: { amount: null, currency: "Lei", original: "Lei" },
    alcoholByVolume: null,
    allergens: saved.allergens,
    nutrition: null,
    additives: null,
    images: [],
    videos: [],
    review: { required: false, reasons: [] },
  };
}
