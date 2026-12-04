"use server";

import { randomBytes, randomInt } from "node:crypto";
import { headers } from "next/headers";
import { brand } from "@/configuration/brand";
import { getDatabase } from "@/database/client";
import { clientAddressFromHeaders, createRateBucket, takeRateAttempt } from "@/services/auth/rate-limit";
import { calendarDate, readWheelText } from "@/services/lucky-wheel/prize-record";
import {
  DEFAULT_WIN_BPS,
  PROBABILITY_SCALE,
  claimCodeFromBytes,
  contactKey,
  dayKey,
  drawOutcome,
  effectivePrizeQuantity,
  hasDrawablePrize,
  monthKey,
  normalizeContact,
  readToothIndex,
  type DrawPrize,
} from "@/services/tooth-fairy/tooth-draw";

export type ToothText = { ro: string; en: string };

export type ToothState =
  | { status: "win"; tooth: number; prize: ToothText; terms: ToothText; code: string }
  | { status: "miss"; tooth: number }
  | { status: "already" }
  | { status: "invalid"; field: "contact" | "tooth" }
  | { status: "closed" }
  | { status: "busy" }
  | { status: "error" }
  | undefined;

/** Per server process. A shared limiter (Redis etc.) is a later step; the database unique key is the real guard. */
const addressBucket = createRateBucket(20, 10 * 60 * 1000);

/**
 * Draws one tooth. The client sends only the contact and the tooth it tapped.
 * Prize, stock, probability and the claim code are decided here, inside one transaction.
 */
export async function attemptToothDraw(_state: ToothState, formData: FormData): Promise<ToothState> {
  const tooth = readToothIndex(formData.get("tooth"));
  if (tooth === null) return { status: "invalid", field: "tooth" };
  const rawContact = formData.get("contact");
  const contact = normalizeContact(typeof rawContact === "string" ? rawContact : "");
  if (!contact) return { status: "invalid", field: "contact" };

  const pepper = process.env.AUTH_SECRET ?? "";
  if (pepper.length < 32) return { status: "error" };

  const address = clientAddressFromHeaders(await headers());
  if (!takeRateAttempt(addressBucket, address, new Date()).allowed) return { status: "busy" };

  try {
    const database = getDatabase();
    const venue = await database.venue.findUnique({ where: { slug: brand.id }, select: { id: true } });
    if (!venue) return { status: "closed" };

    const today = new Date().toISOString().slice(0, 10);
    const now = new Date();
    const day = dayKey(now);
    const month = monthKey(now);
    const rows = await database.wheelPrize.findMany({
      where: { venueId: venue.id, active: true, archivedAt: null },
      select: {
        id: true,
        kind: true,
        name: true,
        redemptionTerms: true,
        quantity: true,
        weight: true,
        validFrom: true,
        validUntil: true,
        venueNote: true,
      },
    });

    const setting = await database.toothSetting.findUnique({ where: { venueId: venue.id }, select: { winBps: true } });
    const winBps = setting?.winBps ?? DEFAULT_WIN_BPS;
    const key = contactKey(contact, pepper);

    const awarded = await database.$transaction(async (transaction) => {
      const slices: DrawPrize[] = [];
      for (const row of rows) {
        const from = calendarDate(row.validFrom);
        const until = calendarDate(row.validUntil);
        const inWindow = !((from && from > today) || (until && until < today));
        let winsThisMonth = 0;
        if (row.kind === "grand") {
          winsThisMonth = await transaction.toothAttempt.count({
            where: {
              venueId: venue.id,
              prizeId: row.id,
              outcome: "win",
              dayKey: { startsWith: month },
            },
          });
        }
        const monthlyCap = readMonthlyCap(row.venueNote, row.kind);
        slices.push({
          id: row.id,
          weight: row.weight,
          quantity: effectivePrizeQuantity({
            kind: row.kind,
            quantity: row.quantity,
            winsThisMonth,
            monthlyCap,
          }),
          active: true,
          inWindow,
        });
      }
      // Closed before an attempt is spent: nobody loses today's try because no prize is set up yet.
      if (!hasDrawablePrize(slices)) return { prizeId: null, code: null, closed: true as const };

      let prizeId: string | null = null;
      let code: string | null = null;
      const outcome = drawOutcome(slices, randomInt(0, PROBABILITY_SCALE), winBps);
      if (outcome.result === "win") {
        const taken = await transaction.wheelPrize.updateMany({
          where: { id: outcome.prizeId, venueId: venue.id, active: true, archivedAt: null, quantity: { gt: 0 } },
          data: { quantity: { decrement: 1 } },
        });
        if (taken.count === 1) {
          prizeId = outcome.prizeId;
          code = claimCodeFromBytes(randomBytes(8));
        }
      }
      await transaction.toothAttempt.create({
        data: {
          venueId: venue.id,
          contactKey: key,
          dayKey: day,
          toothIndex: tooth,
          outcome: prizeId ? "win" : "miss",
          prizeId,
          claimCode: code,
        },
      });
      return { prizeId, code, closed: false as const };
    });

    if (awarded.closed) return { status: "closed" };
    if (!awarded.prizeId || !awarded.code) return { status: "miss", tooth };
    const row = rows.find((item) => item.id === awarded.prizeId);
    if (!row) return { status: "miss", tooth };
    const name = readWheelText(row.name);
    const terms = readWheelText(row.redemptionTerms);
    return {
      status: "win",
      tooth,
      code: awarded.code,
      prize: { ro: name.ro, en: name.en || name.ro },
      terms: { ro: terms.ro, en: terms.en || terms.ro },
    };
  } catch (error) {
    // A unique violation on (venueId, contactKey, dayKey) rolls the whole transaction back, stock included.
    if (typeof error === "object" && error !== null && "code" in error && (error as { code?: unknown }).code === "P2002") {
      return { status: "already" };
    }
    return { status: "error" };
  }
}

/** Grand prizes default to one win per Bucharest calendar month; venueNote.monthlyCap can override. */
function readMonthlyCap(venueNote: unknown, kind: string): number | undefined {
  if (kind !== "grand") return undefined;
  if (!venueNote || typeof venueNote !== "object" || Array.isArray(venueNote)) return 1;
  const raw = (venueNote as { monthlyCap?: unknown }).monthlyCap;
  if (typeof raw === "number" && Number.isInteger(raw) && raw >= 0) return raw;
  return 1;
}
