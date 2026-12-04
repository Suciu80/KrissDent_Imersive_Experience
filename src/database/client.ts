import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

type MenuClient = PrismaClient & {
  product?: { findMany?: unknown };
  price?: { findMany?: unknown };
  event?: { findMany?: unknown };
  galleryPhoto?: { findMany?: unknown };
  breweryStoryPhoto?: { findMany?: unknown };
  menuCategoryCover?: { findMany?: unknown };
  venueVideo?: { findMany?: unknown };
  waiterCall?: { findMany?: unknown };
  passwordReset?: { findMany?: unknown };
  diningTable?: { findMany?: unknown };
  wheelPrize?: { findMany?: unknown };
  venuePresentation?: { findMany?: unknown };
  venueContact?: { findMany?: unknown };
  toothAttempt?: { findMany?: unknown };
  toothSetting?: { findMany?: unknown };
};

function menuDelegatesReady(client: PrismaClient): boolean {
  const models = client as MenuClient;
  return (
    typeof models.product?.findMany === "function" &&
    typeof models.price?.findMany === "function" &&
    typeof models.event?.findMany === "function" &&
    typeof models.galleryPhoto?.findMany === "function" &&
    typeof models.breweryStoryPhoto?.findMany === "function" &&
    typeof models.menuCategoryCover?.findMany === "function" &&
    typeof models.venueVideo?.findMany === "function" &&
    typeof models.waiterCall?.findMany === "function" &&
    typeof models.passwordReset?.findMany === "function" &&
    typeof models.diningTable?.findMany === "function" &&
    typeof models.wheelPrize?.findMany === "function" &&
    typeof models.venuePresentation?.findMany === "function" &&
    typeof models.venueContact?.findMany === "function" &&
    typeof models.toothAttempt?.findMany === "function" &&
    typeof models.toothSetting?.findMany === "function"
  );
}

export function getDatabase(): PrismaClient {
  const cached = globalForPrisma.prisma;
  if (cached && menuDelegatesReady(cached)) {
    return cached;
  }

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set.");
  }

  const client = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });

  if (!menuDelegatesReady(client)) {
    void client.$disconnect().catch(() => undefined);
    if (cached) {
      return cached;
    }
    throw new Error("The database client does not include the current models.");
  }

  if (cached) {
    void cached.$disconnect().catch(() => undefined);
  }

  if (process.env.NODE_ENV !== "production") {
    globalForPrisma.prisma = client;
  }

  return client;
}
