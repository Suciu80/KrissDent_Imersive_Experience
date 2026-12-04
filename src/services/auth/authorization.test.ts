import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { buildAuditEntry } from "./audit";
import {
  assertAuthorized,
  authorize,
  AuthorizationError,
  canGrantRole,
  canRevokeRole,
  type Principal,
} from "./authorization";
import { planInvitation } from "./invitations";
import {
  BASELINE_ROLE_PERMISSIONS,
  PERMISSIONS,
  PERMISSION_DESCRIPTIONS,
  ROLES,
  VENUE_ADMIN_STAFF_PERMISSIONS,
  type Permission,
} from "./permissions";
import { adminAccess } from "./admin-access";
import { clientAddressFromHeaders, createRateBucket, takeRateAttempt } from "./rate-limit";
import { createSessionSecret, principalFromSession, sessionCookie, sessionCookieSecure, SESSION_TTL_MS } from "./session";

const PEPPER = "test-only-pepper-not-a-deployed-secret-value";
const VENUE_A = "venue-a";
const VENUE_B = "venue-b";

const superAdmin: Principal = {
  userId: "user-super",
  isSuperAdmin: true,
  memberships: [],
};

const venueAdmin: Principal = {
  userId: "user-venue",
  isSuperAdmin: false,
  memberships: [{ venueId: VENUE_A, role: "VENUE_ADMIN", canManageStaff: false }],
};

const venueAdminWithStaff: Principal = {
  userId: "user-venue-staff",
  isSuperAdmin: false,
  memberships: [{ venueId: VENUE_A, role: "VENUE_ADMIN", canManageStaff: true }],
};

const staff: Principal = {
  userId: "user-staff",
  isSuperAdmin: false,
  memberships: [{ venueId: VENUE_A, role: "STAFF", canManageStaff: true }],
};

const ADMIN_CONTENT: Permission[] = [
  PERMISSIONS.PRODUCTS_MANAGE,
  PERMISSIONS.PRICES_MANAGE,
  PERMISSIONS.PROMOTIONS_MANAGE,
  PERMISSIONS.EVENTS_MANAGE,
  PERMISSIONS.CONTENT_MANAGE,
  PERMISSIONS.MEDIA_MANAGE,
  PERMISSIONS.TRANSLATIONS_MANAGE,
  PERMISSIONS.TABLES_MANAGE,
];

describe("permission boundaries", () => {
  it("denies every request when there is no server session", () => {
    const decision = authorize(null, { permission: PERMISSIONS.STAFF_ACCESS, venueId: VENUE_A });
    assert.equal(decision.allowed, false);
    if (!decision.allowed) {
      assert.equal(decision.reason, "unauthenticated");
    }
    assert.throws(
      () => assertAuthorized(null, { permission: PERMISSIONS.PRODUCTS_MANAGE, venueId: VENUE_A }),
      AuthorizationError,
    );
  });

  it("keeps staff inside the staff interface for their own venue", () => {
    for (const permission of BASELINE_ROLE_PERMISSIONS.STAFF) {
      assert.equal(authorize(staff, { permission, venueId: VENUE_A }).allowed, true, permission);
    }
    for (const permission of Object.values(PERMISSIONS)) {
      if (BASELINE_ROLE_PERMISSIONS.STAFF.includes(permission)) {
        continue;
      }
      const decision = authorize(staff, { permission, venueId: VENUE_A });
      assert.equal(decision.allowed, false, permission);
    }
    assert.equal(authorize(staff, { permission: PERMISSIONS.STAFF_ACCESS, venueId: VENUE_B }).allowed, false);
  });

  it("lets a venue administrator manage venue content and nothing administrative outside that venue", () => {
    for (const permission of ADMIN_CONTENT) {
      assert.equal(authorize(venueAdmin, { permission, venueId: VENUE_A }).allowed, true, permission);
      assert.equal(authorize(venueAdmin, { permission, venueId: VENUE_B }).allowed, false, permission);
    }
    assert.equal(
      authorize(venueAdmin, { permission: PERMISSIONS.PRODUCTS_MANAGE }).allowed,
      false,
    );
    for (const permission of BASELINE_ROLE_PERMISSIONS.STAFF) {
      assert.equal(authorize(venueAdmin, { permission, venueId: VENUE_A }).allowed, false, permission);
    }
  });

  it("allows staff management only for the flagged venue administrator", () => {
    assert.equal(
      authorize(venueAdmin, { permission: PERMISSIONS.STAFF_MANAGE, venueId: VENUE_A }).allowed,
      false,
    );
    assert.equal(
      authorize(venueAdminWithStaff, { permission: PERMISSIONS.STAFF_INVITE, venueId: VENUE_A }).allowed,
      true,
    );
    assert.equal(
      authorize(venueAdminWithStaff, { permission: PERMISSIONS.STAFF_INVITE, venueId: VENUE_B }).allowed,
      false,
    );
    assert.equal(
      authorize(venueAdminWithStaff, { permission: PERMISSIONS.ADMINISTRATORS_INVITE, venueId: VENUE_A }).allowed,
      false,
    );
  });

  it("reserves administrator grants and revokes for a super administrator", () => {
    assert.equal(canGrantRole(superAdmin, { role: ROLES.SUPER_ADMIN }).allowed, true);
    assert.equal(canRevokeRole(superAdmin, { role: ROLES.SUPER_ADMIN }).allowed, true);
    assert.equal(
      canGrantRole(superAdmin, { role: ROLES.VENUE_ADMIN, venueId: VENUE_B, canManageStaff: true }).allowed,
      true,
    );
    assert.equal(canRevokeRole(superAdmin, { role: ROLES.VENUE_ADMIN, venueId: VENUE_A }).allowed, true);

    for (const actor of [venueAdmin, venueAdminWithStaff, staff]) {
      assert.equal(canGrantRole(actor, { role: ROLES.SUPER_ADMIN }).allowed, false);
      assert.equal(canRevokeRole(actor, { role: ROLES.SUPER_ADMIN }).allowed, false);
      assert.equal(canGrantRole(actor, { role: ROLES.VENUE_ADMIN, venueId: VENUE_A }).allowed, false);
      assert.equal(canRevokeRole(actor, { role: ROLES.VENUE_ADMIN, venueId: VENUE_A }).allowed, false);
    }

    assert.equal(canGrantRole(venueAdmin, { role: ROLES.STAFF, venueId: VENUE_A }).allowed, false);
    assert.equal(canGrantRole(venueAdminWithStaff, { role: ROLES.STAFF, venueId: VENUE_A }).allowed, true);
    assert.equal(
      canGrantRole(venueAdminWithStaff, { role: ROLES.STAFF, venueId: VENUE_A, canManageStaff: true }).allowed,
      false,
    );
    assert.equal(canGrantRole(superAdmin, { role: ROLES.SUPER_ADMIN, venueId: VENUE_A }).allowed, false);
  });

  it("requires an explicit venue for a super administrator product change", () => {
    assert.equal(authorize(superAdmin, { permission: PERMISSIONS.PRICES_MANAGE }).allowed, false);
    assert.equal(
      authorize(superAdmin, { permission: PERMISSIONS.PRICES_MANAGE, venueId: VENUE_B }).allowed,
      true,
    );
    assert.equal(authorize(superAdmin, { permission: PERMISSIONS.AUDIT_READ }).allowed, true);
    assert.equal(authorize(venueAdmin, { permission: PERMISSIONS.AUDIT_READ }).allowed, false);
  });

  it("limits price changes to a super administrator or the assigned venue administrator", () => {
    assert.equal(
      authorize(venueAdmin, { permission: PERMISSIONS.PRICES_MANAGE, venueId: VENUE_A }).allowed,
      true,
    );
    assert.equal(
      authorize(venueAdmin, { permission: PERMISSIONS.PRICES_MANAGE, venueId: VENUE_B }).allowed,
      false,
    );
    assert.equal(authorize(staff, { permission: PERMISSIONS.PRICES_MANAGE, venueId: VENUE_A }).allowed, false);
    assert.equal(authorize(null, { permission: PERMISSIONS.PRICES_MANAGE, venueId: VENUE_A }).allowed, false);
  });

  it("limits product changes to a super administrator or the assigned venue administrator", () => {
    assert.equal(authorize(superAdmin, { permission: PERMISSIONS.PRODUCTS_MANAGE }).allowed, false);
    assert.equal(
      authorize(superAdmin, { permission: PERMISSIONS.PRODUCTS_MANAGE, venueId: VENUE_A }).allowed,
      true,
    );
    assert.equal(
      authorize(venueAdmin, { permission: PERMISSIONS.PRODUCTS_MANAGE, venueId: VENUE_A }).allowed,
      true,
    );
    assert.equal(
      authorize(venueAdmin, { permission: PERMISSIONS.PRODUCTS_MANAGE, venueId: VENUE_B }).allowed,
      false,
    );
    assert.equal(authorize(staff, { permission: PERMISSIONS.PRODUCTS_MANAGE, venueId: VENUE_A }).allowed, false);
  });
});

describe("invitations and sessions", () => {
  it("plans a staff invitation without storing the raw token", () => {
    const now = new Date("2026-11-08T12:00:00.000Z");
    const plan = planInvitation({
      actor: venueAdminWithStaff,
      email: " Waiter@Example.com ",
      role: ROLES.STAFF,
      venueId: VENUE_A,
      pepper: PEPPER,
      now,
    });
    assert.equal(plan.ok, true);
    if (!plan.ok) {
      return;
    }
    assert.equal(plan.email, "waiter@example.com");
    assert.equal(plan.venueId, VENUE_A);
    assert.equal(plan.canManageStaff, false);
    assert.notEqual(plan.token, plan.tokenHash);
    assert.match(plan.tokenHash, /^[a-f0-9]{64}$/);
    assert.equal(plan.expiresAt.toISOString(), "2026-11-15T12:00:00.000Z");

    const audit = buildAuditEntry({
      actorId: venueAdminWithStaff.userId,
      action: "invitation.created",
      entityType: "Invitation",
      venueId: plan.venueId,
      metadata: {
        email: plan.email,
        roleKey: plan.roleKey,
        token: plan.token,
        tokenHash: plan.tokenHash,
        password: "not-stored",
      },
    });
    assert.equal(audit.metadata.email, "waiter@example.com");
    assert.equal("token" in audit.metadata, false);
    assert.equal("tokenHash" in audit.metadata, false);
    assert.equal("password" in audit.metadata, false);
  });

  it("rejects administrator self-registration and cross-venue staff invites", () => {
    const blocked = planInvitation({
      actor: null,
      email: "new-admin@example.com",
      role: ROLES.VENUE_ADMIN,
      venueId: VENUE_A,
      pepper: PEPPER,
    });
    assert.deepEqual(blocked, { ok: false, reason: "forbidden" });

    const crossVenue = planInvitation({
      actor: venueAdminWithStaff,
      email: "waiter@example.com",
      role: ROLES.STAFF,
      venueId: VENUE_B,
      pepper: PEPPER,
    });
    assert.deepEqual(crossVenue, { ok: false, reason: "forbidden" });

    const superInvite = planInvitation({
      actor: superAdmin,
      email: "owner@example.com",
      role: ROLES.SUPER_ADMIN,
      pepper: PEPPER,
    });
    assert.equal(superInvite.ok, true);
    if (superInvite.ok) {
      assert.equal(superInvite.venueId, null);
    }
  });

  it("drops an expired session before any permission is considered", () => {
    const now = new Date("2026-11-08T12:00:00.000Z");
    const secret = createSessionSecret({ pepper: PEPPER, now });
    const cookie = sessionCookie(secret.token, secret.expiresAt, true);
    assert.equal(cookie.httpOnly, true);
    assert.equal(cookie.secure, true);
    assert.equal(cookie.sameSite, "lax");
    assert.equal(secret.expiresAt.getTime() - now.getTime(), SESSION_TTL_MS);

    const principal = principalFromSession(
      {
        userId: superAdmin.userId,
        expiresAt: secret.expiresAt,
        isSuperAdmin: true,
        memberships: [],
      },
      new Date(secret.expiresAt.getTime() + 1),
    );
    assert.equal(principal, null);
  });
});

describe("admin access", () => {
  it("allows a super administrator to manage every venue", () => {
    const access = adminAccess(superAdmin);
    assert.equal(access.allowed, true);
    if (access.allowed) {
      assert.equal(access.role, ROLES.SUPER_ADMIN);
      assert.equal(access.scope, "all");
    }
  });

  it("limits a venue administrator to the assigned venue", () => {
    const access = adminAccess({
      ...venueAdmin,
      memberships: [
        { venueId: VENUE_A, role: "VENUE_ADMIN", canManageStaff: true },
        { venueId: VENUE_B, role: "STAFF", canManageStaff: false },
      ],
    });
    assert.equal(access.allowed, true);
    if (access.allowed && access.scope === "assigned") {
      assert.equal(access.role, ROLES.VENUE_ADMIN);
      assert.deepEqual(access.venueIds, [VENUE_A]);
    } else {
      assert.fail("venue administrator was not limited to the assigned venue");
    }
  });

  it("denies staff access to administration even with staff-management marked", () => {
    assert.deepEqual(adminAccess(staff), { allowed: false, reason: "role_forbidden" });
    const anonymous = adminAccess(null);
    assert.equal(anonymous.allowed, false);
    if (!anonymous.allowed) {
      assert.equal(anonymous.reason, "unauthenticated");
    }
  });
});

describe("migration reference data", () => {
  it("seeds the same baseline grants that the server enforces", () => {
    const root = join(dirname(fileURLToPath(import.meta.url)), "../../..");
    const sql = readFileSync(
      join(root, "prisma/migrations/20261108191000_admin_access/migration.sql"),
      "utf8",
    );
    const grantSql = [
      sql,
      readFileSync(join(root, "prisma/migrations/20261113223000_dining_tables/migration.sql"), "utf8"),
      readFileSync(join(root, "prisma/migrations/20261113234500_lucky_wheel/migration.sql"), "utf8"),
    ].join("\n");
    assert.equal(sql.includes("DROP "), false);
    assert.equal(grantSql.includes("DROP "), false);
    assert.match(sql, /CREATE TABLE "User"/);

    for (const [role, permissions] of Object.entries(BASELINE_ROLE_PERMISSIONS)) {
      for (const permission of permissions) {
        assert.equal(grantSql.includes(`('${role}', '${permission}')`), true, `${role} ${permission}`);
      }
    }
    for (const permission of VENUE_ADMIN_STAFF_PERMISSIONS) {
      assert.equal(grantSql.includes(`('VENUE_ADMIN', '${permission}')`), false);
    }
    for (const permission of Object.keys(PERMISSION_DESCRIPTIONS)) {
      assert.equal(grantSql.includes(`'${permission}'`), true, permission);
    }
  });
});

describe("public tunnel access", () => {
  it("marks the session cookie secure only for production or an HTTPS request", () => {
    assert.equal(sessionCookieSecure("production", null), true);
    assert.equal(sessionCookieSecure("production", "http"), true);
    assert.equal(sessionCookieSecure("development", null), false);
    assert.equal(sessionCookieSecure("development", "http"), false);
    assert.equal(sessionCookieSecure("development", "https"), true);
    assert.equal(sessionCookieSecure("development", "https, http"), true);
    const cookie = sessionCookie("token", new Date("2026-11-14T00:00:00.000Z"), false);
    assert.equal(cookie.httpOnly, true);
    assert.equal(cookie.secure, false);
    assert.equal(cookie.sameSite, "lax");
  });

  it("limits login attempts per address and account and keeps the tunnel client address", () => {
    const now = new Date("2026-11-13T21:00:00.000Z");
    const addresses = createRateBucket(20, 15 * 60 * 1000);
    const accounts = createRateBucket(8, 15 * 60 * 1000);
    for (let attempt = 0; attempt < 20; attempt += 1) {
      assert.equal(takeRateAttempt(addresses, "203.0.113.8", now).allowed, true);
    }
    assert.equal(takeRateAttempt(addresses, "203.0.113.8", now).allowed, false);
    assert.equal(takeRateAttempt(addresses, "203.0.113.9", now).allowed, true);
    for (let attempt = 0; attempt < 8; attempt += 1) {
      assert.equal(takeRateAttempt(accounts, "admin@example.com", now).allowed, true);
    }
    assert.equal(takeRateAttempt(accounts, "admin@example.com", now).allowed, false);
    const headers = new Headers({
      "cf-connecting-ip": "203.0.113.10",
      "x-forwarded-for": "198.51.100.2",
      "x-real-ip": "198.51.100.3",
    });
    assert.equal(clientAddressFromHeaders(headers), "203.0.113.10");
    assert.equal(clientAddressFromHeaders(new Headers({ "x-forwarded-for": "198.51.100.2, 10.0.0.1" })), "198.51.100.2");
    assert.equal(clientAddressFromHeaders(new Headers()), "local");
  });
});
