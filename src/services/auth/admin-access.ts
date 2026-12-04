import type { Principal } from "./authorization";
import { ROLES } from "./permissions";

export type AdminAccess =
  | { allowed: true; role: typeof ROLES.SUPER_ADMIN; scope: "all" }
  | {
      allowed: true;
      role: typeof ROLES.VENUE_ADMIN;
      scope: "assigned";
      venueIds: readonly string[];
    }
  | { allowed: false; reason: "unauthenticated" | "role_forbidden" };

/**
 * Admin routes are limited to a super administrator or a venue administrator.
 * Staff memberships never grant administration, including when canManageStaff is set.
 * A venue administrator receives only the venues on their own VENUE_ADMIN memberships.
 */
export function adminAccess(principal: Principal | null): AdminAccess {
  if (!principal) {
    return { allowed: false, reason: "unauthenticated" };
  }

  if (principal.isSuperAdmin) {
    return { allowed: true, role: ROLES.SUPER_ADMIN, scope: "all" };
  }

  const venueIds = principal.memberships
    .filter((membership) => membership.role === ROLES.VENUE_ADMIN)
    .map((membership) => membership.venueId);

  if (venueIds.length === 0) {
    return { allowed: false, reason: "role_forbidden" };
  }

  return { allowed: true, role: ROLES.VENUE_ADMIN, scope: "assigned", venueIds };
}
