import Link from "next/link";
import { RedeemForm } from "@/app/admin/(console)/revendicari/redeem-form";
import { getDatabase } from "@/database/client";
import { requireAdminPrincipal } from "@/services/auth/admin-session";
import { readWheelText } from "@/services/lucky-wheel/prize-record";

export const instant = false;

const formatter = new Intl.DateTimeFormat("ro-RO", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Bucharest" });

export default async function RedeemPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const admin = await requireAdminPrincipal();
  const query = await searchParams;
  const initialCode = typeof query.code === "string" ? query.code : "";
  const venueIds = admin.venues.map((venue) => venue.id);
  const database = getDatabase();
  const recent = await database.toothAttempt.findMany({
    where: { venueId: { in: venueIds }, claimedAt: { not: null } },
    orderBy: { claimedAt: "desc" },
    take: 15,
    select: { id: true, claimCode: true, claimedAt: true, prizeId: true },
  });
  const prizes = await database.wheelPrize.findMany({
    where: { id: { in: recent.flatMap((row) => (row.prizeId ? [row.prizeId] : [])) } },
    select: { id: true, name: true },
  });
  const names = new Map(prizes.map((prize) => [prize.id, readWheelText(prize.name).ro]));

  return (
    <section className="grid gap-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-4xl font-medium text-foreground">Validare premii</h2>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">
            Pacientul arată codul KD-XXXX-XXXX de pe telefon. Verifici codul, apoi apeși „Acordă premiul”. Un cod poate fi acordat o singură dată.
          </p>
        </div>
        <Link href="/admin" className="text-sm text-foreground underline-offset-4 hover:text-amber hover:underline">
          Panou de administrare
        </Link>
      </div>
      <RedeemForm initialCode={initialCode} />
      <section className="grid gap-3">
        <h3 className="font-display text-2xl text-foreground">Ultimele premii acordate</h3>
        {recent.length === 0 ? (
          <p className="text-sm text-muted">Încă nu a fost acordat niciun premiu.</p>
        ) : (
          <ul className="grid max-w-xl gap-2">
            {recent.map((row) => (
              <li key={row.id} className="flex flex-wrap justify-between gap-2 border border-line px-4 py-2 text-sm text-foreground">
                <span>{row.prizeId ? (names.get(row.prizeId) ?? "Premiu") : "Premiu"}</span>
                <span className="text-muted">
                  {row.claimCode} · {row.claimedAt ? formatter.format(row.claimedAt) : ""}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  );
}
