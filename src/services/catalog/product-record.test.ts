import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  applyLanguagePortions,
  bilingualPortions,
  imageKind,
  maxProductImageBytes,
  mergeAllergens,
  mergeImages,
  mergeLocalized,
  overlayCatalogProducts,
  planAvailabilityChange,
  planFieldTranslation,
  planProductImageRemoval,
  planProductImageReplacement,
  productImageLocation,
  productPhotoDeleteTarget,
  productPhotoLabels,
  proposedLocales,
  readEditorial,
  romanianIsVerified,
  singleProductImageSrc,
  validateProductImage,
  writeEditorial,
} from "./product-record";
import type { RestaurantCatalog } from "./types";

const text = {
  original: "Salată",
  lines: ["Salată"],
  ro: "Salată",
  en: "Eggplant salad",
  hu: "Padlizsán",
  it: null,
};

const catalog = {
  schemaVersion: "1.0.0",
  clientId: "csikisor",
  locales: ["ro", "en", "hu", "it"],
  translationStatus: "original",
  references: [],
  categories: [
    {
      id: "group",
      kind: "group",
      type: "food",
      sortOrder: 1,
      sourcePages: [],
      name: { original: "MENIU", ro: null, en: null, hu: null, it: null },
      subcategories: [
        {
          id: "section-a",
          kind: "section",
          type: "food",
          sortOrder: 1,
          sourcePages: [],
          name: { original: "Gustări", ro: null, en: null, hu: null, it: null },
          products: [
            {
              id: "csikisor.prd.001",
              type: "food",
              sortOrder: 1,
              catalogOrder: 1,
              sourcePages: [1],
              name: text,
              description: { original: null, lines: null, ro: null, en: "Approved", hu: null, it: null },
              ingredients: null,
              quantity: null,
              price: { amount: null, currency: "Lei", original: "Lei" },
              alcoholByVolume: null,
              allergens: { codes: ["A"], original: "(A)", legendId: "csikisor.ref.allergens" },
              nutrition: null,
              additives: null,
              images: [{ id: "beer", src: "/images/beers/csiki.png" }],
              videos: [],
              review: { required: false, reasons: [] },
            },
            {
              id: "csikisor.prd.002",
              type: "food",
              sortOrder: 2,
              catalogOrder: 2,
              sourcePages: [1],
              name: { ...text, original: "Second" },
              description: { original: null, lines: null, ro: null, en: null, hu: null, it: null },
              ingredients: null,
              quantity: null,
              price: { amount: 12, currency: "Lei", original: "Lei" },
              alcoholByVolume: null,
              allergens: null,
              nutrition: null,
              additives: null,
              images: [],
              videos: [],
              review: { required: false, reasons: [] },
            },
          ],
        },
      ],
    },
  ],
} as RestaurantCatalog;

describe("product records", () => {
  it("separates a bilingual name before choosing translation targets", () => {
    const plan = planFieldTranslation({
      original: "Ciorbă de legume / Zöldségleves",
      lines: null,
      ro: null,
      en: null,
      hu: null,
      it: null,
    });
    assert.equal(plan.review, false);
    assert.equal(plan.romanian, "Ciorbă de legume");
    assert.equal(plan.printedHungarian, "Zöldségleves");
    assert.deepEqual(plan.targets, ["en", "it"]);
    assert.deepEqual(proposedLocales(plan, { en: "Vegetable soup", it: "Zuppa di verdure" }), {
      en: "Vegetable soup",
      hu: "Zöldségleves",
      it: "Zuppa di verdure",
    });
  });

  it("leaves an unsafe bilingual name for manual review", () => {
    const plan = planFieldTranslation({
      original: "Ceai / Tea",
      lines: null,
      ro: null,
      en: null,
      hu: null,
      it: null,
    });
    assert.equal(plan.review, true);
    assert.equal(plan.source, "");
    assert.deepEqual(plan.targets, []);
  });

  it("keeps an approved translation when the edit is empty", () => {
    const next = mergeLocalized(text, { en: "  ", ro: "Salată de vinete" });
    assert.equal(next.en, "Eggplant salad");
    assert.equal(next.ro, "Salată de vinete");
    assert.equal(next.hu, "Padlizsán");
  });

  it("keeps allergen codes when the field is left blank", () => {
    const existing = { codes: ["A"], original: "(A)", legendId: "csikisor.ref.allergens" };
    assert.equal(mergeAllergens(existing, "   "), existing);
    assert.deepEqual(mergeAllergens(existing, "a, c")?.codes, ["A", "C"]);
  });

  it("records availability without dropping the printed pages", () => {
    const editorial = writeEditorial({ ...readEditorial([1, 4]), available: false, archivedAt: null, managed: false });
    assert.deepEqual(editorial.pages, [1, 4]);
    assert.equal(editorial.available, false);
    assert.equal(editorial.managed, true);
    assert.equal(readEditorial(editorial).managed, true);
  });

  it("keeps an archived product out of the quick availability toggle", () => {
    const archived = { pages: [2], available: false, archivedAt: "2026-11-12T00:00:00.000Z", managed: true };
    assert.equal(planAvailabilityChange(archived, true).ok, false);
    assert.equal(planAvailabilityChange(archived, false).ok, false);
    assert.equal(archived.available, false);
    assert.equal(archived.archivedAt, "2026-11-12T00:00:00.000Z");
  });

  it("hides a product while it is temporarily unavailable and restores its price, image and category", () => {
    const base = {
      catalogProductId: "csikisor.prd.002",
      type: "food" as const,
      sortOrder: 2,
      catalogOrder: 2,
      sectionId: "section-a",
      name: { ...text, original: "Second" },
      description: { original: null, lines: null, ro: null, en: null, hu: null, it: null },
      quantity: null,
      allergens: null,
      images: [{ id: "photo", src: "/images/tea.jpeg" }],
      available: true,
      archivedAt: null,
    };
    const editorial = readEditorial({ pages: [10], available: true, archivedAt: null, managed: false });
    const hiddenPlan = planAvailabilityChange(editorial, false);
    assert.equal(hiddenPlan.ok && hiddenPlan.changed, true);
    const hidden = overlayCatalogProducts(catalog, [{ ...base, available: false }]);
    const hiddenIds = hidden.categories.flatMap((group) => group.subcategories.flatMap((section) => section.products.map((product) => product.id)));
    assert.equal(hiddenIds.includes("csikisor.prd.002"), false);
    const restoredPlan = planAvailabilityChange(hiddenPlan.ok ? hiddenPlan.editorial : editorial, true);
    assert.equal(restoredPlan.ok && restoredPlan.editorial.available, true);
    assert.deepEqual(restoredPlan.ok ? restoredPlan.editorial.pages : [], [10]);
    assert.equal(restoredPlan.ok ? restoredPlan.editorial.archivedAt : "changed", null);
    const restored = overlayCatalogProducts(catalog, [base]);
    const product = restored.categories[0]?.subcategories.find((section) => section.id === "section-a")?.products.find((item) => item.id === "csikisor.prd.002");
    assert.equal(product?.name.original, "Second");
    assert.equal(product?.price.amount, 12);
    assert.equal(product?.images[0]?.src, "/images/tea.jpeg");
  });

  it("accepts jpeg, png and webp bytes and rejects other files", () => {
    assert.equal(imageKind(Uint8Array.from([0xff, 0xd8, 0xff, 0x00])), "jpg");
    assert.equal(imageKind(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), "png");
    const webp = new Uint8Array(12);
    webp.set([0x52, 0x49, 0x46, 0x46], 0);
    webp.set([0x57, 0x45, 0x42, 0x50], 8);
    assert.equal(validateProductImage(webp).ok, true);
    assert.equal(validateProductImage(Uint8Array.from([0x3c, 0x73, 0x76, 0x67])).ok, false);
    const oversized = new Uint8Array(maxProductImageBytes + 1);
    oversized[0] = 0xff;
    oversized[1] = 0xd8;
    oversized[2] = 0xff;
    assert.equal(validateProductImage(oversized).ok, false);
  });

  it("keeps approved translations when a bilingual name can be separated", () => {
    const original = "Salată de vinete cu pâine de casă transilvăneană / Padlizsánkrém erdélyi házi kenyérrel";
    const portions = bilingualPortions(original);
    assert.equal(portions?.romanian, "Salată de vinete cu pâine de casă transilvăneană");
    assert.equal(portions?.hungarian, "Padlizsánkrém erdélyi házi kenyérrel");
    assert.equal(bilingualPortions("Ceai / Tea"), null);
    assert.equal(bilingualPortions("Hamburger Tiltott / Tiltott Hamburger"), null);
    assert.equal(bilingualPortions("Papanași / Papanași – erdélyi túrós fánk lekvárral és tejföllel"), null);
    assert.equal(bilingualPortions("6% alcool (V/V), băutură/bere"), null);
    const existing = {
      original,
      lines: null,
      ro: null,
      en: "Approved English",
      hu: "Approved Hungarian",
      it: "Approved Italian",
    };
    const next = applyLanguagePortions(existing, portions ?? { romanian: "", hungarian: "" });
    assert.equal(next?.ro, portions?.romanian);
    assert.equal(next?.hu, "Approved Hungarian");
    assert.equal(next?.en, "Approved English");
    assert.equal(next?.it, "Approved Italian");
    assert.equal(next?.original, original);
    assert.equal(romanianIsVerified({ ...existing, ro: original }), false);
  });

  it("overlays text and new photos without changing the price or the beer image", () => {
    const priced = overlayCatalogProducts(catalog, [
      {
        catalogProductId: "csikisor.prd.001",
        type: "food",
        sortOrder: 3,
        catalogOrder: 3,
        sectionId: "section-a",
        name: { ...text, ro: "Nume nou" },
        description: { original: null, lines: null, ro: null, en: "Approved", hu: null, it: null },
        quantity: null,
        allergens: { codes: ["A"], original: "(A)", legendId: "csikisor.ref.allergens" },
        images: [{ id: "added", src: "/media/csikisor/products/csikisor.prd.001/new.jpg" }],
        available: true,
        archivedAt: null,
      },
    ]);
    const product = priced.categories[0]?.subcategories[0]?.products.find((item) => item.id === "csikisor.prd.001");
    assert.equal(product?.name.ro, "Nume nou");
    assert.equal(product?.price.amount, null);
    assert.deepEqual(
      product?.images.map((image) => image.src),
      ["/images/beers/csiki.png", "/media/csikisor/products/csikisor.prd.001/new.jpg"],
    );
    assert.equal(product?.sourcePages.join(","), "1");
    assert.equal(mergeImages(product?.images ?? [], product?.images ?? []).length, product?.images.length);
  });

  it("hides archived and unavailable products and keeps an administrator price", () => {
    const priced = overlayCatalogProducts(catalog, [
      {
        catalogProductId: "csikisor.prd.002",
        type: "food",
        sortOrder: 2,
        catalogOrder: 2,
        sectionId: "section-a",
        name: text,
        description: { original: null, lines: null, ro: null, en: null, hu: null, it: null },
        quantity: null,
        allergens: null,
        images: [],
        available: false,
        archivedAt: null,
      },
    ]);
    const ids = priced.categories.flatMap((group) => group.subcategories.flatMap((section) => section.products.map((product) => product.id)));
    assert.equal(ids.includes("csikisor.prd.002"), false);
    const remaining = priced.categories[0]?.subcategories[0]?.products.find((product) => product.id === "csikisor.prd.001");
    assert.equal(remaining?.price.currency, "Lei");
  });

  it("keeps one saved product photograph and deletes only the previous managed file", () => {
    const next = { id: "b", src: "/media/csikisor/products/csikisor.prd.001/bbbbbbbbbbbbbbbb.webp" };
    const plan = planProductImageReplacement(
      [
        { id: "catalog", src: "/images/beers/csiki.png" },
        { id: "a", src: "/media/csikisor/products/csikisor.prd.001/aaaaaaaaaaaaaaaa.webp" },
      ],
      next,
    );
    assert.deepEqual(plan.images.map((image) => image.src), [next.src]);
    assert.deepEqual(plan.deleteFiles, ["/media/csikisor/products/csikisor.prd.001/aaaaaaaaaaaaaaaa.webp"]);
    assert.equal(productImageLocation("/images/beers/csiki.png", "csikisor", "csikisor.prd.001"), null);
    assert.deepEqual(productImageLocation(plan.deleteFiles[0] ?? "", "csikisor", "csikisor.prd.001"), {
      directory: ["media", "csikisor", "products", "csikisor.prd.001"],
      filename: "aaaaaaaaaaaaaaaa.webp",
    });
    assert.equal(singleProductImageSrc(["/images/beers/csiki.png", next.src]), next.src);
    assert.equal(singleProductImageSrc([]), null);
  });

  it("removes a saved product photograph only after confirmation", () => {
    const existing = [{ id: "a", src: "/media/csikisor/products/csikisor.prd.001/aaaaaaaaaaaaaaaa.webp" }];
    assert.equal(planProductImageRemoval(existing, "").ok, false);
    const cleared = planProductImageRemoval(existing, "yes");
    assert.equal(cleared.ok, true);
    if (!cleared.ok) return;
    assert.deepEqual(cleared.images, []);
    assert.deepEqual(cleared.deleteFiles, [existing[0]?.src]);
    assert.equal(productPhotoLabels({ hasUnsavedPreview: false, hasSavedImage: false }).primary, "Adaugă fotografia");
    assert.equal(productPhotoLabels({ hasUnsavedPreview: false, hasSavedImage: false }).delete, null);
    assert.equal(productPhotoLabels({ hasUnsavedPreview: true, hasSavedImage: true }).primary, "Schimbă fotografia");
    assert.equal(productPhotoDeleteTarget({ hasUnsavedPreview: true, hasSavedImage: true }), "preview");
    assert.equal(productPhotoDeleteTarget({ hasUnsavedPreview: false, hasSavedImage: true }), "saved");
  });
});
