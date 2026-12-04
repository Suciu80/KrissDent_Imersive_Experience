import type { BrandLocale } from "@/configuration/brand";
import type {
  CatalogGroup,
  CatalogProduct,
  CatalogQuantity,
  CatalogSection,
  LocalizedText,
  RestaurantCatalog,
} from "@/services/catalog/types";

export function sourceText(
  field: LocalizedText | null | undefined,
  locale: BrandLocale,
): string | null {
  if (!field) return null;
  const translated = field[locale];
  if (translated && translated.trim()) return translated;
  if (field.original && field.original.trim()) return field.original;
  return null;
}

/** Approved locale text, otherwise only the printed portion of that language. Another language is not substituted. */
export function menuLanguageText(field: LocalizedText | null | undefined, locale: BrandLocale): string | null {
  if (!field) return null;
  const approved = field[locale]?.trim();
  if (approved) return approved;
  const lines = (field.lines ?? []).map((line) => line.trim()).filter(Boolean);
  const source = lines.length > 0 ? lines : (field.original ?? "").split("\n").map((line) => line.trim()).filter(Boolean);
  const selected = linesForLocale(source, locale);
  return selected.length > 0 ? selected.join("\n") : null;
}

export function menuLanguageLines(field: LocalizedText | null | undefined, locale: BrandLocale): string[] {
  const text = menuLanguageText(field, locale);
  return text ? text.split("\n").filter(Boolean) : [];
}

export function menuLanguageQuantity(quantity: CatalogQuantity | null | undefined, locale: BrandLocale): string | null {
  if (!quantity) return null;
  return phraseForLocale(quantity.sourceLine?.trim() || quantity.original.trim(), locale);
}

export function phraseForLocale(value: string, locale: BrandLocale): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const labeled = trimmed.match(/^(.*?)\s\/\s([^:]+?):\s*(.*)$/u);
  if (labeled && separatedPair(labeled[1] ?? "", labeled[2] ?? "")) {
    const rest = (labeled[3] ?? "").trim();
    const body = rest ? phraseForLocale(rest, locale) : "";
    if (rest && !body) return null;
    if (locale === "ro") return `${(labeled[1] ?? "").trim()}: ${body}`.trim();
    if (locale === "hu") return `${(labeled[2] ?? "").trim()}: ${body}`.trim();
    return null;
  }
  const sides = trimmed.split(" / ");
  if (sides.length === 2 && !/\d/.test(trimmed) && separatedPair(sides[0] ?? "", sides[1] ?? "")) {
    if (locale === "ro") return (sides[0] ?? "").trim();
    if (locale === "hu") return (sides[1] ?? "").trim();
    return null;
  }
  let unsafe = false;
  const replaced = trimmed.replace(/(\S+)\s\/\s(\S+)/g, (match, left: string, right: string) => {
    if (!separatedPair(left, right)) {
      const leftScript = textScript(left.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, ""));
      const rightScript = textScript(right.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, ""));
      const sameLanguage = (leftScript === "ro" || leftScript === "hu") && leftScript === rightScript;
      if (!sameLanguage && !(leftScript === "hu" && rightScript === "neutral")) unsafe = true;
      return match;
    }
    if (locale === "hu") return right;
    if (locale === "ro") {
      const suffix = right.match(/[^\p{L}\p{N}]+$/u)?.[0] ?? "";
      return `${left}${suffix}`;
    }
    unsafe = true;
    return match;
  });
  if (locale === "en" || locale === "it") {
    return !unsafe && textScript(replaced) === "neutral" && !replaced.includes(" / ") ? replaced : null;
  }
  if (unsafe) return null;
  const script = textScript(replaced);
  if (script === "mixed") return null;
  if (script === "hu" && locale !== "hu") return null;
  if (script === "ro" && locale !== "ro") return null;
  return replaced;
}

export function linesForLocale(lines: readonly string[], locale: BrandLocale): string[] {
  const cleaned = lines.map((line) => line.trim()).filter(Boolean);
  if (cleaned.length === 0) return [];
  if (locale === "en" || locale === "it") {
    return cleaned.every((line) => textScript(line) === "neutral" && !line.includes(" / ")) ? [...cleaned] : [];
  }
  let mode: "ro" | "hu" | null = null;
  let switches = 0;
  const grouped = { ro: [] as string[], hu: [] as string[] };
  let pending: string[] = [];
  for (const line of cleaned) {
    if (line.includes(" / ")) {
      const phrase = phraseForLocale(line, locale);
      const script = phrase ? locale : textScript(line);
      if (script !== "ro" && script !== "hu") return [];
      if (mode && script !== mode) switches += 1;
      if (switches > 1) return [];
      mode = script;
      grouped[script].push(...pending, phrase ?? line);
      pending = [];
      continue;
    }
    const script = textScript(line);
    if (script === "mixed") {
      if (locale === "ro" && cleaned.length === 1 && !line.includes(" / ")) {
        return [line];
      }
      return [];
    }
    if (script === "neutral") {
      pending.push(line);
      continue;
    }
    if (mode && script !== mode) switches += 1;
    if (switches > 1) return [];
    mode = script;
    grouped[script].push(...pending, line);
    pending = [];
  }
    if (mode) grouped[mode].push(...pending);
    else if (grouped.ro.length === 0 && grouped.hu.length === 0) return pending;
    if (locale === "ro" && grouped.ro.length === 0 && switches === 0 && cleaned.every((line) => !line.includes(" / "))) return [...cleaned];
    return grouped[locale];
  }

function textScript(value: string): "ro" | "hu" | "neutral" | "mixed" {
  const ro = value.match(/[ăâîșşțţĂÂÎȘŞȚŢ]/gu)?.length ?? 0;
  const hu = value.match(/[áéíóöőúüűÁÉÍÓÖŐÚÜŰ]/gu)?.length ?? 0;
  if (ro && hu) {
    if (ro >= hu * 2) return "ro";
    if (hu >= ro * 2) return "hu";
    return "mixed";
  }
  if (ro) return "ro";
  if (hu) return "hu";
  return "neutral";
}

function separatedPair(left: string, right: string): boolean {
  const leftScript = textScript(left.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, ""));
  const rightScript = textScript(right.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, ""));
  return leftScript !== "hu" && leftScript !== "mixed" && rightScript === "hu";
}

export function sourceLines(field: LocalizedText | null | undefined): string[] {
  if (!field) return [];
  if (field.lines && field.lines.length > 0) return field.lines;
  if (field.original) return field.original.split("\n");
  return [];
}

export type MenuSelection = {
  locale: BrandLocale;
  text: string;
  sectionId: string | null;
  sectionIds?: readonly string[] | null;
};

export type VisibleGroup = CatalogGroup & {
  subcategories: Array<CatalogSection & { products: CatalogProduct[] }>;
};

function fold(value: string) {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

function haystack(product: CatalogProduct, section: CatalogSection, group: CatalogGroup) {
  const parts = [
    product.id,
    product.name.original,
    ...(product.name.lines ?? []),
    product.name.ro,
    product.name.en,
    product.name.hu,
    product.name.it,
    product.description.original,
    product.ingredients?.original,
    ...(product.ingredients?.lines ?? []),
    product.quantity?.original,
    product.quantity?.sourceLine,
    product.allergens?.original,
    ...(product.allergens?.codes ?? []),
    product.alcoholByVolume?.original,
    section.name.original,
    group.name.original,
  ];
  return fold(parts.filter((part): part is string => Boolean(part)).join("\n"));
}

export function selectMenu(catalog: RestaurantCatalog, selection: MenuSelection): VisibleGroup[] {
  const needle = fold(selection.text.trim());

  return catalog.categories
    .map((group) => ({
      ...group,
      subcategories: group.subcategories
        .filter((section) => !selection.sectionIds || selection.sectionIds.includes(section.id))
        .filter((section) => !selection.sectionId || section.id === selection.sectionId)
        .map((section) => ({
          ...section,
          products: section.products.filter(
            (product) => !needle || haystack(product, section, group).includes(needle),
          ),
        }))
        .filter((section) => section.products.length > 0),
    }))
    .filter((group) => group.subcategories.length > 0);
}

export function countProducts(groups: VisibleGroup[]) {
  return groups.reduce(
    (total, group) =>
      total + group.subcategories.reduce((sectionTotal, section) => sectionTotal + section.products.length, 0),
    0,
  );
}

export function allergenLegend(catalog: RestaurantCatalog) {
  return catalog.references.find((reference) => reference.kind === "allergen-legend") ?? null;
}
