import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/app/admin/(console)/lucky-wheel/presentation/print/print-button";
import { getDatabase } from "@/database/client";
import { requireAdminPrincipal } from "@/services/auth/admin-session";
import { authorize } from "@/services/auth/authorization";
import { PERMISSIONS } from "@/services/auth/permissions";
import { permanentPresentationOrigin } from "@/services/lucky-wheel/presentation-qr";
import { loadStaffManager } from "@/services/staff/staff-access";

export const instant = false;

export default async function PresentationPrintPage({ searchParams }: { searchParams: Promise<{ venue?: string }> }) {
  const admin = await requireAdminPrincipal();
  const query = await searchParams;
  const venueId = typeof query.venue === "string" ? query.venue : "";
  const venue = admin.venues.find((item) => item.id === venueId);
  if (!venue) notFound();
  const principal = await loadStaffManager(admin);
  if (!authorize(principal, { permission: PERMISSIONS.LUCKY_WHEEL_MANAGE, venueId: venue.id }).allowed) notFound();
  const presentation = await getDatabase().venuePresentation.findUnique({ where: { venueId: venue.id }, select: { id: true } });
  const origin = permanentPresentationOrigin(process.env.PUBLIC_BASE_URL);

  return (
    <section className="mx-auto grid w-full max-w-xl justify-items-center gap-6 text-center print:max-w-none">
      <Link href={`/admin/lucky-wheel?venue=${venue.id}`} className="justify-self-start text-sm text-foreground underline-offset-4 hover:text-amber hover:underline print:hidden">
        Înapoi la roată
      </Link>
      <h2 className="font-display text-5xl font-medium text-foreground print:hidden">{venue.name}</h2>
      {presentation && origin.ok ? (
        <img
          src={`/admin/lucky-wheel/presentation/qr?venue=${venue.id}`}
          alt={`Codul public al locației ${venue.name}`}
          width={1200}
          height={1560}
          className="h-auto w-full print:w-[140mm]"
        />
      ) : (
        <p className="text-sm text-muted">Codul QR nu poate fi tipărit fără adresa publică HTTPS stabilă a platformei.</p>
      )}
      <p className="max-w-sm text-sm leading-6 text-muted print:hidden">
        Codul deschide pagina publică. Nu cheamă ospătarul și nu pornește roata.
      </p>
      {presentation && origin.ok ? <PrintButton /> : null}
    </section>
  );
}
