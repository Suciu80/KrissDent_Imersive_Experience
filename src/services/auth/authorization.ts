import {
  BASELINE_ROLE_PERMISSIONS,
  PERMISSIONS,
  PLATFORM_PERMISSIONS,
  ROLES,
  VENUE_ADMIN_STAFF_PERMISSIONS,
  type Permission,
  type RoleKey,
  type VenueRoleKey,
} from "./permissions";

export type MembershipGrant = {
  venueId: string;
  role: VenueRoleKey;
  canManageStaff: boolean;
};

/**
 * Identity loaded by the server from the session record and membership rows.
 * Callers must not construct this value from request fields or client state.
 */
export type Principal = {
  userId: string;
  isSuperAdmin: boolean;
  memberships: readonly MembershipGrant[];
};

export type AuthorizationRequest = {
  permission: Permission;
  venueId?: string;
};

export type DenialReason =
  | "unauthenticated"
  | "missing_venue"
  | "venue_forbidden"
  | "role_forbidden"
  | "invalid_role_scope";

export type AuthorizationDecision = { allowed: true } | { allowed: false; reason: DenialReason };

export type RoleGrant = {
  role: RoleKey;
  venueId?: string;
  canManageStaff?: boolean;
};

export class AuthorizationError extends Error {
  readonly reason: DenialReason;

  constructor(reason: DenialReason) {
    super(`Authorization denied: ${reason}`);
    this.name = "AuthorizationError";
    this.reason = reason;
  }
}

export function authorize(
  principal: Principal | null,
  request: AuthorizationRequest,
): AuthorizationDecision {
  if (!principal) {
    return { allowed: false, reason: "unauthenticated" };
  }

  if (PLATFORM_PERMISSIONS.has(request.permission)) {
    return principal.isSuperAdmin
      ? { allowed: true }
      : { allowed: false, reason: "role_forbidden" };
  }

  if (!request.venueId) {
    return { allowed: false, reason: "missing_venue" };
  }

  if (principal.isSuperAdmin && hasBaseline(ROLES.SUPER_ADMIN, request.permission)) {
    return { allowed: true };
  }

  const membership = principal.memberships.find((item) => item.venueId === request.venueId);
  if (!membership) {
    return { allowed: false, reason: "venue_forbidden" };
  }

  if (permissionsForMembership(membership).has(request.permission)) {
    return { allowed: true };
  }

  return { allowed: false, reason: "role_forbidden" };
}

export function assertAuthorized(principal: Principal | null, request: AuthorizationRequest): void {
  const decision = authorize(principal, request);
  if (!decision.allowed) {
    throw new AuthorizationError(decision.reason);
  }
}

export function canGrantRole(actor: Principal | null, grant: RoleGrant): AuthorizationDecision {
  const scope = roleScopeError(grant);
  if (scope) {
    return scope;
  }
  return authorize(actor, grantPermission(grant));
}

export function canRevokeRole(actor: Principal | null, grant: RoleGrant): AuthorizationDecision {
  const scope = roleScopeError(grant);
  if (scope) {
    return scope;
  }
  return authorize(actor, revokePermission(grant));
}

function roleScopeError(grant: RoleGrant): AuthorizationDecision | null {
  if (grant.role === ROLES.SUPER_ADMIN) {
    if (grant.venueId || grant.canManageStaff) {
      return { allowed: false, reason: "invalid_role_scope" };
    }
    return null;
  }

  if (!grant.venueId) {
    return { allowed: false, reason: "missing_venue" };
  }

  if (grant.role === ROLES.STAFF && grant.canManageStaff) {
    return { allowed: false, reason: "invalid_role_scope" };
  }

  return null;
}

function grantPermission(grant: RoleGrant): AuthorizationRequest {
  if (grant.role === ROLES.SUPER_ADMIN) {
    return { permission: PERMISSIONS.GRANT_SUPER_ADMIN };
  }
  if (grant.role === ROLES.VENUE_ADMIN) {
    return { permission: PERMISSIONS.ADMINISTRATORS_INVITE, venueId: grant.venueId };
  }
  return { permission: PERMISSIONS.STAFF_INVITE, venueId: grant.venueId };
}

function revokePermission(grant: RoleGrant): AuthorizationRequest {
  if (grant.role === ROLES.SUPER_ADMIN) {
    return { permission: PERMISSIONS.REVOKE_SUPER_ADMIN };
  }
  if (grant.role === ROLES.VENUE_ADMIN) {
    return { permission: PERMISSIONS.ADMINISTRATORS_REVOKE, venueId: grant.venueId };
  }
  return { permission: PERMISSIONS.STAFF_MANAGE, venueId: grant.venueId };
}

function permissionsForMembership(membership: MembershipGrant): ReadonlySet<Permission> {
  const allowed = new Set(BASELINE_ROLE_PERMISSIONS[membership.role]);
  if (membership.role === ROLES.VENUE_ADMIN && membership.canManageStaff) {
    for (const permission of VENUE_ADMIN_STAFF_PERMISSIONS) {
      allowed.add(permission);
    }
  }
  return allowed;
}

function hasBaseline(role: RoleKey, permission: Permission): boolean {
  return BASELINE_ROLE_PERMISSIONS[role].includes(permission);
}
