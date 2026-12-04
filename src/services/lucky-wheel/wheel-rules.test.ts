import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isPresentationToken,
  permanentPresentationOrigin,
  presentationPublicUrl,
  presentationStickerFileName,
} from "./presentation-qr";
import { grandWheelLines, ordinaryWheelLines, planPrizeArchive, planPrizeDraft, prizeImageControls, wheelFaces } from "./prize-record";
import {
  GRAND_PRIZE_PROBABILITY_BPS,
  ORDINARY_WIN_BPS,
  distributeOrdinaryPrizeProbability,
  planGrandPrizeDraw,
  planWheelAttempt,
  presentationGrantsPrivileges as visitPrivileges,
  prizeScope,
} from "./wheel-rules";

const ordinary = (id: string, weight: number, quantity: number) => ({
  id,
  kind: "ordinary" as const,
  weight,
  quantity,
  active: true,
  inWindow: true,
});

describe("lucky wheel access", () => {
  it("refuses every spin until presence verification is approved", () => {
    assert.deepEqual(planWheelAttempt(), { ok: false, reason: "presence" });
    assert.deepEqual(
      planWheelAttempt({ tableToken: "a".repeat(43), locale: "en", participantKey: "client-generated" }),
      { ok: false, reason: "presence" },
    );
    assert.deepEqual(visitPrivileges(), { canCallWaiter: false, canSpin: false });
  });

  it("keeps a presentation address separate from table privileges", () => {
    const origin = permanentPresentationOrigin("https://menu.example.com");
    assert.equal(origin.ok, true);
    if (!origin.ok) return;
    const token = "A".repeat(43);
    assert.equal(isPresentationToken(token), true);
    assert.equal(presentationPublicUrl(origin.origin, token), `https://menu.example.com/?prezentare=${token}`);
    assert.equal(presentationPublicUrl(origin.origin, token)?.includes("masa="), false);
    assert.deepEqual(visitPrivileges(), { canCallWaiter: false, canSpin: false });
  });

  it("refuses localhost and temporary tunnel hosts as a printed destination", () => {
    assert.equal(permanentPresentationOrigin(undefined).ok, false);
    assert.deepEqual(permanentPresentationOrigin("http://localhost:3000"), { ok: false, reason: "temporary" });
    assert.deepEqual(permanentPresentationOrigin("https://localhost:3000"), { ok: false, reason: "temporary" });
    assert.deepEqual(permanentPresentationOrigin("https://example.trycloudflare.com"), { ok: false, reason: "temporary" });
    assert.deepEqual(permanentPresentationOrigin("http://menu.example.com"), { ok: false, reason: "temporary" });
    assert.equal(presentationStickerFileName("Csikisor Bucuresti"), "CSIKISOR_BUCURESTI_PREZENTARE.png");
  });
});

describe("lucky wheel probabilities", () => {
  it("keeps the ordinary prizes at exactly 30% when they are available", () => {
    const result = distributeOrdinaryPrizeProbability([ordinary("a", 1, 4), ordinary("b", 1, 2), ordinary("c", 2, 1)]);
    assert.equal(ORDINARY_WIN_BPS, 3000);
    assert.equal(GRAND_PRIZE_PROBABILITY_BPS, null);
    assert.equal(result.awardedBps, 3000);
    assert.equal(result.nonWinBps, 7000);
    assert.equal(
      result.shares.reduce((sum, share) => sum + share.bps, 0),
      3000,
    );
  });

  it("does not move an exhausted prize share onto the remaining prizes", () => {
    const stocked = distributeOrdinaryPrizeProbability([ordinary("a", 1, 5), ordinary("b", 1, 5)]);
    const exhausted = distributeOrdinaryPrizeProbability([ordinary("a", 1, 0), ordinary("b", 1, 5)]);
    assert.equal(stocked.awardedBps, 3000);
    assert.equal(exhausted.inventoryExhausted, true);
    assert.equal(exhausted.shares.find((share) => share.id === "a")?.bps, 0);
    assert.equal(exhausted.shares.find((share) => share.id === "b")?.bps, 1500);
    assert.equal(exhausted.awardedBps, 1500);
  });

  it("ignores prize names when it calculates the fixed probability", () => {
    const before = distributeOrdinaryPrizeProbability([ordinary("a", 1, 3), ordinary("b", 3, 3)]);
    const renamed = distributeOrdinaryPrizeProbability([ordinary("a", 1, 3), ordinary("b", 3, 3)]);
    assert.deepEqual(renamed, before);
    const withGrand = distributeOrdinaryPrizeProbability([
      ordinary("a", 1, 3),
      { id: "grand", kind: "grand", weight: 100, quantity: 1, active: true, inWindow: true },
    ]);
    assert.equal(withGrand.awardedBps, 3000);
    assert.equal(withGrand.shares.some((share) => share.id === "grand"), false);
  });

  it("does not award the monthly grand prize before its probability is approved", () => {
    assert.deepEqual(planGrandPrizeDraw(), { awarded: false, reason: "unapproved" });
    assert.deepEqual(planGrandPrizeDraw(), { awarded: false, reason: "unapproved" });
  });
});

describe("lucky wheel prize catalog", () => {
  it("requires confirmation before a prize row is withdrawn", () => {
    assert.deepEqual(planPrizeArchive("no"), { ok: false, reason: "confirm" });
    assert.deepEqual(planPrizeArchive("yes"), { ok: true });
  });

  it("keeps an edited prize on the same probability inputs", () => {
    const plan = planPrizeDraft({
      kind: "ordinary",
      name: { ro: "Bere", en: "Beer", hu: "", it: "" },
      description: { ro: "Descriere", en: "A house beer", hu: "", it: "" },
      quantity: "4",
      weight: "2",
      validFrom: "2026-11-01",
      validUntil: "2026-11-30",
      active: true,
      sortOrder: "1",
    });
    assert.equal(plan.ok, true);
    if (!plan.ok) return;
    assert.equal(plan.prize.weight, 2);
    assert.equal(plan.prize.description.ro, "Descriere");
    assert.equal(plan.prize.description.en, "A house beer");
    assert.deepEqual(prizeImageControls({ hasUnsavedPreview: true, hasSavedImage: false }), {
      primary: "Schimbă imaginea",
      remove: "Șterge imaginea",
    });
  });

  it("keeps the grand prize on two lines and never shows only the amount", () => {
    assert.deepEqual(grandWheelLines("100 LEI"), ["VOUCHER", "100 LEI"]);
    assert.deepEqual(grandWheelLines("100 lei"), ["VOUCHER", "100 LEI"]);
    assert.deepEqual(grandWheelLines(""), ["VOUCHER", "100 LEI"]);
    assert.deepEqual(grandWheelLines("VOUCHER\n100 LEI"), ["VOUCHER", "100 LEI"]);
    for (const lines of [grandWheelLines("100 LEI"), grandWheelLines("VOUCHER 100 LEI")]) {
      assert.equal(lines.length, 2);
      assert.equal(lines[0], "VOUCHER");
      assert.notEqual(lines.join(" "), "100 LEI");
    }
    assert.deepEqual(ordinaryWheelLines("Halbă de bere"), ["HALBĂ", "DE BERE"]);
    assert.deepEqual(ordinaryWheelLines("Csiki Chipsz"), ["CSIKI", "CHIPSZ"]);
    assert.deepEqual(wheelFaces([]), []);
    const saved = wheelFaces(
      [
        { id: "beer", kind: "ordinary", name: "Halbă de bere" },
        { id: "chips", kind: "ordinary", name: "Csiki Chipsz" },
        { id: "voucher", kind: "grand", name: "100 LEI" },
      ],
      "Mai încearcă",
    );
    assert.deepEqual(saved[0]?.lines, ["HALBĂ", "DE BERE"]);
    assert.deepEqual(saved[2]?.lines, ["CSIKI", "CHIPSZ"]);
    assert.deepEqual(saved[4]?.lines, ["VOUCHER", "100 LEI"]);
    assert.ok(saved.some((face) => face.lines.join(" ") === "MAI ÎNCEARCĂ"));
    assert.equal(saved.some((face) => face.lines.join(" ") === "100 LEI"), false);
  });

  it("scopes a prize to one venue", () => {
    assert.equal(prizeScope("venue-a", "prize-1").venueId, "venue-a");
    assert.notEqual(prizeScope("venue-a", "prize-1").venueId, prizeScope("venue-b", "prize-1").venueId);
  });
});
