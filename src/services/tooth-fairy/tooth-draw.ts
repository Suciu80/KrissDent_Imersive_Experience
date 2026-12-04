/**
 * "Gura Zânei Măseluță" / "Tooth Fairy's Mouth": pure rules, no database and no framework.
 * The server action in `src/app/(public)/tooth-action.ts` applies them inside one transaction.
 *
 * - One attempt per day for each email address or phone number (`dayKey` + `contactKey`).
 * - The client never supplies the result. Only the tooth index it tapped is accepted.
 * - Prizes come from the `WheelPrize` rows an administrator edits (quantity, weight, active window).
 * - The overall win chance is `DEFAULT_WIN_BPS` unless the admin saved one (`ToothSetting`, see `parseWinPercent`).
 */
import { createHash } from "node:crypto";

export const PROBABILITY_SCALE = 10_000;
/** 30% of attempts win something. 3000 basis points. */
export const DEFAULT_WIN_BPS = 3000;
export const TOOTH_COUNT = 9;
export const CLAIM_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
export const CLINIC_TIME_ZONE = "Europe/Bucharest";

export type DrawPrize = {
  id: string;
  weight: number;
  quantity: number;
  active: boolean;
  inWindow: boolean;
};

export type DrawOutcome =
  | { result: "win"; prizeId: string }
  | { result: "miss"; reason: "no_prize" | "roll" | "exhausted" };

/**
 * `roll` is an integer in [0, PROBABILITY_SCALE). Win chance is `winBps / SCALE`, shared between the
 * active prizes by weight. A prize with no stock left keeps its slice as a miss; the slice is not
 * moved onto the other prizes (same rule as the Csiki wheel).
 */
export function drawOutcome(prizes: readonly DrawPrize[], roll: number, winBps: number = DEFAULT_WIN_BPS): DrawOutcome {
  if (!Number.isInteger(roll) || roll < 0 || roll >= PROBABILITY_SCALE) {
    throw new RangeError("roll must be an integer from 0 to 9999");
  }
  const pool = prizes.filter((prize) => prize.active && prize.inWindow && prize.weight > 0);
  if (pool.length === 0) return { result: "miss", reason: "no_prize" };
  const win = Math.min(PROBABILITY_SCALE, Math.max(0, Math.trunc(winBps)));
  if (roll >= win) return { result: "miss", reason: "roll" };
  const totalWeight = pool.reduce((sum, prize) => sum + prize.weight, 0);
  let point = Math.floor((roll * totalWeight) / win);
  for (const prize of pool) {
    if (point < prize.weight) {
      return prize.quantity > 0 ? { result: "win", prizeId: prize.id } : { result: "miss", reason: "exhausted" };
    }
    point -= prize.weight;
  }
  return { result: "miss", reason: "roll" };
}

/** True when at least one prize could be drawn today. Used to show "closed" before spending an attempt. */
export function hasDrawablePrize(prizes: readonly DrawPrize[]): boolean {
  return prizes.some((prize) => prize.active && prize.inWindow && prize.weight > 0);
}

export type NormalizedContact = { kind: "email" | "phone"; value: string };

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Emails are lower-cased. Romanian phone numbers become +40 so 0723… and +40723… count as one person. */
export function normalizeContact(raw: string): NormalizedContact | null {
  const text = raw.trim();
  if (!text || text.length > 254) return null;
  if (text.includes("@")) {
    const email = text.toLowerCase();
    return emailPattern.test(email) ? { kind: "email", value: email } : null;
  }
  const compact = text.replace(/[\s().-]/g, "");
  if (/^\+\d{8,15}$/.test(compact)) return { kind: "phone", value: compact };
  if (/^00\d{8,15}$/.test(compact)) return { kind: "phone", value: `+${compact.slice(2)}` };
  if (/^0\d{9}$/.test(compact)) return { kind: "phone", value: `+40${compact.slice(1)}` };
  if (/^40\d{9}$/.test(compact)) return { kind: "phone", value: `+${compact}` };
  return null;
}

/** Only this hash is stored. The raw email or phone number never reaches the database. */
export function contactKey(contact: NormalizedContact, pepper: string): string {
  if (pepper.length < 32) throw new Error("AUTH_SECRET must be at least 32 characters.");
  return createHash("sha256").update(pepper).update(`tooth:${contact.value}`).digest("hex");
}

/** Calendar day in the clinic's time zone, `YYYY-MM-DD`. */
export function dayKey(now: Date, timeZone: string = CLINIC_TIME_ZONE): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** Calendar month in the clinic's time zone, `YYYY-MM` (prefix of `dayKey`). */
export function monthKey(now: Date, timeZone: string = CLINIC_TIME_ZONE): string {
  return dayKey(now, timeZone).slice(0, 7);
}

/**
 * Effective stock for a prize. Grand prizes with a monthly cap become exhausted once that many
 * wins exist in the current Bucharest calendar month — their weight slice stays a miss.
 */
export function effectivePrizeQuantity(input: {
  kind: string;
  quantity: number;
  winsThisMonth: number;
  monthlyCap?: number;
}): number {
  if (input.quantity <= 0) return 0;
  if (input.kind === "grand") {
    const cap = input.monthlyCap ?? 1;
    if (input.winsThisMonth >= cap) return 0;
  }
  return input.quantity;
}

/** `KD-XXXX-XXXX` from 8 random bytes. The alphabet has 32 symbols, so every byte maps evenly. */
export function claimCodeFromBytes(bytes: Uint8Array): string {
  if (bytes.length < 8) throw new RangeError("8 random bytes are required");
  const symbols = Array.from(bytes.slice(0, 8), (byte) => CLAIM_ALPHABET[byte % CLAIM_ALPHABET.length]);
  return `KD-${symbols.slice(0, 4).join("")}-${symbols.slice(4).join("")}`;
}

export function readToothIndex(value: unknown): number | null {
  if (typeof value !== "string" || !/^\d{1,2}$/.test(value)) return null;
  const index = Number(value);
  return index >= 0 && index < TOOTH_COUNT ? index : null;
}

/** "30", "30%" or "12,5" → basis points (0–10000). Anything else, or outside 0–100, is rejected. */
export function parseWinPercent(raw: string): number | null {
  const text = raw.trim().replace("%", "").replace(",", ".").trim();
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(text)) return null;
  const percent = Number(text);
  if (!Number.isFinite(percent) || percent < 0 || percent > 100) return null;
  return Math.round(percent * 100);
}

export function formatWinPercent(bps: number): string {
  const percent = Math.min(PROBABILITY_SCALE, Math.max(0, Math.trunc(bps))) / 100;
  return Number.isInteger(percent) ? String(percent) : percent.toFixed(2).replace(/0$/, "");
}

/** Reception types the code however it is printed: "kd-ab12-cd34", "KDAB12CD34", "KD AB12 CD34" → "KD-AB12-CD34". */
export function normalizeClaimCode(raw: string): string | null {
  const compact = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!/^KD[A-Z0-9]{8}$/.test(compact)) return null;
  const body = compact.slice(2);
  for (const symbol of body) if (!CLAIM_ALPHABET.includes(symbol)) return null;
  return `KD-${body.slice(0, 4)}-${body.slice(4)}`;
}
