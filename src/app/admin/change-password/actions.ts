"use server";

import { redirect } from "next/navigation";
import { getDatabase } from "@/database/client";
import { endCurrentSession, readPasswordChangeState } from "@/services/auth/admin-session";
import { AUDIT_ACTIONS, buildAuditEntry } from "@/services/auth/audit";
import { hashPassword, verifyPassword } from "@/services/auth/password";
import { planOwnPasswordChange, RESET_PASSWORD_MISMATCH, RESET_PASSWORD_SHORT } from "@/services/auth/password-reset";

export type ChangePasswordState = { ok: false; error: string } | undefined;

const same = "Alege o parolă diferită de cea temporară.";
const closed = "Nu este necesară schimbarea parolei.";
const failed = "Parola nu a putut fi schimbată.";

export async function changeTemporaryPasswordAction(_state: ChangePasswordState, formData: FormData): Promise<ChangePasswordState> {
  const gate = await readPasswordChangeState();
  if (gate.status !== "required") return { ok: false, error: closed };
  const password = formValue(formData, "password");
  const confirmation = formValue(formData, "confirmation");
  const current = await getDatabase().user.findUnique({
    where: { id: gate.userId },
    select: { passwordHash: true, mustChangePassword: true },
  });
  if (!current?.mustChangePassword || !current.passwordHash) return { ok: false, error: closed };
  const matchesCurrent = await verifyPassword(password, current.passwordHash);
  const plan = planOwnPasswordChange({ password, confirmation, matchesCurrent });
  if (!plan.ok) {
    if (plan.reason === "mismatch") return { ok: false, error: RESET_PASSWORD_MISMATCH };
    if (plan.reason === "same") return { ok: false, error: same };
    return { ok: false, error: RESET_PASSWORD_SHORT };
  }
  const passwordHash = await hashPassword(password);
  const database = getDatabase();
  const saved = await database.$transaction(async (transaction) => {
    const updated = await transaction.user.updateMany({
      where: { id: gate.userId, mustChangePassword: true },
      data: { passwordHash, mustChangePassword: plan.mustChangePassword },
    });
    if (updated.count !== 1) return false;
    if (plan.invalidateSessions) {
      await transaction.session.deleteMany({ where: { userId: gate.userId } });
    }
    await transaction.auditLog.create({
      data: buildAuditEntry({
        actorId: gate.userId,
        action: AUDIT_ACTIONS.PASSWORD_CHANGED,
        entityType: "User",
        entityId: gate.userId,
        metadata: { changed: true },
      }),
    });
    return true;
  });
  if (!saved) return { ok: false, error: failed };
  await endCurrentSession();
  redirect("/admin/login?reset=1");
}

function formValue(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}
