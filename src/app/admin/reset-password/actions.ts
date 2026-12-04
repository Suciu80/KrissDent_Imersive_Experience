"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getDatabase } from "@/database/client";
import { AUDIT_ACTIONS, buildAuditEntry } from "@/services/auth/audit";
import { hashPassword } from "@/services/auth/password";
import {
  RESET_LINK_INVALID,
  RESET_PASSWORD_MISMATCH,
  RESET_PASSWORD_SHORT,
  RESET_RATE_LIMITED,
  RESET_VERIFY_LIMIT,
  RESET_WINDOW_MS,
  passwordResetAuditMetadata,
  planResetConsumption,
  publicResetFailure,
  sessionInvalidationWhere,
  unusedResetWhere,
} from "@/services/auth/password-reset";
import { clientAddressFromHeaders, createRateBucket, takeRateAttempt } from "@/services/auth/rate-limit";
import { hashSecret } from "@/services/auth/secrets";

export type ResetPasswordState = { ok: false; error: string } | undefined;

const verifyAddresses = createRateBucket(RESET_VERIFY_LIMIT, RESET_WINDOW_MS);

export async function resetPasswordAction(_state: ResetPasswordState, formData: FormData): Promise<ResetPasswordState> {
  const now = new Date();
  const address = await requestAddress();
  if (!takeRateAttempt(verifyAddresses, address, now).allowed) {
    return { ok: false, error: RESET_RATE_LIMITED };
  }

  const token = formValue(formData, "token");
  const password = formValue(formData, "password");
  const confirmation = formValue(formData, "confirmation");
  const pepper = process.env.AUTH_SECRET ?? "";
  if (pepper.length < 32 || token.length < 20 || token.length > 200) {
    return { ok: false, error: RESET_LINK_INVALID };
  }

  const database = getDatabase();
  const record = await database.passwordReset.findUnique({
    where: { tokenHash: hashSecret(token, pepper) },
    select: { id: true, userId: true, expiresAt: true, usedAt: true },
  });
  const plan = planResetConsumption({
    record: record ? { userId: record.userId, expiresAt: record.expiresAt, usedAt: record.usedAt } : null,
    now,
    password,
    confirmation,
  });
  if (!plan.ok) {
    if (plan.reason === "password") return { ok: false, error: RESET_PASSWORD_SHORT };
    if (plan.reason === "mismatch") return { ok: false, error: RESET_PASSWORD_MISMATCH };
    return { ok: false, error: publicResetFailure(plan.reason) };
  }

  const passwordHash = await hashPassword(password);
  const consumed = await database.$transaction(async (transaction) => {
    const updated = await transaction.passwordReset.updateMany({
      where: unusedResetWhere(record!.id, now),
      data: { usedAt: now },
    });
    if (updated.count !== 1) return false;
    await transaction.user.update({
      where: { id: plan.userId },
      data: { passwordHash, mustChangePassword: false },
      select: { id: true },
    });
    if (plan.invalidateSessions) {
      await transaction.session.deleteMany({ where: sessionInvalidationWhere(plan.userId) });
    }
    await transaction.auditLog.create({
      data: buildAuditEntry({
        actorId: plan.userId,
        action: AUDIT_ACTIONS.PASSWORD_CHANGED,
        entityType: "User",
        entityId: plan.userId,
        metadata: passwordResetAuditMetadata(),
      }),
    });
    return true;
  });
  if (!consumed) return { ok: false, error: RESET_LINK_INVALID };
  redirect("/admin/login?reset=1");
}

function formValue(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

async function requestAddress(): Promise<string> {
  return clientAddressFromHeaders(await headers());
}
