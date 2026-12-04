import { stdout as output } from "node:process";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "../src/database/generated/client";

/**
 * Seeds the three demo prizes for "Gura Zânei Măseluță" and sets the overall win chance to 30%.
 * Safe to run again: upserts by venueNote.demoKey and archives other active prizes.
 *
 * Absolute odds (with winBps = 3000 and weights 19/10/1):
 *   19% consultation · 10% hygiene · 1% whitening · 70% miss
 * The grand (whitening) prize is capped to 1 win per Bucharest calendar month in tooth-action.
 */
const VENUE_SLUG = "krissdent";
const SEED = "krissdent-demo-v1";

const redemptionTerms = {
  ro: "Se acordă la prezentarea codului la recepție, pe bază de programare. Nu se cumulează cu alte promoții. Valabil o singură dată.",
  en: "Redeemed at reception when you show the code, by appointment. Cannot be combined with other offers. Valid once.",
  hu: "",
  it: "",
};

const prizes = [
  {
    demoKey: "consultatie-completa",
    kind: "ordinary" as const,
    sortOrder: 1,
    weight: 19,
    quantity: 999,
    name: {
      ro: "Consultație Stomatologică Completă + Plan de Tratament",
      en: "Complete Dental Consultation + Treatment Plan",
      hu: "",
      it: "",
    },
    description: {
      ro: "Premiu secundar (19%). Consultație completă și plan de tratament la KrissDent.",
      en: "Secondary prize (19%). A complete consultation and treatment plan at KrissDent.",
      hu: "",
      it: "",
    },
  },
  {
    demoKey: "igienizare-completa",
    kind: "ordinary" as const,
    sortOrder: 2,
    weight: 10,
    quantity: 999,
    name: {
      ro: "Igienizare Profesională Completă (Detartraj + Periaj + AirFlow)",
      en: "Complete Professional Dental Hygiene (Scaling + Brushing + AirFlow)",
      hu: "",
      it: "",
    },
    description: {
      ro: "Premiu secundar (10%). Igienizare profesională completă la KrissDent.",
      en: "Secondary prize (10%). Complete professional hygiene at KrissDent.",
      hu: "",
      it: "",
    },
  },
  {
    demoKey: "albire-cabinet",
    kind: "grand" as const,
    sortOrder: 3,
    weight: 1,
    quantity: 999,
    name: {
      ro: "Albire Dentară Profesională în Cabinet (1 Ședință Completă)",
      en: "In-Office Professional Teeth Whitening (1 Full Session)",
      hu: "",
      it: "",
    },
    description: {
      ro: "Premiul principal (1%). Maximum un câștig pe lună calendaristică.",
      en: "Grand prize (1%). At most one win per calendar month.",
      hu: "",
      it: "",
    },
  },
] as const;

function loadEnv(filename: string) {
  const path = resolve(filename);
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const separator = trimmed.indexOf("=");
    if (separator <= 0) continue;
    const key = trimmed.slice(0, separator).trim();
    let value = trimmed.slice(separator + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = value;
  }
}

async function main() {
  loadEnv(".env");
  loadEnv(".env.local");
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL is not configured.");

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
  try {
    const venue = await prisma.venue.upsert({
      where: { slug: VENUE_SLUG },
      update: {},
      create: { slug: VENUE_SLUG, name: "KrissDent" },
      select: { id: true },
    });

    const keepIds: string[] = [];
    for (const prize of prizes) {
      const note = { seed: SEED, demoKey: prize.demoKey, monthlyCap: prize.kind === "grand" ? 1 : 0 };
      const existing = await prisma.wheelPrize.findFirst({
        where: {
          venueId: venue.id,
          archivedAt: null,
          venueNote: { equals: note },
        },
        select: { id: true },
      });

      // Fallback: match older demo rows by demoKey path if the full JSON equality misses.
      const byKey =
        existing ??
        (await prisma.wheelPrize.findFirst({
          where: {
            venueId: venue.id,
            archivedAt: null,
            venueNote: { path: ["demoKey"], equals: prize.demoKey },
          },
          select: { id: true },
        }));

      const data = {
        kind: prize.kind,
        name: prize.name,
        description: prize.description,
        redemptionTerms,
        quantity: prize.quantity,
        weight: prize.weight,
        active: true,
        sortOrder: prize.sortOrder,
        venueNote: note,
        archivedAt: null,
        replacedById: null,
      } satisfies Prisma.WheelPrizeUpdateInput;

      if (byKey) {
        const updated = await prisma.wheelPrize.update({
          where: { id: byKey.id },
          data,
          select: { id: true },
        });
        keepIds.push(updated.id);
        output.write(`Updated demo prize: ${prize.demoKey}\n`);
      } else {
        const created = await prisma.wheelPrize.create({
          data: { venueId: venue.id, ...data },
          select: { id: true },
        });
        keepIds.push(created.id);
        output.write(`Created demo prize: ${prize.demoKey}\n`);
      }
    }

    const archived = await prisma.wheelPrize.updateMany({
      where: {
        venueId: venue.id,
        archivedAt: null,
        id: { notIn: keepIds },
        active: true,
      },
      data: { active: false, archivedAt: new Date() },
    });
    if (archived.count > 0) {
      output.write(`Archived ${archived.count} previous active prize(s).\n`);
    }

    await prisma.toothSetting.upsert({
      where: { venueId: venue.id },
      update: { winBps: 3000 },
      create: { venueId: venue.id, winBps: 3000 },
    });
    output.write("ToothSetting win chance set to 30% (weights 19+10+1).\n");
    output.write("Demo prizes are ready.\n");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "The demo prize seed did not finish.";
  output.write(`${message}\n`);
  process.exitCode = 1;
});
