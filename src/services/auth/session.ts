import type { MembershipGrant, Principal } from "./authorization";
import { createOpaqueToken, hashSecret } from "./secrets";

export const SESSION_COOKIE = "krissdent_session";
export const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

export type SessionSecret = {
  token: string;
  tokenHash: string;
  expiresAt: Date;
};

export type SessionCookie = {
  name: typeof SESSION_COOKIE;
  value: string;
  httpOnly: true;
  secure: boolean;
  sameSite: "lax";
  path: "/";
  expires: Date;
};

export type StoredSession = {
  userId: string;
  expiresAt: Date;
  isSuperAdmin: boolean;
  memberships: readonly MembershipGrant[];
};

export function createSessionSecret(input: { pepper: string; now?: Date }): SessionSecret {
  const now = input.now ?? new Date();
  const token = createOpaqueToken();
  return {
    token,
    tokenHash: hashSecret(token, input.pepper),
    expiresAt: new Date(now.getTime() + SESSION_TTL_MS),
  };
}

export function sessionCookieSecure(nodeEnv: string, forwardedProto: string | null): boolean {
  if (nodeEnv === "production") return true;
  const proto = forwardedProto?.split(",")[0]?.trim().toLowerCase() ?? "";
  return proto === "https";
}

export function sessionCookie(token: string, expiresAt: Date, secure: boolean): SessionCookie {
  return {
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  };
}

export function isSessionActive(expiresAt: Date, now = new Date()): boolean {
  return expiresAt.getTime() > now.getTime();
}

/**
 * Builds the principal a server action is allowed to trust.
 * An expired session produces null. Role fields here come from database rows
 * looked up by the hashed cookie, never from the browser.
 */
export function principalFromSession(session: StoredSession, now = new Date()): Principal | null {
  if (!isSessionActive(session.expiresAt, now)) {
    return null;
  }
  return {
    userId: session.userId,
    isSuperAdmin: session.isSuperAdmin,
    memberships: session.memberships.filter(
      (membership) => membership.role === "VENUE_ADMIN" || membership.role === "STAFF",
    ),
  };
}
