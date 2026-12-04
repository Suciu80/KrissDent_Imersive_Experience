import Link from "next/link";
import { VideoEditor } from "@/app/admin/(console)/videos/video-editor";
import { getDatabase } from "@/database/client";
import { requireAdminPrincipal } from "@/services/auth/admin-session";
import { translationConfigStatus } from "@/services/catalog/product-translation";
import { readMonthlySourceCharacters } from "@/services/catalog/translation-usage";
import { toEditorVenueVideo, type EditorVenueVideo } from "@/services/videos/video-record";

export const instant = false;

export default async function VideosPage({ searchParams }: { searchParams: Promise<{ venue?: string }> }) {
  const admin = await requireAdminPrincipal();
  const query = await searchParams;
  const requested = typeof query.venue === "string" ? query.venue : "";
  const selected = admin.venues.find((venue) => venue.id === requested) ?? (admin.venues.length === 1 ? admin.venues[0] : undefined);
  const videos = selected ? await loadVideos(selected.id) : [];
  const charactersUsed = selected ? await readCharacterUsage() : null;

  return (
    <section className="grid gap-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-4xl font-medium text-foreground">Videoclipuri</h2>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">
            {admin.access.scope === "all"
              ? "Un superadministrator poate adăuga, ordona, publica și șterge videoclipurile locației selectate. Doar videoclipurile publicate apar pe site."
              : "Un administrator de locație poate adăuga, ordona, publica și șterge videoclipurile locației atribuite. Doar videoclipurile publicate apar pe site."}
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
          <VideoEditor
            venueId={selected.id}
            videos={videos}
            translationConfigured={translationConfigStatus() === "ready"}
            charactersUsed={charactersUsed}
          />
        </>
      ) : (
        <p className="text-sm text-muted">Selectează o locație înainte de a edita videoclipurile.</p>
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

async function loadVideos(venueId: string): Promise<EditorVenueVideo[]> {
  const rows = await getDatabase().venueVideo.findMany({
    where: { venueId },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      status: true,
      sourceKind: true,
      sortOrder: true,
      videoSrc: true,
      videoWidth: true,
      videoHeight: true,
      coverSrc: true,
      coverWidth: true,
      coverHeight: true,
      title: true,
      description: true,
      venue: { select: { slug: true } },
    },
  });
  return rows.flatMap((row) => {
    const video = toEditorVenueVideo({ ...row, venueSlug: row.venue.slug });
    return video ? [video] : [];
  });
}

async function readCharacterUsage() {
  try {
    return await readMonthlySourceCharacters();
  } catch {
    return null;
  }
}
