import Link from "next/link";
import { TreatmentsEditor } from "@/app/admin/(console)/treatments/treatments-editor";
import { guides, services } from "@/content/krissdent-clinic";
import { getDatabase } from "@/database/client";
import { requireAdminPrincipal } from "@/services/auth/admin-session";
import { loadClinicAppearance } from "@/services/clinic-visuals/appearance-store";

export const instant = false;

export default async function TreatmentsVisualPage({ searchParams }: { searchParams: Promise<{ venue?: string }> }) {
  const admin = await requireAdminPrincipal();
  const query = await searchParams;
  const requested = typeof query.venue === "string" ? query.venue : "";
  const selected = admin.venues.find((venue) => venue.id === requested) ?? (admin.venues.length === 1 ? admin.venues[0] : undefined);
  const venueRow = selected
    ? await getDatabase().venue.findFirst({ where: { id: selected.id }, select: { id: true, name: true, slug: true } })
    : null;
  const appearance = venueRow ? await loadClinicAppearance(venueRow.slug) : null;

  return (
    <section className="grid gap-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-4xl font-medium text-foreground">Conținut Vizual Tratamente</h2>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">
            Fundal Hero, cardul „Tratamente & Specialități — Meniu Complet”, media pe specialități și ghidurile din „Vizita fără
            durere”. Valorile demo sunt deja pre-populate.
          </p>
        </div>
        <Link href="/admin" className="text-sm text-foreground underline-offset-4 hover:text-amber hover:underline">
          Panou de administrare
        </Link>
      </div>
      {venueRow && appearance ? (
        <>
          <p className="text-sm text-muted">{venueRow.name}</p>
          <TreatmentsEditor
            venueId={venueRow.id}
            appearance={appearance}
            guides={guides.map((guide) => ({ id: guide.id, title: guide.title.ro }))}
            specialties={services.map((service) => ({ id: service.id, title: service.title.ro }))}
          />
        </>
      ) : (
        <p className="text-sm text-muted">Alege locația din panou.</p>
      )}
    </section>
  );
}
