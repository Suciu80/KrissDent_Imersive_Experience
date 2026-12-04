import Link from "next/link";
import { EventEditor } from "@/app/admin/(console)/events/event-editor";
import { getDatabase } from "@/database/client";
import { requireAdminPrincipal } from "@/services/auth/admin-session";
import { translationConfigStatus } from "@/services/catalog/product-translation";
import { readMonthlySourceCharacters } from "@/services/catalog/translation-usage";
import { toEditorEvent, type EditorEvent } from "@/services/events/event-record";

export const instant = false;

export default async function EventsPage({ searchParams }: { searchParams: Promise<{ venue?: string }> }) {
  const admin = await requireAdminPrincipal();
  const query = await searchParams;
  const requested = typeof query.venue === "string" ? query.venue : "";
  const selected = admin.venues.find((venue) => venue.id === requested) ?? (admin.venues.length === 1 ? admin.venues[0] : undefined);
  const events = selected ? await loadEvents(selected.id) : [];
  const charactersUsed = selected ? await readCharacterUsage() : null;

  return (
    <section className="grid gap-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-4xl font-medium text-foreground">Evenimente</h2>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">
            {admin.access.scope === "all"
              ? "Un superadministrator poate crea, edita, publica și șterge evenimentele locației selectate. Doar evenimentele publicate apar pe site."
              : "Un administrator de locație poate crea, edita, publica și șterge evenimentele locației atribuite. Doar evenimentele publicate apar pe site."}
          </p>
        </div>
        <Link href="/admin" className="text-sm text-foreground underline-offset-4 hover:text-amber hover:underline">
          Panou de administrare
        </Link>
      </div>
      {admin.venues.length > 1 ? <VenuePicker venues={admin.venues} selectedId={selected?.id ?? ""} /> : null}
      {selected ? (
        <>
          <p className="text-sm text-muted">{selected.name}</p>
          <EventEditor
            venueId={selected.id}
            events={events}
            translationConfigured={translationConfigStatus() === "ready"}
            charactersUsed={charactersUsed}
          />
        </>
      ) : (
        <p className="text-sm text-muted">Selectează o locație înainte de a edita evenimentele.</p>
      )}
    </section>
  );
}

function VenuePicker({
  venues,
  selectedId,
}: {
  venues: ReadonlyArray<{ id: string; name: string }>;
  selectedId: string;
}) {
  return (
    <form method="get" className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <div className="grid gap-2">
        <label htmlFor="venue" className="text-sm text-foreground">
          Locație
        </label>
        <select id="venue" name="venue" defaultValue={selectedId} className="min-h-11 border border-line bg-background px-3 text-foreground">
          <option value="">Selectează o locație</option>
          {venues.map((venue) => (
            <option key={venue.id} value={venue.id}>
              {venue.name}
            </option>
          ))}
        </select>
      </div>
      <button type="submit" className="inline-flex min-h-11 items-center justify-center border border-line px-5 text-sm text-foreground hover:border-amber">
        Deschide locația
      </button>
    </form>
  );
}

async function loadEvents(venueId: string): Promise<EditorEvent[]> {
  const rows = await getDatabase().event.findMany({
    where: { venueId },
    orderBy: [{ eventDate: "asc" }, { eventTime: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      status: true,
      eventDate: true,
      eventTime: true,
      bookingUrl: true,
      coverSrc: true,
      coverWidth: true,
      coverHeight: true,
      title: true,
      description: true,
      location: true,
      coverAlt: true,
      venue: { select: { slug: true } },
    },
  });
  return rows.flatMap((row) => {
    const event = toEditorEvent({ ...row, venueSlug: row.venue.slug });
    return event ? [event] : [];
  });
}

async function readCharacterUsage(): Promise<number | null> {
  try {
    return await readMonthlySourceCharacters();
  } catch {
    return null;
  }
}
