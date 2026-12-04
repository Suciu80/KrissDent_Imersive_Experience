import { canGrantRole, type Principal } from "./authorization";
import { ROLES, type RoleKey } from "./permissions";
import { createOpaqueToken, hashSecret } from "./secrets";
import { normalizeEmail } from "./validation";

export const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export type InvitationPlan = {
  ok: true;
  email: string;
  venueId: string | null;
  roleKey: RoleKey;
  canManageStaff: boolean;
  token: string;
  tokenHash: string;
  expiresAt: Date;
};

export type InvitationRejection = {
  ok: false;
  reason: "forbidden" | "invalid_email" | "invalid_venue" | "invalid_role_scope";
};

export function planInvitation(input: {
  actor: Principal | null;
  email: string;
  role: RoleKey;
  venueId?: string;
  canManageStaff?: boolean;
  pepper: string;
  now?: Date;
}): InvitationPlan | InvitationRejection {
  const email = normalizeEmail(input.email);
  if (!email) {
    return { ok: false, reason: "invalid_email" };
  }

  const venueId = input.venueId?.trim();
  if (input.role !== ROLES.SUPER_ADMIN && !venueId) {
    return { ok: false, reason: "invalid_venue" };
  }

  const decision = canGrantRole(input.actor, {
    role: input.role,
    venueId: input.role === ROLES.SUPER_ADMIN ? undefined : venueId,
    canManageStaff: input.canManageStaff,
  });
  if (!decision.allowed) {
    if (decision.reason === "invalid_role_scope") {
      return { ok: false, reason: "invalid_role_scope" };
    }
    if (decision.reason === "missing_venue") {
      return { ok: false, reason: "invalid_venue" };
    }
    return { ok: false, reason: "forbidden" };
  }

  const now = input.now ?? new Date();
  const token = createOpaqueToken();
  return {
    ok: true,
    email,
    venueId: input.role === ROLES.SUPER_ADMIN ? null : venueId ?? null,
    roleKey: input.role,
    canManageStaff: input.role === ROLES.VENUE_ADMIN ? Boolean(input.canManageStaff) : false,
    token,
    tokenHash: hashSecret(token, input.pepper),
    expiresAt: new Date(now.getTime() + INVITATION_TTL_MS),
  };
}
