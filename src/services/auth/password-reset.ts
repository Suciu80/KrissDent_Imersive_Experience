import { createOpaqueToken, hashSecret } from "./secrets";
import { isAcceptablePassword } from "./validation";

export const RESET_TTL_MS = 30 * 60 * 1000;
export const RESET_REQUEST_LIMIT = 5;
export const RESET_REQUEST_IP_LIMIT = 20;
export const RESET_VERIFY_LIMIT = 8;
export const RESET_WINDOW_MS = 15 * 60 * 1000;

export const RESET_REQUEST_ACCEPTED =
  "Dacă există un cont pentru acest e-mail, vei primi instrucțiunile de resetare. Linkul este valabil 30 de minute.";
export const RESET_NOT_CONFIGURED = "Recuperarea parolei prin e-mail nu este configurată.";
export const RESET_RATE_LIMITED = "Prea multe încercări. Încearcă din nou mai târziu.";
export const RESET_LINK_INVALID = "Linkul de resetare nu este valid sau a expirat.";
export const RESET_PASSWORD_SHORT = "Parola trebuie să aibă cel puțin 12 caractere.";
export const RESET_PASSWORD_MISMATCH = "Parolele nu coincid.";

const REQUIRED_EMAIL_KEYS = ["PUBLIC_BASE_URL", "SMTP_HOST", "SMTP_FROM", "SMTP_USER", "SMTP_PASSWORD"] as const;

export type ResetEmailConfig = {
  baseUrl: string;
  host: string;
  port: number;
  secure: boolean;
  user: string;
  password: string;
  from: string;
};

export type ResetRecord = {
  userId: string;
  expiresAt: Date;
  usedAt: Date | null;
};

export function planResetToken(input: { pepper: string; now?: Date }): {
  token: string;
  tokenHash: string;
  expiresAt: Date;
} {
  const now = input.now ?? new Date();
  const token = createOpaqueToken();
  return {
    token,
    tokenHash: hashSecret(token, input.pepper),
    expiresAt: new Date(now.getTime() + RESET_TTL_MS),
  };
}

export function storedResetRecord(plan: { token: string; tokenHash: string; expiresAt: Date }): {
  tokenHash: string;
  expiresAt: Date;
} {
  return { tokenHash: plan.tokenHash, expiresAt: plan.expiresAt };
}

export function planResetConsumption(input: {
  record: ResetRecord | null;
  now: Date;
  password: string;
  confirmation: string;
}):
  | { ok: true; userId: string; invalidateSessions: true }
  | { ok: false; reason: "invalid" | "expired" | "used" | "password" | "mismatch" } {
  if (!input.record) return { ok: false, reason: "invalid" };
  if (input.record.usedAt) return { ok: false, reason: "used" };
  if (input.record.expiresAt.getTime() <= input.now.getTime()) return { ok: false, reason: "expired" };
  if (input.password !== input.confirmation) return { ok: false, reason: "mismatch" };
  if (!isAcceptablePassword(input.password)) return { ok: false, reason: "password" };
  return { ok: true, userId: input.record.userId, invalidateSessions: true };
}

export function publicResetFailure(reason: "invalid" | "expired" | "used"): string {
  void reason;
  return RESET_LINK_INVALID;
}

export function unusedResetWhere(id: string, now: Date): { id: string; usedAt: null; expiresAt: { gt: Date } } {
  return { id, usedAt: null, expiresAt: { gt: now } };
}

export function sessionInvalidationWhere(userId: string): { userId: string } {
  return { userId };
}

export function passwordResetAuditMetadata(): { reset: true } {
  return { reset: true };
}

export function isAllowedResetBase(baseUrl: string, production: boolean): boolean {
  let url: URL;
  try {
    url = new URL(baseUrl);
  } catch {
    return false;
  }
  const host = url.hostname.toLowerCase();
  const local = host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "[::1]";
  if (production) return url.protocol === "https:" && !local;
  return (url.protocol === "http:" || url.protocol === "https:") && host.length > 0;
}

export function readResetEmailConfig(
  env: Record<string, string | undefined>,
  nodeEnv: string,
): { ok: true; config: ResetEmailConfig } | { ok: false; missing: string[] } {
  const missing = REQUIRED_EMAIL_KEYS.filter((key) => !env[key]?.trim());
  if (missing.length > 0) return { ok: false, missing: [...missing] };
  const baseUrl = env.PUBLIC_BASE_URL!.trim().replace(/\/$/, "");
  if (!isAllowedResetBase(baseUrl, nodeEnv === "production")) return { ok: false, missing: ["PUBLIC_BASE_URL"] };
  const portText = env.SMTP_PORT?.trim() || "587";
  const port = Number(portText);
  if (!Number.isInteger(port) || port < 1 || port > 65535) return { ok: false, missing: ["SMTP_PORT"] };
  const secure = env.SMTP_SECURE?.trim() ? env.SMTP_SECURE.trim() === "true" : port === 465;
  return {
    ok: true,
    config: {
      baseUrl,
      host: env.SMTP_HOST!.trim(),
      port,
      secure,
      user: env.SMTP_USER!.trim(),
      password: env.SMTP_PASSWORD!,
      from: env.SMTP_FROM!.trim(),
    },
  };
}

export function passwordResetUrl(baseUrl: string, token: string): string {
  const url = new URL("/admin/reset-password", baseUrl);
  url.searchParams.set("token", token);
  return url.toString();
}

export function resetEmailBrand(input: { venueNames: readonly string[]; platformName: string }): string {
  const names = [...new Set(input.venueNames.map((name) => name.trim()).filter(Boolean))];
  return names.length === 1 ? names[0] : input.platformName;
}

export function passwordResetMessage(url: string, brandName: string): { subject: string; text: string } {
  return {
    subject: "Resetarea parolei",
    text: [
      `Am primit o cerere de resetare a parolei pentru ${brandName}.`,
      "Deschide linkul de mai jos în următoarele 30 de minute. Poate fi folosit o singură dată.",
      url,
      "Dacă nu ai cerut resetarea, ignoră acest mesaj.",
    ].join("\n\n"),
  };
}

export function planOwnPasswordChange(input: {
  password: string;
  confirmation: string;
  matchesCurrent: boolean;
}): { ok: true; mustChangePassword: false; invalidateSessions: true } | { ok: false; reason: "mismatch" | "password" | "same" } {
  if (input.password !== input.confirmation) return { ok: false, reason: "mismatch" };
  if (!isAcceptablePassword(input.password)) return { ok: false, reason: "password" };
  if (input.matchesCurrent) return { ok: false, reason: "same" };
  return { ok: true, mustChangePassword: false, invalidateSessions: true };
}
