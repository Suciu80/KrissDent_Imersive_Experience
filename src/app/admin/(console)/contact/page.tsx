import Link from "next/link";
import { ContactEditor } from "@/app/admin/(console)/contact/contact-editor";
import { getDatabase } from "@/database/client";
import { requireAdminPrincipal } from "@/services/auth/admin-session";
import { readFacebookUrl, readOpeningHours } from "@/services/venue/venue-contact";

export const instant = false;

export default async function VenueContactPage({ searchParams }: { searchParams: Promise<{ venue?: string }> }) {
  const admin = await requireAdminPrincipal();
  const query = await searchParams;
  const requested = typeof query.venue === "string" ? query.venue : "";
  const selected = admin.venues.find((venue) => venue.id === requested) ?? (admin.venues.length === 1 ? admin.venues[0] : undefined);
  const contact = selected ? await loadContact(selected.id) : null;

  return (
    <section className="grid gap-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-4xl font-medium text-foreground">Contact locație</h2>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">
            Telefonul, adresa, programul și pagina Facebook afișate în subsol. Fiecare locație își păstrează propriile date.
          </p>
        </div>
        <Link href="/admin" className="text-sm text-foreground underline-offset-4 hover:text-amber hover:underline">
          Panou de administrare
        </Link>
      </div>
      {selected && contact ? (
        <>
          <p className="text-sm text-muted">{selected.name}</p>
          <ContactEditor venueId={selected.id} {...contact} />
        </>
      ) : (
        <p className="text-sm text-muted">Alege locația din panou.</p>
      )}
    </section>
  );
}

async function loadContact(venueId: string) {
  const row = await getDatabase().venueContact.findUnique({
    where: { venueId },
    select: { phone: true, address: true, openingHours: true, facebookUrl: true },
  });
  return {
    phone: row?.phone ?? "",
    address: row?.address ?? "",
    hours: readOpeningHours(row?.openingHours),
    facebookUrl: row?.facebookUrl && readFacebookUrl(row.facebookUrl) ? row.facebookUrl : "",
  };
}
