import "server-only";

import { redirect } from "next/navigation";
import { readPasswordChangeState } from "@/services/auth/admin-session";
import { publishedVenueContact } from "@/services/venue/published-contact";
import type { PublicVenueContact } from "@/services/venue/venue-contact";

export type PublicVisit = {
  signedIn: boolean;
  contact: PublicVenueContact;
};

export async function loadPublicVisit(searchParams: Promise<{ masa?: string; prezentare?: string }>): Promise<PublicVisit> {
  const pendingPassword = await readPasswordChangeState();
  if (pendingPassword.status === "required") redirect("/admin/change-password");
  await searchParams;
  const contact = await publishedVenueContact();
  return { signedIn: pendingPassword.status === "open", contact };
}
