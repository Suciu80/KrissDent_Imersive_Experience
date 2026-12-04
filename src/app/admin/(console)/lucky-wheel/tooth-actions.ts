"use server";

import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { getDatabase } from "@/database/client";
import { requireAdminPrincipal } from "@/services/auth/admin-session";
import { AUDIT_ACTIONS, buildAuditEntry } from "@/services/auth/audit";
import { AuthorizationError, assertAuthorized } from "@/services/auth/authorization";
import { PERMISSIONS } from "@/services/auth/permissions";
import { loadStaffManager } from "@/services/staff/staff-access";
import { parseWinPercent } from "@/services/tooth-fairy/tooth-draw";

export type WinChanceState = { ok: true; message: string } | { ok: false; error: string } | undefined;

/** Saves the overall win chance of "Gura Zânei Măseluță" (0–100%). The prizes' weights still split it. */
export async function saveWinChanceAction(_state: WinChanceState, formData: FormData): Promise<WinChanceState> {
  try {
    const venueId = typeof formData.get("venueId") === "string" ? (formData.get("venueId") as string) : "";
    const raw = typeof formData.get("percent") === "string" ? (formData.get("percent") as string) : "";
    const admin = await requireAdminPrincipal();
    if (!admin.venues.some((venue) => venue.id === venueId)) throw new AuthorizationError("venue_forbidden");
    assertAuthorized(await loadStaffManager(admin), { permission: PERMISSIONS.LUCKY_WHEEL_MANAGE, venueId });
    const winBps = parseWinPercent(raw);
    if (winBps === null) return { ok: false, error: "Introdu un procent între 0 și 100 (de exemplu 30)." };
    const database = getDatabase();
    await database.toothSetting.upsert({
      where: { venueId },
      update: { winBps },
      create: { venueId, winBps },
    });
    await database.auditLog.create({
      data: buildAuditEntry({
        actorId: admin.userId,
        venueId,
        action: AUDIT_ACTIONS.TOOTH_WIN_CHANCE_UPDATED,
        entityType: "ToothSetting",
        entityId: venueId,
        metadata: { winBps },
      }),
    });
    revalidatePath("/admin/lucky-wheel");
    return { ok: true, message: "Șansa totală de câștig a fost salvată." };
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof AuthorizationError) return { ok: false, error: "Nu poți gestiona jocul pentru această locație." };
    return { ok: false, error: "Modificarea nu a putut fi salvată." };
  }
}
