"use server";

import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { getDatabase } from "@/database/client";
import { requireAdminPrincipal, type AdminContext } from "@/services/auth/admin-session";
import { AUDIT_ACTIONS, buildAuditEntry } from "@/services/auth/audit";
import { AuthorizationError, assertAuthorized, type Principal } from "@/services/auth/authorization";
import { PERMISSIONS, ROLES } from "@/services/auth/permissions";
import { planVenueContact } from "@/services/venue/venue-contact";

export type ContactSaveState = { ok: true; message: string } | { ok: false; error: string } | undefined;

const denied = "Nu poți modifica datele de contact pentru această locație.";
const failed = "Datele de contact nu au putut fi salvate.";

export async function saveVenueContactAction(_state: ContactSaveState, formData: FormData): Promise<ContactSaveState> {
  const venueId = text(formData, "venueId");
  const plan = planVenueContact({
    phone: text(formData, "phone"),
    address: text(formData, "address"),
    hours: {
      ro: text(formData, "hoursRo"),
      en: text(formData, "hoursEn"),
      hu: text(formData, "hoursHu"),
      it: text(formData, "hoursIt"),
    },
    facebook: text(formData, "facebook"),
  });
  if (!plan.ok) {
    return plan;
  }
  try {
    const admin = await requireAdminPrincipal();
    assertAuthorized(principalFromAdmin(admin), { permission: PERMISSIONS.CONTENT_MANAGE, venueId });
    const venue = await getDatabase().venue.findFirst({ where: { id: venueId }, select: { id: true } });
    if (!venue) {
      return { ok: false, error: denied };
    }
    const row = await getDatabase().venueContact.upsert({
      where: { venueId },
      create: {
        venueId,
        phone: plan.phone,
        address: plan.address,
        openingHours: plan.hours,
        facebookUrl: plan.facebookUrl,
      },
      update: {
        phone: plan.phone,
        address: plan.address,
        openingHours: plan.hours,
        facebookUrl: plan.facebookUrl,
      },
      select: { id: true },
    });
    const entry = buildAuditEntry({
      actorId: admin.userId,
      venueId,
      action: AUDIT_ACTIONS.VENUE_CONTACT_UPDATED,
      entityType: "VenueContact",
      entityId: row.id,
      metadata: {
        phone: Boolean(plan.phone),
        address: Boolean(plan.address),
        facebook: Boolean(plan.facebookUrl),
      },
    });
    await getDatabase().auditLog.create({ data: entry });
    revalidatePath("/", "layout");
    revalidatePath("/admin/contact");
    return { ok: true, message: "Datele de contact au fost salvate." };
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof AuthorizationError) {
      return { ok: false, error: denied };
    }
    return { ok: false, error: failed };
  }
}

function text(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

function principalFromAdmin(admin: AdminContext): Principal {
  if (admin.access.role === ROLES.SUPER_ADMIN) {
    return { userId: admin.userId, isSuperAdmin: true, memberships: [] };
  }
  return {
    userId: admin.userId,
    isSuperAdmin: false,
    memberships: admin.access.venueIds.map((venueId) => ({
      venueId,
      role: ROLES.VENUE_ADMIN,
      canManageStaff: false,
    })),
  };
}
