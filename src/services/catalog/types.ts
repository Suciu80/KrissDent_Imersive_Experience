import type { BrandLocale } from "@/configuration/brand";

export type LocalizedText = {
  original: string | null;
  lines?: string[] | null;
  ro: string | null;
  en: string | null;
  hu: string | null;
  it: string | null;
  sourceUrl?: string;
  sourceLanguage?: string;
};

export type CatalogAsset = {
  id: string;
  src: string;
  sourcePage?: number | null;
  role?: string | null;
  alt?: LocalizedText | null;
};

export type CatalogPrice = {
  amount: number | null;
  currency: string | null;
  original: string | null;
};

export type CatalogQuantity = {
  label: string | null;
  sourceLine?: string | null;
  original: string;
  components: Array<{
    original: string;
    amount: number | null;
    unit: string | null;
    item: string | null;
  }> | null;
  parseStatus?: string;
};

export type CatalogProduct = {
  id: string;
  type: "food" | "beverage";
  sortOrder: number;
  catalogOrder: number;
  sourcePages: number[];
  name: LocalizedText;
  description: LocalizedText;
  ingredients: (LocalizedText & { label: string | null }) | null;
  quantity: CatalogQuantity | null;
  price: CatalogPrice;
  alcoholByVolume: { original: string; value: number | null } | null;
  allergens: { codes: string[]; original: string; legendId: string } | null;
  nutrition: object | null;
  additives: object | null;
  images: CatalogAsset[];
  videos: CatalogAsset[];
  review: { required: boolean; reasons: string[] };
};

export type CatalogSection = {
  id: string;
  kind: "section";
  type: "food" | "beverage";
  sortOrder: number;
  sourcePages: number[];
  name: LocalizedText;
  products: CatalogProduct[];
};

export type CatalogGroup = {
  id: string;
  kind: "group";
  type: "food" | "beverage" | "reference";
  sortOrder: number;
  sourcePages: number[];
  name: LocalizedText;
  subcategories: CatalogSection[];
};

export type AllergenLegendEntry = LocalizedText & {
  code: string | null;
  sourcePages: number[];
};

export type RestaurantCatalog = {
  schemaVersion: string;
  clientId: string;
  locales: BrandLocale[];
  translationStatus: string;
  categories: CatalogGroup[];
  references: Array<{
    id: string;
    kind: string;
    sourcePages: number[];
    name: LocalizedText;
    entries: AllergenLegendEntry[];
  }>;
};

export type CatalogRepository = {
  loadMenu(): RestaurantCatalog;
};
