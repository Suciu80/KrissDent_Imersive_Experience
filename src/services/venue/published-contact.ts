import "server-only";

import { connection } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { getDatabase } from "@/database/client";
import { emptyVenueContact, readFacebookUrl, readOpeningHours, type PublicVenueContact } from "@/services/venue/venue-contact";

const venueSlug = "krissdent";

export async function publishedVenueContact(): Promise<PublicVenueContact> {
  await connection();
  try {
    const row = await getDatabase().venueContact.findFirst({
      where: { venue: { slug: venueSlug } },
      select: { phone: true, address: true, openingHours: true, facebookUrl: true },
    });
    if (!row) {
      return emptyVenueContact;
    }
    return {
      phone: row.phone?.trim() || null,
      email: null,
      address: row.address?.trim() || null,
      openingHours: readOpeningHours(row.openingHours),
      facebookUrl: row.facebookUrl ? readFacebookUrl(row.facebookUrl) : null,
    };
  } catch (error) {
    unstable_rethrow(error);
    return emptyVenueContact;
  }
}
