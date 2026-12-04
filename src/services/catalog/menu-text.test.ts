import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { allergenLegend, linesForLocale, menuLanguageLines, menuLanguageQuantity, menuLanguageText, phraseForLocale } from "./menu-text";
import type { RestaurantCatalog } from "./types";

const romanianMarks = /[ăâîșşțţĂÂÎȘŞȚŢ]/;
const hungarianMarks = /[áéíóöőúüűÁÉÍÓÖŐÚÜŰ]/;
const catalog = JSON.parse(readFileSync("data/catalog/csikisor.menu.json", "utf8")) as RestaurantCatalog;

function opposite(locale: "ro" | "en" | "hu" | "it", value: string): boolean {
  if (locale === "en" || locale === "it") return romanianMarks.test(value) || hungarianMarks.test(value) || value.includes(" / ");
  if (locale === "ro") return value.split("\n").some((line) => hungarianMarks.test(line) && !romanianMarks.test(line));
  return value.split("\n").some((line) => {
    const ro = line.match(/[ăâîșşțţĂÂÎȘŞȚŢ]/gu)?.length ?? 0;
    const hu = line.match(/[áéíóöőúüűÁÉÍÓÖŐÚÜŰ]/gu)?.length ?? 0;
    return ro > 0 && hu < ro * 2;
  });
}

describe("menu language text", () => {
  it("keeps an approved translation and does not substitute another language", () => {
    const field = {
      original: "Salată de vinete / Padlizsánkrém",
      lines: ["Salată de vinete / Padlizsánkrém"],
      ro: "Salată de vinete",
      en: "Approved English",
      hu: null,
      it: null,
    };
    assert.equal(menuLanguageText(field, "ro"), "Salată de vinete");
    assert.equal(menuLanguageText(field, "en"), "Approved English");
    assert.equal(menuLanguageText(field, "hu"), "Padlizsánkrém");
    assert.equal(menuLanguageText(field, "it"), null);
    assert.equal(field.original, "Salată de vinete / Padlizsánkrém");
    assert.equal(menuLanguageText({ ...field, en: null, ro: null, original: "Hamburger Tilttot", lines: ["Hamburger Tilttot"] }, "en"), "Hamburger Tilttot");
    assert.equal(menuLanguageText({ ...field, en: null, ro: "Ceapă", original: "Ceapă", lines: ["Ceapă"] }, "en"), null);
  });

  it("separates a printed quantity and allergen title without mixing the other language", () => {
    const quantity = "Gramaj / Mennyiség: (120 g vinete / padlizsánkrém, 100 g pâine / kenyér)";
    assert.equal(phraseForLocale(quantity, "ro"), "Gramaj: (120 g vinete, 100 g pâine)");
    assert.equal(phraseForLocale(quantity, "hu"), "Mennyiség: (120 g padlizsánkrém, 100 g kenyér)");
    assert.equal(phraseForLocale(quantity, "en"), null);
    assert.equal(phraseForLocale(quantity, "it"), null);
    assert.equal(phraseForLocale("Gramaj / Mennyiség: (350 ml)", "ro"), "Gramaj: (350 ml)");
    assert.equal(phraseForLocale("Gramaj / Mennyiség: (350 ml)", "hu"), "Mennyiség: (350 ml)");
    assert.equal(phraseForLocale("Gramaj / Mennyiség:(230 g, 200 g garnitură / köret)", "ro"), "Gramaj: (230 g, 200 g garnitură)");
    assert.equal(phraseForLocale("Gramaj / Mennyiség:(230 g, 200 g garnitură / köret)", "hu"), "Mennyiség: (230 g, 200 g köret)");
    assert.equal(phraseForLocale("Gramaj / Mennyiség: (450 g, 200 g mămăligă / puliszka)", "ro"), null);
    assert.equal(menuLanguageText({ original: "Csíki Original 6% (400 ml)", lines: ["Csíki Original 6% (400 ml)"], ro: null, en: "Csíki Original 6% (400 ml)", hu: "Csíki Eredeti 6% (400 ml)", it: null }, "ro"), "Csíki Original 6% (400 ml)");
    assert.equal(menuLanguageText({ original: "Várda amară 34% (40 ml)", lines: ["Várda amară 34% (40 ml)"], ro: null, en: null, hu: null, it: null }, "ro"), "Várda amară 34% (40 ml)");
    assert.equal(menuLanguageText({ original: "Várda amară 34% (40 ml)", lines: ["Várda amară 34% (40 ml)"], ro: null, en: null, hu: null, it: null }, "en"), null);
    assert.equal(linesForLocale(["- rasol de vită / pulpă de vită, ceapă", "făină albă", "- marhalábszár / marhacomb, hagyma", "vaj"], "ro").length, 2);
    assert.equal(phraseForLocale("LISTA ALERGENILOR / ALLERGÉNEK LISTÁJA", "ro"), "LISTA ALERGENILOR");
    assert.equal(phraseForLocale("LISTA ALERGENILOR / ALLERGÉNEK LISTÁJA", "hu"), "ALLERGÉNEK LISTÁJA");
    assert.equal(phraseForLocale("Hamburger Tiltott / Tiltott Hamburger", "ro"), null);
  });

  it("reads only one language from printed ingredient and allergen lines", () => {
    const ingredients = [
      "- ceapă, vinete congelate, maioneză, ceapă verde, sare, zahăr, pâine, ulei, piper",
      "- hagyma, fagyasztott padlizsán, majonéz, újhagyma, só, cukor, kenyér, olaj, bors",
    ];
    assert.deepEqual(linesForLocale(ingredients, "ro"), [ingredients[0]]);
    assert.deepEqual(linesForLocale(ingredients, "hu"), [ingredients[1]]);
    assert.deepEqual(linesForLocale(ingredients, "en"), []);
    const allergen = [
      "Cereale care conțin gluten (Grâu, secară, orz, ovăz, grâu alac, kamut sau versiunile lor hibride)",
      "și produsele obținute din acestea",
      "Glutént tartalmazó gabonaféle (Búza, Rozs, Árpa, Zab, Tönköly, Kamutbúza vagy ezek hibrid változata)",
      "és a belőle készült termékek",
    ];
    assert.deepEqual(linesForLocale(allergen, "ro"), allergen.slice(0, 2));
    assert.deepEqual(linesForLocale(allergen, "hu"), allergen.slice(2));
    assert.deepEqual(linesForLocale(allergen, "it"), []);
  });

  it("shows the imported menu in only the selected language", () => {
    const products = catalog.categories.flatMap((group) => group.subcategories.flatMap((section) => section.products));
    assert.equal(products.length, 87);
    assert.equal(catalog.categories.flatMap((group) => [group, ...group.subcategories]).length, 21);
    const legend = allergenLegend(catalog);
    assert.ok(legend);
    for (const locale of ["ro", "en", "hu", "it"] as const) {
      const title: string = menuLanguageText(legend.name, locale) ?? "";
      if (title) assert.equal(opposite(locale, title), false, title);
      for (const entry of legend.entries) {
        const text = menuLanguageLines(entry, locale).join("\n");
        if (text) assert.equal(opposite(locale, text), false, `${entry.code} ${locale}`);
        if (locale === "ro" || locale === "hu") assert.match(text, /\S/);
        else assert.equal(text, "");
      }
      for (const product of products) {
        for (const text of [
          menuLanguageText(product.ingredients, locale),
          menuLanguageQuantity(product.quantity, locale),
          menuLanguageText(product.description, locale),
          product.alcoholByVolume ? phraseForLocale(product.alcoholByVolume.original, locale) : null,
        ]) {
          if (text) assert.equal(opposite(locale, text), false, `${product.id} ${locale} ${text}`);
        }
      }
    }
  });
});
