import { adminAccess } from "@/services/auth/admin-access";
import type { Principal } from "@/services/auth/authorization";
import { ROLES } from "@/services/auth/permissions";
import { isAcceptablePassword, isValidPersonName, normalizeEmail } from "@/services/auth/validation";

export const WAITER_ROLE_LABEL = "Ospătar";

export type StaffStatus = "active" | "inactive" | "revoked";

export type StaffAccountView = {
  membershipId: string;
  userId: string;
  venueId: string;
  name: string;
  email: string;
  role: typeof ROLES.STAFF;
  roleLabel: typeof WAITER_ROLE_LABEL;
  status: StaffStatus;
};

export function staffStatus(row: { active: boolean; revokedAt: Date | string | null }): StaffStatus {
  if (row.revokedAt) return "revoked";
  return row.active ? "active" : "inactive";
}

export function toStaffAccountView(row: {
  id: string;
  userId: string;
  venueId: string;
  active: boolean;
  revokedAt: Date | string | null;
  user: { name: string | null; email: string };
}): StaffAccountView {
  return {
    membershipId: row.id,
    userId: row.userId,
    venueId: row.venueId,
    name: row.user.name?.trim() || row.user.email,
    email: row.user.email,
    role: ROLES.STAFF,
    roleLabel: WAITER_ROLE_LABEL,
    status: staffStatus(row),
  };
}

export function planStaffCreation(input: {
  name: string;
  email: string;
  password: string;
}): { ok: true; name: string; email: string } | { ok: false; reason: "name" | "email" | "password" } {
  const name = input.name.trim();
  if (!isValidPersonName(name)) return { ok: false, reason: "name" };
  const email = normalizeEmail(input.email);
  if (!email) return { ok: false, reason: "email" };
  if (!isAcceptablePassword(input.password)) return { ok: false, reason: "password" };
  return { ok: true, name, email };
}

export function planStaffName(name: string): { ok: true; name: string } | { ok: false; reason: "name" } {
  const trimmed = name.trim();
  if (!isValidPersonName(trimmed)) return { ok: false, reason: "name" };
  return { ok: true, name: trimmed };
}

export function planStaffActivation(status: StaffStatus): { ok: true } | { ok: false; reason: "revoked" | "active" } {
  if (status === "revoked") return { ok: false, reason: "revoked" };
  if (status === "active") return { ok: false, reason: "active" };
  return { ok: true };
}

export function planStaffDeactivation(status: StaffStatus): { ok: true } | { ok: false; reason: "revoked" | "inactive" } {
  if (status === "revoked") return { ok: false, reason: "revoked" };
  if (status === "inactive") return { ok: false, reason: "inactive" };
  return { ok: true };
}

export function planStaffRevocation(status: StaffStatus, confirm: string): { ok: true } | { ok: false; reason: "confirm" | "revoked" } {
  if (confirm !== "yes") return { ok: false, reason: "confirm" };
  if (status === "revoked") return { ok: false, reason: "revoked" };
  return { ok: true };
}

export function planPasswordReset(password: string): { ok: true } | { ok: false; reason: "password" } {
  if (!isAcceptablePassword(password)) return { ok: false, reason: "password" };
  return { ok: true };
}

export function passwordResetAudit(): { reset: true } {
  return { reset: true };
}

export function temporaryPasswordAudit(): { reset: true; temporary: true } {
  return { reset: true, temporary: true };
}

export function adminChosenPassword(): { mustChangePassword: true; invalidateSessions: true } {
  return { mustChangePassword: true, invalidateSessions: true };
}

export function sessionAuditRole(principal: Principal): typeof ROLES.STAFF | typeof ROLES.SUPER_ADMIN | typeof ROLES.VENUE_ADMIN {
  if (principal.isSuperAdmin) return ROLES.SUPER_ADMIN;
  if (adminAccess(principal).allowed) return ROLES.VENUE_ADMIN;
  return ROLES.STAFF;
}

export function signInDestination(principal: Principal | null, mustChangePassword = false): "/admin" | "/" | "/admin/change-password" | null {
  if (!principal) return null;
  const home = adminAccess(principal).allowed
    ? "/admin"
    : principal.memberships.some((membership) => membership.role === ROLES.STAFF)
      ? "/"
      : null;
  if (!home) return null;
  if (mustChangePassword) return "/admin/change-password";
  return home;
}

export function waiterCallsEntry(isWaiter: boolean): { href: "/staff/calls"; label: "Apeluri de la mese" } | null {
  if (!isWaiter) return null;
  return { href: "/staff/calls", label: "Apeluri de la mese" };
}
