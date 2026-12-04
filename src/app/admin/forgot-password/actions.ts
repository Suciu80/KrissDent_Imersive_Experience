"use server";

import { headers } from "next/headers";
import { brand } from "@/configuration/brand";
import { getDatabase } from "@/database/client";
import {
  RESET_NOT_CONFIGURED,
  RESET_RATE_LIMITED,
  RESET_REQUEST_ACCEPTED,
  RESET_REQUEST_IP_LIMIT,
  RESET_REQUEST_LIMIT,
  RESET_WINDOW_MS,
  passwordResetUrl,
  planResetToken,
  readResetEmailConfig,
  resetEmailBrand,
} from "@/services/auth/password-reset";
import { clientAddressFromHeaders, createRateBucket, takeRateAttempt } from "@/services/auth/rate-limit";
import { sendPasswordResetEmail } from "@/services/auth/send-reset-email";
import { normalizeEmail } from "@/services/auth/validation";

export type ResetRequestState = { ok: true; message: string } | { ok: false; error: string } | undefined;

const requestAddresses = createRateBucket(RESET_REQUEST_IP_LIMIT, RESET_WINDOW_MS);
const requestEmails = createRateBucket(RESET_REQUEST_LIMIT, RESET_WINDOW_MS);

export async function requestPasswordResetAction(_state: ResetRequestState, formData: FormData): Promise<ResetRequestState> {
  const now = new Date();
  const address = await requestAddress();
  if (!takeRateAttempt(requestAddresses, address, now).allowed) {
    return { ok: false, error: RESET_RATE_LIMITED };
  }
  const email = normalizeEmail(formValue(formData, "email"));
  if (!email) return { ok: false, error: "Introdu un e-mail valid." };
  if (!takeRateAttempt(requestEmails, email, now).allowed) {
    return { ok: false, error: RESET_RATE_LIMITED };
  }

  const delivery = readResetEmailConfig(process.env, process.env.NODE_ENV ?? "development");
  if (!delivery.ok) return { ok: false, error: RESET_NOT_CONFIGURED };
  const pepper = process.env.AUTH_SECRET ?? "";
  if (pepper.length < 32) return { ok: false, error: RESET_NOT_CONFIGURED };

  const user = await getDatabase().user.findUnique({
    where: { email },
    select: {
      id: true,
      memberships: {
        where: { active: true, revokedAt: null },
        select: { venue: { select: { name: true } } },
      },
    },
  });
  if (!user) return { ok: true, message: RESET_REQUEST_ACCEPTED };
  const brandName = resetEmailBrand({
    venueNames: user.memberships.map((membership) => membership.venue.name),
    platformName: brand.name,
  });

  const plan = planResetToken({ pepper, now });
  const database = getDatabase();
  await database.$transaction(async (transaction) => {
    await transaction.passwordReset.updateMany({
      where: { userId: user.id, usedAt: null },
      data: { usedAt: now },
    });
    await transaction.passwordReset.create({
      data: { userId: user.id, tokenHash: plan.tokenHash, expiresAt: plan.expiresAt },
    });
  });

  try {
    await sendPasswordResetEmail(delivery.config, email, passwordResetUrl(delivery.config.baseUrl, plan.token), brandName);
  } catch {
    await database.passwordReset.updateMany({
      where: { tokenHash: plan.tokenHash, usedAt: null },
      data: { usedAt: new Date() },
    });
    console.error("password reset delivery failed");
  }
  return { ok: true, message: RESET_REQUEST_ACCEPTED };
}

function formValue(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

async function requestAddress(): Promise<string> {
  return clientAddressFromHeaders(await headers());
}
