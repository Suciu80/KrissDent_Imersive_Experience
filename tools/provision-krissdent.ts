import { randomInt } from "node:crypto";
import { stdout as output } from "node:process";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/database/generated/client";
import { hashPassword } from "../src/services/auth/password";
import { normalizeEmail } from "../src/services/auth/validation";

/**
 * KrissDent provisioning (run after `npm run db:migrate`). Non-interactive, safe to run again:
 *   1. venue `krissdent` and its real contact data (never overwrites what the admin saved);
 *   2. four starter prizes, only when the game has none yet;
 *   3. the clinic administrator account `admin@krissdent.ro` (VENUE_ADMIN) with a random TEMPORARY
 *      password printed once. Override with KRISSDENT_OWNER_EMAIL / KRISSDENT_OWNER_PASSWORD if needed.
 * The platform owner (Cristian) stays SUPER_ADMIN: create that account with `npm run provision:super-admin`.
 */
const VENUE_SLUG = "krissdent";

function loadEnv(filename: string) {
  const path = resolve(filename);
  if (!existsSync(path)) {
    return;
  }
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }
    const separator = trimmed.indexOf("=");
    if (separator <= 0) {
      continue;
    }
    const key = trimmed.slice(0, separator).trim();
    let value = trimmed.slice(separator + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

const DEFAULT_OWNER_EMAIL = "admin@krissdent.ro";
const PASSWORD_ALPHABET = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789-_!#";

/** 20 random characters, never reused: it is printed once and must be changed at first sign-in. */
function generateTemporaryPassword(): string {
  return Array.from({ length: 20 }, () => PASSWORD_ALPHABET[randomInt(0, PASSWORD_ALPHABET.length)]).join("");
}

const prizes = [
  {
    key: "consultatie",
    name: { ro: "Consultație gratuită", en: "Free consultation", hu: "", it: "" },
    description: { ro: "O consultație stomatologică fără costuri, la KrissDent.", en: "A free dental consultation at KrissDent.", hu: "", it: "" },
    quantity: 20,
    weight: 4,
  },
  {
    key: "detartraj",
    name: { ro: "Detartraj profesional -20%", en: "Professional scaling -20%", hu: "", it: "" },
    description: { ro: "20% reducere la detartrajul profesional.", en: "20% off professional scaling.", hu: "", it: "" },
    quantity: 15,
    weight: 3,
  },
  {
    key: "albire",
    name: { ro: "Albire dentară -15%", en: "Teeth whitening -15%", hu: "", it: "" },
    description: { ro: "15% reducere la albirea dentară.", en: "15% off teeth whitening.", hu: "", it: "" },
    quantity: 10,
    weight: 2,
  },
  {
    key: "ortodontic",
    name: { ro: "Control ortodontic gratuit", en: "Free orthodontic check-up", hu: "", it: "" },
    description: { ro: "Un control ortodontic fără costuri.", en: "A free orthodontic check-up.", hu: "", it: "" },
    quantity: 10,
    weight: 3,
  },
] as const;

const redemptionTerms = {
  ro: "Se acordă la prezentarea codului la recepție, pe bază de programare. Nu se cumulează cu alte promoții. Valabil o singură dată.",
  en: "Given when you show the code at reception, by appointment. Cannot be combined with other offers. Valid once.",
  hu: "",
  it: "",
};

async function main() {
  loadEnv(".env");
  loadEnv(".env.local");
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is not configured.");
  }

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
  try {
    const venue = await prisma.venue.upsert({
      where: { slug: VENUE_SLUG },
      update: {},
      create: { slug: VENUE_SLUG, name: "KrissDent" },
      select: { id: true },
    });
    await prisma.venueContact.upsert({
      where: { venueId: venue.id },
      update: {},
      create: {
        venueId: venue.id,
        phone: "+40723612916",
        address: "Strada Partizanilor nr. 1, Sector 6, București",
        openingHours: {
          ro: "Luni – Vineri: 09:00 – 20:00\nSâmbătă – Duminică: Închis",
          en: "Monday – Friday: 9:00 AM – 8:00 PM\nSaturday – Sunday: Closed",
          hu: "",
          it: "",
        },
        facebookUrl: "https://www.facebook.com/KrissDent/",
      },
    });
    output.write("Venue krissdent and its contact data are ready.\n");

    // Starter prizes, only on an empty game: never touches prizes the clinic already edited.
    const existingPrizes = await prisma.wheelPrize.count({ where: { venueId: venue.id } });
    if (existingPrizes === 0) {
      for (const [index, prize] of prizes.entries()) {
        await prisma.wheelPrize.create({
          data: {
            venueId: venue.id,
            kind: "ordinary",
            name: prize.name,
            description: prize.description,
            redemptionTerms,
            quantity: prize.quantity,
            weight: prize.weight,
            active: true,
            sortOrder: index,
          },
        });
      }
      output.write("Starter prizes created (editable in Admin > Gura Zânei Măseluță).\n");
    } else {
      output.write("The game already has prizes. They were not changed.\n");
    }
    await prisma.toothSetting.upsert({ where: { venueId: venue.id }, update: {}, create: { venueId: venue.id, winBps: 3000 } });

    const email = normalizeEmail(process.env.KRISSDENT_OWNER_EMAIL ?? DEFAULT_OWNER_EMAIL);
    if (!email) {
      throw new Error("Enter a valid email address.");
    }
    const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (existing) {
      output.write(`The account ${email} already exists. Its password was not changed.\n`);
      return;
    }
    const password = process.env.KRISSDENT_OWNER_PASSWORD?.trim() || generateTemporaryPassword();
    const passwordHash = await hashPassword(password);
    await prisma.user.create({
      data: {
        email,
        name: "KrissDent",
        passwordHash,
        mustChangePassword: true,
        memberships: { create: { venueId: venue.id, roleKey: "VENUE_ADMIN", canManageStaff: true, active: true } },
      },
    });
    output.write("\n==================================================================\n");
    output.write(`  Clinic administrator account created\n`);
    output.write(`  Email:              ${email}\n`);
    output.write(`  Temporary password: ${password}\n`);
    output.write("  Shown only once. It must be changed at the first sign-in.\n");
    output.write("==================================================================\n\n");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "";
  const safeMessages = new Set([
    "DATABASE_URL is not configured.",
    "Cancelled.",
    "Enter a valid email address.",
    "Password must be between 12 and 200 characters.",
  ]);
  output.write(`${safeMessages.has(message) ? message : "The provisioning did not finish."}\n`);
  process.exitCode = 1;
});
