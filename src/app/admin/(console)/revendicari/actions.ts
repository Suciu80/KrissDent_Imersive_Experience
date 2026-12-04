"use server";

import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { getDatabase } from "@/database/client";
import { requireAdminPrincipal } from "@/services/auth/admin-session";
import { AUDIT_ACTIONS, buildAuditEntry } from "@/services/auth/audit";
import { AuthorizationError, assertAuthorized } from "@/services/auth/authorization";
import { PERMISSIONS } from "@/services/auth/permissions";
import { readWheelText } from "@/services/lucky-wheel/prize-record";
import { loadStaffManager } from "@/services/staff/staff-access";
import { normalizeClaimCode } from "@/services/tooth-fairy/tooth-draw";

export type RedeemState =
  | { step: "found"; code: string; prize: string; terms: string; won: string; claimedAt: string | null }
  | { step: "claimed"; code: string; prize: string; at: string }
  | { step: "error"; message: string }
  | undefined;

const formatter = new Intl.DateTimeFormat("ro-RO", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Bucharest" });

/**
 * Reception flow. `intent=check` shows the prize behind a code; `intent=claim` hands it over exactly once.
 * The `claimedAt IS NULL` condition in the update makes a second tap (or two receptionists) safe.
 */
export async function redeemCodeAction(_state: RedeemState, formData: FormData): Promise<RedeemState> {
  try {
    const intent = formData.get("intent") === "claim" ? "claim" : "check";
    const code = normalizeClaimCode(typeof formData.get("code") === "string" ? (formData.get("code") as string) : "");
    if (!code) return { step: "error", message: "Cod invalid. Formatul corect este KD-XXXX-XXXX." };
    const admin = await requireAdminPrincipal();
    const principal = await loadStaffManager(admin);
    const database = getDatabase();
    const attempt = await database.toothAttempt.findUnique({
      where: { claimCode: code },
      select: { id: true, venueId: true, prizeId: true, claimedAt: true, createdAt: true },
    });
    if (!attempt || !admin.venues.some((venue) => venue.id === attempt.venueId)) {
      return { step: "error", message: "Codul nu a fost găsit pentru această clinică." };
    }
    assertAuthorized(principal, { permission: PERMISSIONS.LUCKY_WHEEL_MANAGE, venueId: attempt.venueId });
    const prize = attempt.prizeId
      ? await database.wheelPrize.findUnique({ where: { id: attempt.prizeId }, select: { name: true, redemptionTerms: true } })
      : null;
    const name = prize ? readWheelText(prize.name).ro : "Premiu";
    const terms = prize ? readWheelText(prize.redemptionTerms).ro : "";

    if (intent === "check") {
      return {
        step: "found",
        code,
        prize: name,
        terms,
        won: formatter.format(attempt.createdAt),
        claimedAt: attempt.claimedAt ? formatter.format(attempt.claimedAt) : null,
      };
    }
    const now = new Date();
    const updated = await database.toothAttempt.updateMany({
      where: { id: attempt.id, claimedAt: null },
      data: { claimedAt: now, claimedById: admin.userId },
    });
    if (updated.count !== 1) {
      return { step: "error", message: "Acest cod a fost deja folosit." };
    }
    await database.auditLog.create({
      data: buildAuditEntry({
        actorId: admin.userId,
        venueId: attempt.venueId,
        action: AUDIT_ACTIONS.TOOTH_PRIZE_CLAIMED,
        entityType: "ToothAttempt",
        entityId: attempt.id,
        metadata: { prizeId: attempt.prizeId },
      }),
    });
    revalidatePath("/admin/revendicari");
    revalidatePath("/admin/lucky-wheel");
    return { step: "claimed", code, prize: name, at: formatter.format(now) };
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof AuthorizationError) return { step: "error", message: "Nu poți valida premii pentru această clinică." };
    return { step: "error", message: "Verificarea nu a putut fi făcută. Încearcă din nou." };
  }
}
