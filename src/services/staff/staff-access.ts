import "server-only";

import { getDatabase } from "@/database/client";
import type { AdminContext } from "@/services/auth/admin-session";
import type { Principal } from "@/services/auth/authorization";
import { ROLES } from "@/services/auth/permissions";

export async function loadStaffManager(admin: AdminContext): Promise<Principal> {
  if (admin.access.role === ROLES.SUPER_ADMIN) {
    return { userId: admin.userId, isSuperAdmin: true, memberships: [] };
  }

  const rows = await getDatabase().membership.findMany({
    where: {
      userId: admin.userId,
      roleKey: ROLES.VENUE_ADMIN,
      active: true,
      revokedAt: null,
    },
    select: { venueId: true, canManageStaff: true },
  });

  return {
    userId: admin.userId,
    isSuperAdmin: false,
    memberships: rows.map((row) => ({
      venueId: row.venueId,
      role: ROLES.VENUE_ADMIN,
      canManageStaff: row.canManageStaff,
    })),
  };
}
