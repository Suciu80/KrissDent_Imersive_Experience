import Link from "next/link";
import { GalleryEditor } from "@/app/admin/(console)/gallery/gallery-editor";
import { getDatabase } from "@/database/client";
import { requireAdminPrincipal } from "@/services/auth/admin-session";
import { translationConfigStatus } from "@/services/catalog/product-translation";
import { readMonthlySourceCharacters } from "@/services/catalog/translation-usage";
import { toEditorGalleryPhoto, type EditorGalleryPhoto } from "@/services/gallery/gallery-record";

export const instant = false;

export default async function GalleryPage({ searchParams }: { searchParams: Promise<{ venue?: string }> }) {
  const admin = await requireAdminPrincipal();
  const query = await searchParams;
  const requested = typeof query.venue === "string" ? query.venue : "";
  const selected = admin.venues.find((venue) => venue.id === requested) ?? (admin.venues.length === 1 ? admin.venues[0] : undefined);
  const photos = selected ? await loadPhotos(selected.id) : [];
  const charactersUsed = selected ? await readCharacterUsage() : null;

  return (
    <section className="grid gap-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-4xl font-medium text-foreground">Galerie</h2>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">
            {admin.access.scope === "all"
              ? "Un superadministrator poate adăuga, ordona, publica și șterge fotografiile locației selectate. Doar fotografiile publicate apar pe site."
              : "Un administrator de locație poate adăuga, ordona, publica și șterge fotografiile locației atribuite. Doar fotografiile publicate apar pe site."}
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
          <GalleryEditor
            venueId={selected.id}
            photos={photos}
            translationConfigured={translationConfigStatus() === "ready"}
            charactersUsed={charactersUsed}
          />
        </>
      ) : (
        <p className="text-sm text-muted">Selectează o locație înainte de a edita galeria.</p>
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

async function loadPhotos(venueId: string): Promise<EditorGalleryPhoto[]> {
  const rows = await getDatabase().galleryPhoto.findMany({
    where: { venueId },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      status: true,
      sortOrder: true,
      imageSrc: true,
      imageWidth: true,
      imageHeight: true,
      cover: true,
      title: true,
      caption: true,
      venue: { select: { slug: true } },
    },
  });
  return rows.flatMap((row) => {
    const photo = toEditorGalleryPhoto({ ...row, venueSlug: row.venue.slug });
    return photo ? [photo] : [];
  });
}

async function readCharacterUsage() {
  try {
    return await readMonthlySourceCharacters();
  } catch {
    return null;
  }
}
