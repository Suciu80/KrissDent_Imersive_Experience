import type { PrizeKind } from "@/services/lucky-wheel/wheel-rules";

export const prizeImageMaxBytes = 5 * 1024 * 1024;

const locales = ["ro", "en", "hu", "it"] as const;

export type WheelText = {
  ro: string;
  en: string;
  hu: string;
  it: string;
};

export type PublicWheelSegment = {
  id: string;
  kind: PrizeKind;
  labels: WheelText;
  description: WheelText;
  venueNote: WheelText;
  redemptionTerms: WheelText;
};

export type WheelFaceKind = "grand" | "ordinary" | "none";

export type WheelFace = {
  id: string;
  kind: WheelFaceKind;
  lines: readonly string[];
};

/** Shown until an administrator replaces the grand-prize conditions. */
export const defaultGrandRedemption: WheelText = {
  ro: "Voucher de consumație în valoare de 100 lei, utilizabil la Berăria Csikisor București. Nu se acordă contravaloarea în numerar.",
  en: "A 100-lei consumption voucher, usable at Berăria Csikisor București. The cash value is not paid out.",
  hu: "100 lejes fogyasztási utalvány, a bukaresti Berăria Csikisorban használható. Készpénzre nem váltható.",
  it: "Voucher di consumo del valore di 100 lei, utilizzabile alla Berăria Csikisor București. Non viene corrisposto il controvalore in contanti.",
};

export function grandWheelLines(name: string): [string, string] {
  const compact = name.replace(/\s+/g, " ").trim();
  const amount = compact.match(/(\d+)\s*lei/i);
  const value = amount ? `${amount[1]} LEI` : "100 LEI";
  const heading = compact
    .replace(/(\d+)\s*lei/i, "")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
  return [heading && heading !== "LEI" ? heading : "VOUCHER", value];
}

export function ordinaryWheelLines(name: string): string[] {
  const words = name.trim().toUpperCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return ["PREMIU"];
  if (words.length === 1) return [words[0]];
  return [words[0], words.slice(1).join(" ")];
}

export function wheelFaces(
  prizes: readonly { id: string; kind: PrizeKind; name: string }[],
  missLabel = "",
): WheelFace[] {
  if (prizes.length === 0) return [];
  const miss = missLabel.trim() ? ordinaryWheelLines(missLabel) : [];
  const faces: WheelFace[] = [];
  for (const prize of prizes) {
    faces.push(
      prize.kind === "grand"
        ? { id: prize.id, kind: "grand", lines: grandWheelLines(prize.name) }
        : { id: prize.id, kind: "ordinary", lines: ordinaryWheelLines(prize.name) },
    );
    if (miss.length > 0) faces.push({ id: `${prize.id}-again`, kind: "none", lines: miss });
  }
  return faces;
}

export type WheelPrizeView = {
  id: string;
  kind: PrizeKind;
  name: WheelText;
  description: WheelText;
  venueNote: WheelText;
  redemptionTerms: WheelText;
  quantity: number;
  weight: number;
  validFrom: string;
  validUntil: string;
  active: boolean;
  sortOrder: number;
  imageSrc: string | null;
  imageWidth: number | null;
  imageHeight: number | null;
};

export type PrizeDraft = {
  kind: PrizeKind;
  name: WheelText;
  description: WheelText;
  venueNote: WheelText;
  redemptionTerms: WheelText;
  quantity: number;
  weight: number;
  validFrom: string | null;
  validUntil: string | null;
  active: boolean;
  sortOrder: number;
};

export function planPrizeText(
  input: { ro?: string; en?: string; hu?: string; it?: string },
  maxLength: number,
): { ok: true; text: WheelText } | { ok: false; reason: "text" } {
  const text: WheelText = { ro: "", en: "", hu: "", it: "" };
  for (const locale of locales) {
    const value = (input[locale] ?? "").trim();
    if (value.length > maxLength || /[\u0000-\u001f]/.test(value)) {
      return { ok: false, reason: "text" };
    }
    text[locale] = value;
  }
  if (text.ro.length < 1) return { ok: false, reason: "text" };
  return { ok: true, text };
}

export function planPrizeDraft(input: {
  kind: string;
  name: { ro?: string; en?: string; hu?: string; it?: string };
  description: { ro?: string; en?: string; hu?: string; it?: string };
  venueNote?: { ro?: string; en?: string; hu?: string; it?: string };
  redemptionTerms?: { ro?: string; en?: string; hu?: string; it?: string };
  quantity: string;
  weight: string;
  validFrom: string;
  validUntil: string;
  active: boolean;
  sortOrder: string;
}): { ok: true; prize: PrizeDraft } | { ok: false; reason: "kind" | "text" | "quantity" | "weight" | "date" | "order" } {
  if (input.kind !== "ordinary" && input.kind !== "grand") return { ok: false, reason: "kind" };
  const name = planPrizeText(input.name, 80);
  if (!name.ok) return { ok: false, reason: "text" };
  const description = planOptionalText(input.description, 800);
  if (!description.ok) return { ok: false, reason: "text" };
  const venueNote = planOptionalText(input.venueNote ?? {}, 200);
  if (!venueNote.ok) return { ok: false, reason: "text" };
  const redemptionTerms = planOptionalText(input.redemptionTerms ?? {}, 800);
  if (!redemptionTerms.ok) return { ok: false, reason: "text" };
  const quantity = planBoundedInteger(input.quantity, 0, 100000);
  if (quantity === null) return { ok: false, reason: "quantity" };
  const weight = input.kind === "grand" ? 0 : planBoundedInteger(input.weight, 1, 100);
  if (weight === null) return { ok: false, reason: "weight" };
  const validFrom = planCalendarDate(input.validFrom);
  const validUntil = planCalendarDate(input.validUntil);
  if (!validFrom.ok || !validUntil.ok) return { ok: false, reason: "date" };
  if (validFrom.date && validUntil.date && validFrom.date > validUntil.date) return { ok: false, reason: "date" };
  const sortOrder = planBoundedInteger(input.sortOrder, 0, 999);
  if (sortOrder === null) return { ok: false, reason: "order" };
  return {
    ok: true,
    prize: {
      kind: input.kind,
      name: name.text,
      description: description.text,
      venueNote: venueNote.text,
      redemptionTerms: redemptionTerms.text,
      quantity,
      weight,
      validFrom: validFrom.date,
      validUntil: validUntil.date,
      active: input.active,
      sortOrder,
    },
  };
}

export function planPrizeArchive(confirm: string): { ok: true } | { ok: false; reason: "confirm" } {
  return confirm === "yes" ? { ok: true } : { ok: false, reason: "confirm" };
}

export function planPrizeImageRemoval(confirm: string): { ok: true } | { ok: false; reason: "confirm" } {
  return confirm === "yes" ? { ok: true } : { ok: false, reason: "confirm" };
}

export function prizeImageChoiceError(file: { size: number; type: string }): string | null {
  const type = file.type.trim().toLowerCase();
  if (type && type !== "image/jpeg" && type !== "image/png" && type !== "image/webp") {
    return "Încarcă o imagine JPEG, PNG sau WebP de cel mult 5 MB.";
  }
  if (file.size <= 0 || file.size > prizeImageMaxBytes) {
    return "Încarcă o imagine JPEG, PNG sau WebP de cel mult 5 MB.";
  }
  return null;
}

export function prizeImageControls(input: { hasUnsavedPreview: boolean; hasSavedImage: boolean }): {
  primary: "Adaugă imagine" | "Schimbă imaginea";
  remove: "Șterge imaginea" | null;
} {
  if (!input.hasUnsavedPreview && !input.hasSavedImage) {
    return { primary: "Adaugă imagine", remove: null };
  }
  return { primary: "Schimbă imaginea", remove: "Șterge imaginea" };
}

export function prizeImagePath(venueSlug: string, prizeId: string, imageId: string): string | null {
  if (!isSlug(venueSlug) || !isPrizeId(prizeId) || !/^[a-f0-9]{16}$/i.test(imageId)) return null;
  return `/media/${venueSlug}/lucky-wheel/${prizeId}/${imageId}.webp`;
}

export function isPrizeImagePath(src: string, venueSlug: string, prizeId: string): boolean {
  if (!isSlug(venueSlug) || !isPrizeId(prizeId)) return false;
  const pattern = new RegExp(`^/media/${escapeRegExp(venueSlug)}/lucky-wheel/${escapeRegExp(prizeId)}/[a-f0-9]{16}\\.webp$`, "i");
  return pattern.test(src);
}

export function prizeImageLocation(
  src: string,
  venueSlug: string,
  prizeId: string,
): { directory: string[]; filename: string } | null {
  if (!isPrizeImagePath(src, venueSlug, prizeId)) return null;
  return { directory: ["media", venueSlug, "lucky-wheel", prizeId], filename: src.slice(src.lastIndexOf("/") + 1) };
}

export function calendarDate(value: Date | null): string {
  if (!value) return "";
  return value.toISOString().slice(0, 10);
}

export function readWheelText(value: unknown): WheelText {
  const record = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const text = (key: string) => (typeof record[key] === "string" ? record[key].trim() : "");
  return { ro: text("ro"), en: text("en"), hu: text("hu"), it: text("it") };
}

function planOptionalText(
  input: { ro?: string; en?: string; hu?: string; it?: string },
  maxLength: number,
): { ok: true; text: WheelText } | { ok: false; reason: "text" } {
  const text: WheelText = { ro: "", en: "", hu: "", it: "" };
  for (const locale of locales) {
    const value = (input[locale] ?? "").trim();
    if (value.length > maxLength || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value)) return { ok: false, reason: "text" };
    text[locale] = value;
  }
  if (!text.ro && (text.en || text.hu || text.it)) return { ok: false, reason: "text" };
  return { ok: true, text };
}

function planBoundedInteger(value: string, min: number, max: number): number | null {
  const trimmed = value.trim();
  if (!/^\d{1,6}$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) return null;
  return parsed;
}

function planCalendarDate(value: string): { ok: true; date: string | null } | { ok: false } {
  const trimmed = value.trim();
  if (!trimmed) return { ok: true, date: null };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return { ok: false };
  const parsed = new Date(`${trimmed}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== trimmed) return { ok: false };
  return { ok: true, date: trimmed };
}

function isSlug(value: string): boolean {
  return /^[a-z0-9-]{1,80}$/.test(value);
}

function isPrizeId(value: string): boolean {
  return /^[a-z0-9]{20,32}$/i.test(value);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
