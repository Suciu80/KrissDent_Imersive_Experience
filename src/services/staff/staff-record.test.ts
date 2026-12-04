import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { authorize } from "@/services/auth/authorization";
import { PERMISSIONS, ROLES } from "@/services/auth/permissions";
import { sanitizeAuditMetadata } from "@/services/auth/audit";
import {
  passwordResetAudit,
  planPasswordReset,
  planStaffActivation,
  planStaffCreation,
  planStaffDeactivation,
  planStaffName,
  planStaffRevocation,
  adminChosenPassword,
  sessionAuditRole,
  signInDestination,
  temporaryPasswordAudit,
  toStaffAccountView,
  waiterCallsEntry,
} from "./staff-record";

const waiter = {
  userId: "user-waiter",
  isSuperAdmin: false,
  memberships: [{ venueId: "venue-a", role: ROLES.STAFF, canManageStaff: false }],
};

const forbidden = [
  PERMISSIONS.PRODUCTS_MANAGE,
  PERMISSIONS.PRICES_MANAGE,
  PERMISSIONS.EVENTS_MANAGE,
  PERMISSIONS.MEDIA_MANAGE,
  PERMISSIONS.CONTENT_MANAGE,
  PERMISSIONS.STAFF_MANAGE,
  PERMISSIONS.STAFF_INVITE,
  PERMISSIONS.TABLES_MANAGE,
  PERMISSIONS.LUCKY_WHEEL_MANAGE,
] as const;

describe("waiter accounts", () => {
  it("creates an ospătar without keeping the password in the account view", () => {
    const plan = planStaffCreation({ name: " Ana ", email: "Ana@Example.com", password: "parola-lunga-1" });
    assert.equal(plan.ok, true);
    if (!plan.ok) return;
    assert.equal(plan.email, "ana@example.com");
    assert.equal(plan.name, "Ana");
    assert.equal("password" in plan, false);
    const view = toStaffAccountView({
      id: "membership-1",
      userId: "user-1",
      venueId: "venue-a",
      active: true,
      revokedAt: null,
      user: { name: "Ana", email: plan.email },
    });
    assert.equal(view.roleLabel, "Ospătar");
    assert.equal(view.status, "active");
    assert.equal("passwordHash" in view, false);
    assert.equal(planStaffCreation({ name: "Ana", email: "ana@example.com", password: "scurta" }).ok, false);
  });

  it("activates, deactivates, revokes, and resets a password without storing the new password in the audit", () => {
    assert.equal(planStaffDeactivation("active").ok, true);
    assert.equal(planStaffActivation("inactive").ok, true);
    assert.equal(planStaffActivation("revoked").ok, false);
    assert.equal(planStaffRevocation("active", "").ok, false);
    assert.equal(planStaffRevocation("active", "yes").ok, true);
    assert.equal(planStaffRevocation("revoked", "yes").ok, false);
    assert.equal(planStaffName("  ").ok, false);
    const secret = "parola-noua-123";
    assert.equal(planPasswordReset(secret).ok, true);
    const audit = sanitizeAuditMetadata({ ...passwordResetAudit(), password: secret, passwordHash: "hash" });
    assert.deepEqual(audit, { reset: true });
    assert.equal(JSON.stringify(audit).includes(secret), false);
  });

  it("sends an ospătar to the public platform and keeps administrators in administration", () => {
    assert.equal(signInDestination(waiter), "/");
    assert.equal(signInDestination(waiter, true), "/admin/change-password");
    assert.deepEqual(adminChosenPassword(), { mustChangePassword: true, invalidateSessions: true });
    const temporary = sanitizeAuditMetadata({ ...temporaryPasswordAudit(), password: "parola-temporara-1", passwordHash: "hash" });
    assert.deepEqual(temporary, { reset: true, temporary: true });
    assert.equal(JSON.stringify(temporary).includes("parola-temporara-1"), false);
    assert.equal(sessionAuditRole(waiter), ROLES.STAFF);
    assert.deepEqual(waiterCallsEntry(true), { href: "/staff/calls", label: "Apeluri de la mese" });
    assert.equal(waiterCallsEntry(false), null);
    const venueAdmin = { userId: "admin", isSuperAdmin: false, memberships: [{ venueId: "venue-a", role: ROLES.VENUE_ADMIN, canManageStaff: true }] };
    assert.equal(signInDestination(venueAdmin), "/admin");
    assert.equal(signInDestination(venueAdmin, true), "/admin/change-password");
    assert.equal(sessionAuditRole(venueAdmin), ROLES.VENUE_ADMIN);
    assert.equal(signInDestination({ userId: "none", isSuperAdmin: false, memberships: [] }), null);
  });

  it("lets an ospătar acknowledge calls and blocks every editing permission", () => {
    assert.equal(authorize(waiter, { permission: PERMISSIONS.WAITER_CALLS_READ, venueId: "venue-a" }).allowed, true);
    assert.equal(authorize(waiter, { permission: PERMISSIONS.WAITER_CALLS_ACKNOWLEDGE, venueId: "venue-a" }).allowed, true);
    assert.equal(authorize(waiter, { permission: PERMISSIONS.WAITER_CALLS_ACKNOWLEDGE, venueId: "venue-b" }).allowed, false);
    for (const permission of forbidden) {
      assert.equal(authorize(waiter, { permission, venueId: "venue-a" }).allowed, false, permission);
    }
  });
});
