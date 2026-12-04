import "server-only";

import { cookies, headers } from "next/headers";
import { connection } from "next/server";
import { getDatabase } from "@/database/client";
import { adminAccess, type AdminAccess } from "./admin-access";
import { AUDIT_ACTIONS, buildAuditEntry } from "./audit";
import { AuthorizationError, type Principal } from "./authorization";
import { verifyPassword } from "./password";
import { ROLES, type VenueRoleKey } from "./permissions";
import { sessionAuditRole, signInDestination } from "@/services/staff/staff-record";
import { hashSecret } from "./secrets";
import { createSessionSecret, principalFromSession, SESSION_COOKIE, sessionCookie, sessionCookieSecure } from "./session";
import { normalizeEmail } from "./validation";

const TIMING_PASSWORD_HASH =
  "$argon2id$v=19$m=19456,t=2,p=1$VsCDZ/Rectm/Lf432pRhdA$ubKLN7Xf6NcqP5qnrE3092yu2zxgNDOjmZ/VUpOsPW4";

export type AdminVenue = { id: string; name: string };

export type AdminContext = {
  userId: string;
  email: string;
  access: Extract<AdminAccess, { allowed: true }>;
  venues: readonly AdminVenue[];
};

export type AdminGate =
  | { status: "anonymous" }
  | { status: "denied" }
  | { status: "allowed"; admin: AdminContext };

export type SignInResult =
  | { ok: true; destination: "/admin" | "/" | "/admin/change-password" }
  | { ok: false; reason: "invalid_credentials" | "admin_denied" };

export type StaffContext = {
  userId: string;
  email: string;
  venues: readonly AdminVenue[];
};

export type StaffGate =
  | { status: "anonymous" }
  | { status: "denied" }
  | { status: "allowed"; staff: StaffContext };

type LoadedAccount = {
  principal: Principal;
  email: string;
  venues: readonly AdminVenue[];
  mustChangePassword: boolean;
};

export type PasswordChangeState =
  | { status: "anonymous" }
  | { status: "required"; userId: string }
  | { status: "open"; destination: "/admin" | "/" };

function pepper(): string {
  const value = process.env.AUTH_SECRET;
  if (!value) {
    throw new Error("AUTH_SECRET is not configured.");
  }
  return value;
}

async function secureCookie(): Promise<boolean> {
  const headerList = await headers();
  return sessionCookieSecure(process.env.NODE_ENV ?? "development", headerList.get("x-forwarded-proto"));
}

function membershipRole(roleKey: string): VenueRoleKey | null {
  if (roleKey === ROLES.VENUE_ADMIN || roleKey === ROLES.STAFF) {
    return roleKey;
  }
  return null;
}

export async function readAdminGate(): Promise<AdminGate> {
  const loaded = await loadAccountFromCookie();
  if (!loaded) {
    return { status: "anonymous" };
  }
  if (loaded.mustChangePassword) return { status: "denied" };
  const access = adminAccess(loaded.principal);
  if (!access.allowed) {
    return { status: "denied" };
  }
  const venues =
    access.scope === "all" ? await listVenues() : loaded.venues.filter((venue) => access.venueIds.includes(venue.id));
  return {
    status: "allowed",
    admin: { userId: loaded.principal.userId, email: loaded.email, access, venues },
  };
}

export async function requireAdminPrincipal(): Promise<AdminContext> {
  const gate = await readAdminGate();
  if (gate.status !== "allowed") {
    throw new AuthorizationError(gate.status === "anonymous" ? "unauthenticated" : "role_forbidden");
  }
  return gate.admin;
}

export async function readPasswordChangeState(): Promise<PasswordChangeState> {
  const loaded = await loadAccountFromCookie();
  if (!loaded) return { status: "anonymous" };
  if (loaded.mustChangePassword) return { status: "required", userId: loaded.principal.userId };
  const destination = signInDestination(loaded.principal, false);
  if (destination === "/admin" || destination === "/") return { status: "open", destination };
  return { status: "anonymous" };
}

export async function readStaffGate(): Promise<StaffGate> {
  const loaded = await loadAccountFromCookie();
  if (!loaded) return { status: "anonymous" };
  if (loaded.mustChangePassword) return { status: "denied" };
  const venueIds = loaded.principal.memberships.filter((membership) => membership.role === ROLES.STAFF).map((membership) => membership.venueId);
  const venues = loaded.venues.filter((venue) => venueIds.includes(venue.id));
  if (venues.length === 0) return { status: "denied" };
  return { status: "allowed", staff: { userId: loaded.principal.userId, email: loaded.email, venues } };
}

export async function signInAdmin(emailInput: string, password: string): Promise<SignInResult> {
  const email = normalizeEmail(emailInput);
  if (!email) {
    return { ok: false, reason: "invalid_credentials" };
  }

  const user = await getDatabase().user.findUnique({
    where: { email },
    select: {
      id: true,
      email: true,
      passwordHash: true,
      mustChangePassword: true,
      platformRoleKey: true,
      memberships: {
        select: {
          venueId: true,
          roleKey: true,
          canManageStaff: true,
          active: true,
          revokedAt: true,
          venue: { select: { id: true, name: true } },
        },
      },
    },
  });

  const passwordHash = user?.passwordHash || TIMING_PASSWORD_HASH;
  const passwordMatches = await verifyPassword(password, passwordHash);
  if (!user?.passwordHash || !passwordMatches) {
    return { ok: false, reason: "invalid_credentials" };
  }

  const account = accountFromUser(user);
  const destination = signInDestination(account.principal, account.mustChangePassword);
  if (!destination) {
    return { ok: false, reason: "admin_denied" };
  }

  const secret = createSessionSecret({ pepper: pepper() });
  const database = getDatabase();
  await database.$transaction(async (transaction) => {
    const created = await transaction.session.create({
      data: {
        userId: user.id,
        tokenHash: secret.tokenHash,
        expiresAt: secret.expiresAt,
      },
      select: { id: true },
    });
    const entry = buildAuditEntry({
      actorId: user.id,
      action: AUDIT_ACTIONS.SESSION_CREATED,
      entityType: "Session",
      entityId: created.id,
      metadata: { role: sessionAuditRole(account.principal) },
    });
    await transaction.auditLog.create({ data: entry });
  });

  const cookie = sessionCookie(secret.token, secret.expiresAt, await secureCookie());
  const store = await cookies();
  store.set(cookie.name, cookie.value, {
    httpOnly: cookie.httpOnly,
    secure: cookie.secure,
    sameSite: cookie.sameSite,
    path: cookie.path,
    expires: cookie.expires,
  });

  return { ok: true, destination };
}

export async function endCurrentSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    const tokenHash = hashSecret(token, pepper());
    const database = getDatabase();
    const existing = await database.session.findUnique({
      where: { tokenHash },
      select: { id: true, userId: true },
    });
    if (existing) {
      const entry = buildAuditEntry({
        actorId: existing.userId,
        action: AUDIT_ACTIONS.SESSION_ENDED,
        entityType: "Session",
        entityId: existing.id,
      });
      await database.$transaction([
        database.session.delete({ where: { id: existing.id } }),
        database.auditLog.create({ data: entry }),
      ]);
    }
  }

  store.set(SESSION_COOKIE, "", {
    httpOnly: true,
    secure: await secureCookie(),
    sameSite: "lax",
    path: "/",
    expires: new Date(0),
  });
}

async function loadAccountFromCookie(): Promise<LoadedAccount | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) {
    return null;
  }

  await connection();
  const session = await getDatabase().session.findUnique({
    where: { tokenHash: hashSecret(token, pepper()) },
    select: {
      userId: true,
      expiresAt: true,
      user: {
        select: {
          email: true,
          mustChangePassword: true,
          platformRoleKey: true,
          memberships: {
            select: {
              venueId: true,
              roleKey: true,
              canManageStaff: true,
              active: true,
              revokedAt: true,
              venue: { select: { id: true, name: true } },
            },
          },
        },
      },
    },
  });

  if (!session) {
    return null;
  }

  const account = accountFromUser({
    id: session.userId,
    email: session.user.email,
    mustChangePassword: session.user.mustChangePassword,
    platformRoleKey: session.user.platformRoleKey,
    memberships: session.user.memberships,
  });
  const principal = principalFromSession({
    userId: account.principal.userId,
    expiresAt: session.expiresAt,
    isSuperAdmin: account.principal.isSuperAdmin,
    memberships: account.principal.memberships,
  });
  if (!principal) {
    return null;
  }

  return { principal, email: account.email, venues: account.venues, mustChangePassword: account.mustChangePassword };
}

function accountFromUser(user: {
  id: string;
  email: string;
  mustChangePassword: boolean;
  platformRoleKey: string | null;
  memberships: readonly {
    venueId: string;
    roleKey: string;
    canManageStaff: boolean;
    active: boolean;
    revokedAt: Date | null;
    venue: { id: string; name: string };
  }[];
}): LoadedAccount {
  const usable = user.memberships.filter((membership) => membership.active && !membership.revokedAt);
  const memberships = usable.flatMap((membership) => {
    const role = membershipRole(membership.roleKey);
    if (!role) {
      return [];
    }
    return [
      {
        venueId: membership.venueId,
        role,
        canManageStaff: membership.canManageStaff,
      },
    ];
  });

  return {
    principal: {
      userId: user.id,
      isSuperAdmin: user.platformRoleKey === ROLES.SUPER_ADMIN,
      memberships,
    },
    email: user.email,
    venues: usable.map((membership) => membership.venue),
    mustChangePassword: user.mustChangePassword,
  };
}

async function listVenues(): Promise<readonly AdminVenue[]> {
  return getDatabase().venue.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
}
