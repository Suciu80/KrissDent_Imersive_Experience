import Link from "next/link";
import { PresentationPanel, PrizeCard, PrizeCreateForm } from "@/app/admin/(console)/lucky-wheel/prize-editor";
import { WinChanceForm } from "@/app/admin/(console)/lucky-wheel/win-chance-form";
import { getDatabase } from "@/database/client";
import { requireAdminPrincipal } from "@/services/auth/admin-session";
import { authorize } from "@/services/auth/authorization";
import { PERMISSIONS } from "@/services/auth/permissions";
import { calendarDate, readWheelText, type WheelPrizeView } from "@/services/lucky-wheel/prize-record";
import { permanentPresentationOrigin, presentationPublicUrl, whatsAppShareUrl } from "@/services/lucky-wheel/presentation-qr";
import { loadStaffManager } from "@/services/staff/staff-access";
import { DEFAULT_WIN_BPS, formatWinPercent } from "@/services/tooth-fairy/tooth-draw";

export const instant = false;

export default async function LuckyWheelPage({ searchParams }: { searchParams: Promise<{ venue?: string }> }) {
  const admin = await requireAdminPrincipal();
  const query = await searchParams;
  const requested = typeof query.venue === "string" ? query.venue : "";
  const selected = admin.venues.find((venue) => venue.id === requested) ?? (admin.venues.length === 1 ? admin.venues[0] : undefined);
  const principal = await loadStaffManager(admin);
  const allowed = selected ? authorize(principal, { permission: PERMISSIONS.LUCKY_WHEEL_MANAGE, venueId: selected.id }).allowed : false;
  const prizes = selected && allowed ? await loadPrizes(selected.id) : [];
  const presentation = selected && allowed ? await loadPresentation(selected.id) : null;
  const origin = permanentPresentationOrigin(process.env.PUBLIC_BASE_URL);
  const publicUrl = origin.ok && presentation ? presentationPublicUrl(origin.origin, presentation.publicToken) : null;
  const stats = selected && allowed ? await loadStats(selected.id) : null;

  return (
    <section className="grid gap-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-4xl font-medium text-foreground">Gura Zânei Măseluță</h2>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">
            Aici stabilești premiile jocului, stocul și șansa de câștig. Fiecare pacient are o singură încercare pe zi (după email sau telefon).
            Premiile active apar imediat pe site; cât timp nu există niciun premiu activ, jocul afișează „în pregătire”.
          </p>
        </div>
        <Link href="/admin" className="text-sm text-foreground underline-offset-4 hover:text-amber hover:underline">
          Panou de administrare
        </Link>
      </div>
      {admin.venues.length > 1 ? <VenuePicker venues={admin.venues} selectedId={selected?.id ?? ""} /> : null}
      {selected ? <p className="text-sm text-muted">{selected.name}</p> : <p className="text-sm text-muted">Selectează o locație.</p>}
      {selected && !allowed ? <p className="text-sm text-muted">Nu poți gestiona roata pentru această locație.</p> : null}
      {selected && allowed ? (
        <>
          {stats ? <Stats stats={stats} /> : null}
          <WinChanceForm key={stats?.winPercent} venueId={selected.id} percent={stats?.winPercent ?? formatWinPercent(DEFAULT_WIN_BPS)} />
          <section className="grid gap-4 border border-line p-4">
            <h3 className="font-display text-2xl text-foreground">Cod QR de prezentare</h3>
            <p className="max-w-2xl text-sm leading-6 text-muted">
              Codul deschide pagina publică a locației. Nu acordă apelul ospătarului și nu acordă o învârtire. Este separat de codurile meselor.
            </p>
            {publicUrl ? (
              <div className="flex flex-wrap gap-3">
                <a className="inline-flex min-h-11 items-center border border-line px-4 text-sm text-foreground hover:border-amber" href={`/admin/lucky-wheel/presentation/qr?venue=${selected.id}&download=1`}>
                  Descarcă PNG
                </a>
                <a className="inline-flex min-h-11 items-center border border-line px-4 text-sm text-foreground hover:border-amber" href={`/admin/lucky-wheel/presentation/print?venue=${selected.id}`}>
                  Tipărește
                </a>
                <a className="inline-flex min-h-11 items-center border border-line px-4 text-sm text-foreground hover:border-amber" href={whatsAppShareUrl(publicUrl)} target="_blank" rel="noopener noreferrer">
                  Distribuie pe WhatsApp
                </a>
              </div>
            ) : (
              <p className="text-sm text-muted">
                {presentation
                  ? "Codul public există, dar nu poate fi tipărit până când adresa platformei este un HTTPS stabil. Localhost și tunelurile temporare sunt refuzate."
                  : "Generează mai întâi codul public. Tipărirea rămâne oprită până la o adresă HTTPS stabilă."}
              </p>
            )}
            <PresentationPanel venueId={selected.id} ready={Boolean(presentation)} />
          </section>
          <PrizeCreateForm key={prizes.map((prize) => prize.id).join("-") || "empty"} venueId={selected.id} />
          <PrizeGroup title="Premiile jocului" prizes={prizes} venueId={selected.id} empty="Nu există încă premii." />
        </>
      ) : null}
    </section>
  );
}

type ToothStats = { attempts: number; wins: number; misses: number; claimed: number; winPercent: string };

function Stats({ stats }: { stats: ToothStats }) {
  const items = [
    ["Încercări", stats.attempts],
    ["Câștiguri", stats.wins],
    ["Carii (necâștiguri)", stats.misses],
    ["Premii acordate la recepție", stats.claimed],
  ] as const;
  return (
    <section className="grid gap-3">
      <h3 className="font-display text-2xl text-foreground">Situație</h3>
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {items.map(([label, value]) => (
          <div key={label} className="border border-line px-4 py-3">
            <dt className="text-xs tracking-[0.12em] text-amber uppercase">{label}</dt>
            <dd className="mt-2 text-2xl text-foreground">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-sm leading-6 text-muted">
        Codurile câștigătorilor se validează la recepție din pagina{" "}
        <Link href="/admin/revendicari" className="text-foreground underline-offset-4 hover:text-amber hover:underline">
          Validare premii
        </Link>
        .
      </p>
    </section>
  );
}

async function loadStats(venueId: string): Promise<ToothStats> {
  const database = getDatabase();
  const [attempts, wins, claimed, setting] = await Promise.all([
    database.toothAttempt.count({ where: { venueId } }),
    database.toothAttempt.count({ where: { venueId, outcome: "win" } }),
    database.toothAttempt.count({ where: { venueId, claimedAt: { not: null } } }),
    database.toothSetting.findUnique({ where: { venueId }, select: { winBps: true } }),
  ]);
  return { attempts, wins, misses: attempts - wins, claimed, winPercent: formatWinPercent(setting?.winBps ?? DEFAULT_WIN_BPS) };
}

function PrizeGroup({
  title,
  prizes,
  venueId,
  empty,
}: {
  title: string;
  prizes: WheelPrizeView[];
  venueId: string;
  empty: string;
}) {
  return (
    <section className="grid gap-4">
      <h3 className="font-display text-2xl text-foreground">{title}</h3>
      {prizes.length === 0 ? <p className="text-sm text-muted">{empty}</p> : prizes.map((prize) => <PrizeCard key={prize.id} venueId={venueId} prize={prize} />)}
    </section>
  );
}

function VenuePicker({ venues, selectedId }: { venues: ReadonlyArray<{ id: string; name: string }>; selectedId: string }) {
  return (
    <form method="get" className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <label className="grid gap-2 text-sm text-foreground" htmlFor="venue">
        Locație
        <select id="venue" name="venue" defaultValue={selectedId} className="min-h-11 border border-line bg-background px-3 text-foreground">
          {venues.map((venue) => (
            <option key={venue.id} value={venue.id}>
              {venue.name}
            </option>
          ))}
        </select>
      </label>
      <button type="submit" className="min-h-11 border border-line px-4 text-sm text-foreground hover:border-amber">
        Deschide
      </button>
    </form>
  );
}

async function loadPrizes(venueId: string): Promise<WheelPrizeView[]> {
  const rows = await getDatabase().wheelPrize.findMany({
    where: { venueId, archivedAt: null },
    orderBy: [{ kind: "asc" }, { sortOrder: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      kind: true,
      name: true,
      description: true,
      venueNote: true,
      redemptionTerms: true,
      quantity: true,
      weight: true,
      validFrom: true,
      validUntil: true,
      active: true,
      sortOrder: true,
      imageSrc: true,
      imageWidth: true,
      imageHeight: true,
    },
  });
  return rows.flatMap((row) => {
    if (row.kind !== "ordinary" && row.kind !== "grand") return [];
    return [
      {
        id: row.id,
        kind: row.kind,
        name: readWheelText(row.name),
        description: readWheelText(row.description),
        venueNote: readWheelText(row.venueNote),
        redemptionTerms: readWheelText(row.redemptionTerms),
        quantity: row.quantity,
        weight: row.weight,
        validFrom: calendarDate(row.validFrom),
        validUntil: calendarDate(row.validUntil),
        active: row.active,
        sortOrder: row.sortOrder,
        imageSrc: row.imageSrc,
        imageWidth: row.imageWidth,
        imageHeight: row.imageHeight,
      },
    ];
  });
}

async function loadPresentation(venueId: string) {
  return getDatabase().venuePresentation.findUnique({
    where: { venueId },
    select: { publicToken: true },
  });
}
