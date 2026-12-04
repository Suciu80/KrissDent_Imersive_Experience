/**
 * Fixed prize rules for one venue.
 * The public client never supplies the result. The draw itself stays off
 * until participant identity, physical presence, and the grand-prize
 * probability are approved.
 */

export const ORDINARY_WIN_BPS = 3000;
export const PROBABILITY_SCALE = 10_000;

/** Separate from the 30% ordinary pool. Null means the draw is not approved. */
export const GRAND_PRIZE_PROBABILITY_BPS: number | null = null;

export type PrizeKind = "ordinary" | "grand";

export type PrizeSlice = {
  id: string;
  kind: PrizeKind;
  weight: number;
  quantity: number;
  active: boolean;
  inWindow: boolean;
};

export type ProbabilityShare = {
  id: string;
  bps: number;
};

export type OrdinaryDistribution = {
  ordinaryWinBps: number;
  awardedBps: number;
  nonWinBps: number;
  shares: ProbabilityShare[];
  inventoryExhausted: boolean;
};

export function planWheelAttempt(_input?: {
  tableToken?: string | null;
  locale?: string | null;
  participantKey?: string | null;
}): { ok: false; reason: "presence" } {
  return { ok: false, reason: "presence" };
}

/**
 * Splits the fixed 30% across active ordinary prizes by their weights.
 * A prize with no remaining quantity keeps its slice as a non-winning result.
 * That slice is not moved onto the other prizes.
 */
export function distributeOrdinaryPrizeProbability(prizes: readonly PrizeSlice[]): OrdinaryDistribution {
  const eligible = prizes.filter(
    (prize) => prize.kind === "ordinary" && prize.active && prize.inWindow && prize.weight > 0,
  );
  const weight = eligible.reduce((sum, prize) => sum + prize.weight, 0);
  const exhausted = eligible.some((prize) => prize.quantity <= 0);
  const shares = eligible.map((prize) => ({
    id: prize.id,
    bps: prize.quantity > 0 && weight > 0 ? Math.floor((ORDINARY_WIN_BPS * prize.weight) / weight) : 0,
  }));

  if (!exhausted && weight > 0) {
    const assigned = shares.reduce((sum, share) => sum + share.bps, 0);
    const gap = ORDINARY_WIN_BPS - assigned;
    const first = shares.find((share) => share.bps > 0);
    if (first && gap > 0) first.bps += gap;
  }

  const awardedBps = shares.reduce((sum, share) => sum + share.bps, 0);
  return {
    ordinaryWinBps: ORDINARY_WIN_BPS,
    awardedBps,
    nonWinBps: PROBABILITY_SCALE - awardedBps,
    shares,
    inventoryExhausted: exhausted,
  };
}

export function planGrandPrizeDraw(): { awarded: false; reason: "unapproved" } {
  return { awarded: false, reason: "unapproved" };
}

export function presentationGrantsPrivileges(): { canCallWaiter: false; canSpin: false } {
  return { canCallWaiter: false, canSpin: false };
}

export function prizeScope(venueId: string, prizeId: string): { id: string; venueId: string; archivedAt: null } {
  return { id: prizeId, venueId, archivedAt: null };
}
