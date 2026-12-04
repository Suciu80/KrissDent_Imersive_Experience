import assert from "node:assert/strict";
import test from "node:test";
import {
  CLAIM_ALPHABET,
  DEFAULT_WIN_BPS,
  PROBABILITY_SCALE,
  claimCodeFromBytes,
  contactKey,
  dayKey,
  drawOutcome,
  effectivePrizeQuantity,
  hasDrawablePrize,
  formatWinPercent,
  monthKey,
  normalizeClaimCode,
  normalizeContact,
  parseWinPercent,
  readToothIndex,
  type DrawPrize,
} from "./tooth-draw";

const prize = (id: string, weight: number, quantity = 5, patch: Partial<DrawPrize> = {}): DrawPrize => ({
  id,
  weight,
  quantity,
  active: true,
  inWindow: true,
  ...patch,
});

test("no active prize means nothing can be drawn", () => {
  assert.deepEqual(drawOutcome([], 0), { result: "miss", reason: "no_prize" });
  assert.equal(hasDrawablePrize([prize("a", 1, 5, { active: false }), prize("b", 1, 5, { inWindow: false })]), false);
  assert.equal(hasDrawablePrize([prize("a", 1)]), true);
});

test("rolls at or above the win share are misses", () => {
  assert.deepEqual(drawOutcome([prize("a", 1)], DEFAULT_WIN_BPS), { result: "miss", reason: "roll" });
  assert.deepEqual(drawOutcome([prize("a", 1)], PROBABILITY_SCALE - 1), { result: "miss", reason: "roll" });
  assert.deepEqual(drawOutcome([prize("a", 1)], 0), { result: "win", prizeId: "a" });
  assert.deepEqual(drawOutcome([prize("a", 1)], DEFAULT_WIN_BPS - 1), { result: "win", prizeId: "a" });
});

test("the win share is split by weight", () => {
  const prizes = [prize("a", 1), prize("b", 3)];
  const wins: Record<string, number> = { a: 0, b: 0 };
  for (let roll = 0; roll < PROBABILITY_SCALE; roll += 1) {
    const outcome = drawOutcome(prizes, roll);
    if (outcome.result === "win") wins[outcome.prizeId] += 1;
  }
  assert.equal(wins.a, 750);
  assert.equal(wins.b, 2250);
});

test("demo weights 19/10/1 at 30% are absolute 19%/10%/1%", () => {
  const prizes = [prize("consult", 19), prize("hygiene", 10), prize("whitening", 1)];
  const wins: Record<string, number> = { consult: 0, hygiene: 0, whitening: 0 };
  let miss = 0;
  for (let roll = 0; roll < PROBABILITY_SCALE; roll += 1) {
    const outcome = drawOutcome(prizes, roll, 3000);
    if (outcome.result === "win") wins[outcome.prizeId] += 1;
    else miss += 1;
  }
  assert.equal(wins.consult, 1900);
  assert.equal(wins.hygiene, 1000);
  assert.equal(wins.whitening, 100);
  assert.equal(miss, 7000);
});

test("monthKey follows Bucharest calendar months", () => {
  assert.equal(monthKey(new Date("2026-12-03T21:59:00Z")), "2026-12");
  assert.equal(monthKey(new Date("2026-12-03T22:01:00Z")), "2026-12");
  assert.equal(monthKey(new Date("2026-12-31T21:59:00Z")), "2026-12");
  assert.equal(monthKey(new Date("2026-12-31T22:01:00Z")), "2027-01");
});

test("grand monthly cap zeroes effective stock without touching ordinary prizes", () => {
  assert.equal(effectivePrizeQuantity({ kind: "ordinary", quantity: 999, winsThisMonth: 5 }), 999);
  assert.equal(effectivePrizeQuantity({ kind: "grand", quantity: 999, winsThisMonth: 0 }), 999);
  assert.equal(effectivePrizeQuantity({ kind: "grand", quantity: 999, winsThisMonth: 1 }), 0);
  assert.equal(effectivePrizeQuantity({ kind: "grand", quantity: 999, winsThisMonth: 1, monthlyCap: 2 }), 999);
  assert.equal(effectivePrizeQuantity({ kind: "grand", quantity: 0, winsThisMonth: 0 }), 0);
});

test("an exhausted prize keeps its slice as a miss and does not feed the others", () => {
  const prizes = [prize("a", 1, 0), prize("b", 1, 4)];
  let a = 0;
  let b = 0;
  let exhausted = 0;
  for (let roll = 0; roll < PROBABILITY_SCALE; roll += 1) {
    const outcome = drawOutcome(prizes, roll);
    if (outcome.result === "win" && outcome.prizeId === "b") b += 1;
    if (outcome.result === "win" && outcome.prizeId === "a") a += 1;
    if (outcome.result === "miss" && outcome.reason === "exhausted") exhausted += 1;
  }
  assert.equal(a, 0);
  assert.equal(b, 1500);
  assert.equal(exhausted, 1500);
});

test("an admin can set the win share to 0% or 100%", () => {
  assert.deepEqual(drawOutcome([prize("a", 1)], 0, 0), { result: "miss", reason: "roll" });
  assert.deepEqual(drawOutcome([prize("a", 1)], 9999, 10_000), { result: "win", prizeId: "a" });
  assert.throws(() => drawOutcome([prize("a", 1)], 10_000), RangeError);
  assert.throws(() => drawOutcome([prize("a", 1)], 1.5), RangeError);
});

test("emails are lower-cased and phone numbers share one canonical form", () => {
  assert.deepEqual(normalizeContact("  Ana@Example.COM "), { kind: "email", value: "ana@example.com" });
  assert.equal(normalizeContact("ana@example"), null);
  const canonical = { kind: "phone", value: "+40723612916" };
  assert.deepEqual(normalizeContact("0723 612 916"), canonical);
  assert.deepEqual(normalizeContact("+40 723-612-916"), canonical);
  assert.deepEqual(normalizeContact("0040723612916"), canonical);
  assert.deepEqual(normalizeContact("40723612916"), canonical);
  assert.equal(normalizeContact("12345"), null);
  assert.equal(normalizeContact(""), null);
});

test("the stored key is a stable hash that does not contain the contact", () => {
  const pepper = "p".repeat(32);
  const a = contactKey({ kind: "email", value: "ana@example.com" }, pepper);
  assert.match(a, /^[0-9a-f]{64}$/);
  assert.equal(a, contactKey({ kind: "email", value: "ana@example.com" }, pepper));
  assert.notEqual(a, contactKey({ kind: "email", value: "bob@example.com" }, pepper));
  assert.notEqual(a, contactKey({ kind: "email", value: "ana@example.com" }, "q".repeat(32)));
  assert.equal(a.includes("ana"), false);
  assert.throws(() => contactKey({ kind: "email", value: "ana@example.com" }, "short"));
});

test("the day changes at midnight in Bucharest, not in UTC", () => {
  assert.equal(dayKey(new Date("2026-12-03T21:59:00Z")), "2026-12-03");
  assert.equal(dayKey(new Date("2026-12-03T22:01:00Z")), "2026-12-04");
  assert.equal(dayKey(new Date("2026-07-03T20:59:00Z")), "2026-07-03");
  assert.equal(dayKey(new Date("2026-07-03T21:01:00Z")), "2026-07-04");
});

test("claim codes use only unambiguous symbols", () => {
  const code = claimCodeFromBytes(Uint8Array.from([0, 1, 2, 3, 250, 251, 252, 255]));
  assert.match(code, /^KD-[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}$/);
  for (const symbol of code.replace(/KD|-/g, "")) assert.ok(CLAIM_ALPHABET.includes(symbol));
  assert.equal(CLAIM_ALPHABET.length, 32);
  assert.throws(() => claimCodeFromBytes(new Uint8Array(4)), RangeError);
});

test("only tooth numbers 0 to 8 are accepted", () => {
  assert.equal(readToothIndex("0"), 0);
  assert.equal(readToothIndex("8"), 8);
  assert.equal(readToothIndex("9"), null);
  assert.equal(readToothIndex("-1"), null);
  assert.equal(readToothIndex("1.5"), null);
  assert.equal(readToothIndex(null), null);
});

test("parseWinPercent accepts 0-100 with comma or percent sign and rejects the rest", () => {
  assert.equal(parseWinPercent("30"), 3000);
  assert.equal(parseWinPercent(" 12,5 % "), 1250);
  assert.equal(parseWinPercent("0"), 0);
  assert.equal(parseWinPercent("100"), 10000);
  assert.equal(parseWinPercent("100.01"), null);
  assert.equal(parseWinPercent("-5"), null);
  assert.equal(parseWinPercent("abc"), null);
  assert.equal(parseWinPercent(""), null);
});

test("formatWinPercent prints basis points as a percentage", () => {
  assert.equal(formatWinPercent(3000), "30");
  assert.equal(formatWinPercent(1250), "12.5");
  assert.equal(formatWinPercent(10000), "100");
});

test("normalizeClaimCode accepts any typing of a valid code and rejects look-alikes", () => {
  assert.equal(normalizeClaimCode("kd-ab23-cd45"), "KD-AB23-CD45");
  assert.equal(normalizeClaimCode("KDAB23CD45"), "KD-AB23-CD45");
  assert.equal(normalizeClaimCode(" KD AB23 CD45 "), "KD-AB23-CD45");
  assert.equal(normalizeClaimCode("KD-AB23-CD4"), null);
  assert.equal(normalizeClaimCode("KD-AB01-CD45"), null);
  assert.equal(normalizeClaimCode("XX-AB23-CD45"), null);
});
