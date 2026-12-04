"use server";

import { randomBytes } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import sharp from "sharp";
import { getDatabase } from "@/database/client";
import type { Prisma } from "@/database/generated/client";
import { requireAdminPrincipal, type AdminContext } from "@/services/auth/admin-session";
import { AUDIT_ACTIONS, buildAuditEntry } from "@/services/auth/audit";
import { AuthorizationError, assertAuthorized, type Principal } from "@/services/auth/authorization";
import { PERMISSIONS } from "@/services/auth/permissions";
import { optimizeProductImage } from "@/services/catalog/product-image";
import { maxProductImageBytes } from "@/services/catalog/product-record";
import {
  isPrizeImagePath,
  planPrizeArchive,
  planPrizeDraft,
  planPrizeImageRemoval,
  prizeImageLocation,
  prizeImagePath,
} from "@/services/lucky-wheel/prize-record";
import { createPresentationToken } from "@/services/lucky-wheel/presentation-qr";
import { prizeScope } from "@/services/lucky-wheel/wheel-rules";
import { loadStaffManager } from "@/services/staff/staff-access";

export type PrizeSaveState = { ok: true; message: string } | { ok: false; error: string } | undefined;

const denied = "Nu poți gestiona roata pentru această locație.";
const missing = "Acest premiu nu a fost găsit.";
const failed = "Modificarea nu a putut fi salvată.";
const invalidImage = "Încarcă o imagine JPEG, PNG sau WebP de cel mult 5 MB.";
const reasons = {
  kind: "Alege tipul premiului.",
  text: "Completează numele în română. Textele pot avea cel mult lungimea permisă.",
  quantity: "Introdu o cantitate între 0 și 100000.",
  weight: "Introdu o pondere între 1 și 100.",
  date: "Verifică datele de valabilitate.",
  order: "Introdu ordinea segmentului între 0 și 999.",
  confirm: "Confirmă acțiunea înainte de a continua.",
  grand: "Există deja un premiu mare pentru această locație.",
} as const;

export async function createPrizeAction(_state: PrizeSaveState, formData: FormData): Promise<PrizeSaveState> {
  try {
    const venueId = formValue(formData, "venueId");
    const { admin } = await managerFor(venueId);
    const plan = draftFromForm(formData);
    if (!plan.ok) return { ok: false, error: reasons[plan.reason] };
    const database = getDatabase();
    const created = await database.wheelPrize.create({
      data: prizeData(venueId, plan.prize),
      select: { id: true, kind: true, active: true },
    });
    await database.auditLog.create({
      data: buildAuditEntry({
        actorId: admin.userId,
        venueId,
        action: AUDIT_ACTIONS.WHEEL_PRIZE_CREATED,
        entityType: "WheelPrize",
        entityId: created.id,
        metadata: { kind: created.kind, active: created.active },
      }),
    });
    refresh();
    return { ok: true, message: "Premiul a fost adăugat." };
  } catch (error) {
    if (isGrandConflict(error)) return { ok: false, error: reasons.grand };
    return failure(error);
  }
}

export async function updatePrizeAction(_state: PrizeSaveState, formData: FormData): Promise<PrizeSaveState> {
  try {
    const venueId = formValue(formData, "venueId");
    const prizeId = formValue(formData, "prizeId");
    const { admin } = await managerFor(venueId);
    const database = getDatabase();
    const current = await database.wheelPrize.findFirst({
      where: prizeScope(venueId, prizeId),
      select: { id: true, kind: true, active: true },
    });
    if (!current) return { ok: false, error: missing };
    const plan = draftFromForm(formData, current.kind);
    if (!plan.ok) return { ok: false, error: reasons[plan.reason] };
    await database.wheelPrize.update({
      where: { id: current.id },
      data: {
        name: plan.prize.name,
        description: plan.prize.description,
        venueNote: plan.prize.venueNote,
        redemptionTerms: plan.prize.redemptionTerms,
        quantity: plan.prize.quantity,
        weight: plan.prize.weight,
        validFrom: calendarOrNull(plan.prize.validFrom),
        validUntil: calendarOrNull(plan.prize.validUntil),
        active: plan.prize.active,
        sortOrder: plan.prize.sortOrder,
      },
    });
    await database.auditLog.create({
      data: buildAuditEntry({
        actorId: admin.userId,
        venueId,
        action: plan.prize.active === current.active
          ? AUDIT_ACTIONS.WHEEL_PRIZE_UPDATED
          : plan.prize.active
            ? AUDIT_ACTIONS.WHEEL_PRIZE_ACTIVATED
            : AUDIT_ACTIONS.WHEEL_PRIZE_DEACTIVATED,
        entityType: "WheelPrize",
        entityId: current.id,
        metadata: { active: plan.prize.active, quantity: plan.prize.quantity, weight: plan.prize.weight },
      }),
    });
    refresh();
    return { ok: true, message: "Premiul a fost salvat. Probabilitățile aprobate rămân neschimbate." };
  } catch (error) {
    return failure(error);
  }
}

export async function replacePrizeAction(_state: PrizeSaveState, formData: FormData): Promise<PrizeSaveState> {
  try {
    const venueId = formValue(formData, "venueId");
    const prizeId = formValue(formData, "prizeId");
    const { admin } = await managerFor(venueId);
    if (!planPrizeArchive(formValue(formData, "confirm")).ok) return { ok: false, error: reasons.confirm };
    const database = getDatabase();
    const current = await database.wheelPrize.findFirst({
      where: prizeScope(venueId, prizeId),
      select: { id: true, kind: true },
    });
    if (!current) return { ok: false, error: missing };
    const plan = draftFromForm(formData, current.kind);
    if (!plan.ok) return { ok: false, error: reasons[plan.reason] };
    const created = await database.$transaction(async (transaction) => {
      await transaction.wheelPrize.update({
        where: { id: current.id },
        data: { archivedAt: new Date(), active: false },
      });
      const next = await transaction.wheelPrize.create({
        data: prizeData(venueId, plan.prize),
        select: { id: true },
      });
      await transaction.wheelPrize.update({
        where: { id: current.id },
        data: { replacedById: next.id },
      });
      await transaction.auditLog.create({
        data: buildAuditEntry({
          actorId: admin.userId,
          venueId,
          action: AUDIT_ACTIONS.WHEEL_PRIZE_REPLACED,
          entityType: "WheelPrize",
          entityId: current.id,
          metadata: { replacedById: next.id },
        }),
      });
      return next;
    });
    void created;
    refresh();
    return { ok: true, message: "Premiul a fost înlocuit. Premiul anterior rămâne în istoric." };
  } catch (error) {
    if (isGrandConflict(error)) return { ok: false, error: reasons.grand };
    return failure(error);
  }
}

export async function archivePrizeAction(_state: PrizeSaveState, formData: FormData): Promise<PrizeSaveState> {
  try {
    const venueId = formValue(formData, "venueId");
    const prizeId = formValue(formData, "prizeId");
    const { admin } = await managerFor(venueId);
    if (!planPrizeArchive(formValue(formData, "confirm")).ok) return { ok: false, error: reasons.confirm };
    const database = getDatabase();
    const updated = await database.wheelPrize.updateMany({
      where: prizeScope(venueId, prizeId),
      data: { archivedAt: new Date(), active: false },
    });
    if (updated.count !== 1) return { ok: false, error: missing };
    await database.auditLog.create({
      data: buildAuditEntry({
        actorId: admin.userId,
        venueId,
        action: AUDIT_ACTIONS.WHEEL_PRIZE_ARCHIVED,
        entityType: "WheelPrize",
        entityId: prizeId,
        metadata: { retained: true },
      }),
    });
    refresh();
    return { ok: true, message: "Premiul a fost retras. Înregistrările de câștig rămân legate de acest rând." };
  } catch (error) {
    return failure(error);
  }
}

export async function savePrizeImageAction(_state: PrizeSaveState, formData: FormData): Promise<PrizeSaveState> {
  const venueId = formValue(formData, "venueId");
  const prizeId = formValue(formData, "prizeId");
  let stored: string | null = null;
  try {
    const { admin } = await managerFor(venueId);
    const file = formData.get("image");
    if (!(file instanceof File) || file.size <= 0) return { ok: false, error: invalidImage };
    if (file.size > maxProductImageBytes) return { ok: false, error: "Imaginea depășește 5 MB." };
    const database = getDatabase();
    const prize = await database.wheelPrize.findFirst({
      where: prizeScope(venueId, prizeId),
      select: { id: true, imageSrc: true, venue: { select: { slug: true } } },
    });
    if (!prize) return { ok: false, error: missing };
    const optimized = await optimizeProductImage(new Uint8Array(await file.arrayBuffer()));
    if (!optimized.ok) return { ok: false, error: optimized.reason === "invalid" ? invalidImage : "Imaginea nu a putut fi pregătită." };
    const metadata = await sharp(optimized.bytes).metadata();
    if (!metadata.width || !metadata.height) return { ok: false, error: "Imaginea nu a putut fi pregătită." };
    const relative = prizeImagePath(prize.venue.slug, prize.id, randomBytes(8).toString("hex"));
    const location = relative ? prizeImageLocation(relative, prize.venue.slug, prize.id) : null;
    if (!relative || !location) return { ok: false, error: failed };
    const absolute = path.join(process.cwd(), "public", ...location.directory, location.filename);
    await mkdir(path.dirname(absolute), { recursive: true });
    await writeFile(absolute, optimized.bytes);
    stored = absolute;
    await database.wheelPrize.update({
      where: { id: prize.id },
      data: { imageSrc: relative, imageWidth: metadata.width, imageHeight: metadata.height },
    });
    if (prize.imageSrc && prize.imageSrc !== relative && isPrizeImagePath(prize.imageSrc, prize.venue.slug, prize.id)) {
      const previous = prizeImageLocation(prize.imageSrc, prize.venue.slug, prize.id);
      if (previous) await unlink(path.join(process.cwd(), "public", ...previous.directory, previous.filename)).catch(() => undefined);
    }
    await database.auditLog.create({
      data: buildAuditEntry({
        actorId: admin.userId,
        venueId,
        action: AUDIT_ACTIONS.WHEEL_PRIZE_IMAGE_SET,
        entityType: "WheelPrize",
        entityId: prize.id,
        metadata: { replaced: Boolean(prize.imageSrc) },
      }),
    });
    refresh();
    return { ok: true, message: prize.imageSrc ? "Imaginea a fost înlocuită." : "Imaginea a fost salvată." };
  } catch (error) {
    if (stored) await unlink(stored).catch(() => undefined);
    return failure(error);
  }
}

export async function removePrizeImageAction(_state: PrizeSaveState, formData: FormData): Promise<PrizeSaveState> {
  try {
    const venueId = formValue(formData, "venueId");
    const prizeId = formValue(formData, "prizeId");
    const { admin } = await managerFor(venueId);
    if (!planPrizeImageRemoval(formValue(formData, "confirm")).ok) return { ok: false, error: reasons.confirm };
    const database = getDatabase();
    const prize = await database.wheelPrize.findFirst({
      where: prizeScope(venueId, prizeId),
      select: { id: true, imageSrc: true, venue: { select: { slug: true } } },
    });
    if (!prize) return { ok: false, error: missing };
    await database.wheelPrize.update({
      where: { id: prize.id },
      data: { imageSrc: null, imageWidth: null, imageHeight: null },
    });
    if (prize.imageSrc && isPrizeImagePath(prize.imageSrc, prize.venue.slug, prize.id)) {
      const location = prizeImageLocation(prize.imageSrc, prize.venue.slug, prize.id);
      if (location) await unlink(path.join(process.cwd(), "public", ...location.directory, location.filename)).catch(() => undefined);
    }
    await database.auditLog.create({
      data: buildAuditEntry({
        actorId: admin.userId,
        venueId,
        action: AUDIT_ACTIONS.WHEEL_PRIZE_IMAGE_REMOVED,
        entityType: "WheelPrize",
        entityId: prize.id,
        metadata: { removed: true },
      }),
    });
    refresh();
    return { ok: true, message: "Imaginea a fost ștearsă." };
  } catch (error) {
    return failure(error);
  }
}

export async function createPresentationAction(_state: PrizeSaveState, formData: FormData): Promise<PrizeSaveState> {
  try {
    const venueId = formValue(formData, "venueId");
    const { admin } = await managerFor(venueId);
    const database = getDatabase();
    const existing = await database.venuePresentation.findUnique({ where: { venueId }, select: { id: true } });
    if (existing) return { ok: true, message: "Codul public există deja." };
    const created = await database.venuePresentation.create({
      data: { venueId, publicToken: createPresentationToken() },
      select: { id: true },
    });
    await database.auditLog.create({
      data: buildAuditEntry({
        actorId: admin.userId,
        venueId,
        action: AUDIT_ACTIONS.PRESENTATION_CREATED,
        entityType: "VenuePresentation",
        entityId: created.id,
        metadata: { created: true },
      }),
    });
    refresh();
    return { ok: true, message: "Codul public al locației a fost creat." };
  } catch (error) {
    return failure(error);
  }
}

function draftFromForm(formData: FormData, kind?: string) {
  return planPrizeDraft({
    kind: kind ?? formValue(formData, "kind"),
    name: {
      ro: formValue(formData, "nameRo"),
      en: formValue(formData, "nameEn"),
      hu: formValue(formData, "nameHu"),
      it: formValue(formData, "nameIt"),
    },
    description: {
      ro: formValue(formData, "descriptionRo"),
      en: formValue(formData, "descriptionEn"),
      hu: formValue(formData, "descriptionHu"),
      it: formValue(formData, "descriptionIt"),
    },
    venueNote: {
      ro: formValue(formData, "venueRo"),
      en: formValue(formData, "venueEn"),
      hu: formValue(formData, "venueHu"),
      it: formValue(formData, "venueIt"),
    },
    redemptionTerms: {
      ro: formValue(formData, "termsRo"),
      en: formValue(formData, "termsEn"),
      hu: formValue(formData, "termsHu"),
      it: formValue(formData, "termsIt"),
    },
    quantity: formValue(formData, "quantity"),
    weight: formValue(formData, "weight") || "0",
    validFrom: formValue(formData, "validFrom"),
    validUntil: formValue(formData, "validUntil"),
    active: formData.get("active") === "yes",
    sortOrder: formValue(formData, "sortOrder") || "0",
  });
}

function prizeData(venueId: string, prize: Extract<ReturnType<typeof planPrizeDraft>, { ok: true }>["prize"]): Prisma.WheelPrizeCreateInput {
  return {
    venue: { connect: { id: venueId } },
    kind: prize.kind,
    name: prize.name,
    description: prize.description,
    venueNote: prize.venueNote,
    redemptionTerms: prize.redemptionTerms,
    quantity: prize.quantity,
    weight: prize.weight,
    validFrom: calendarOrNull(prize.validFrom),
    validUntil: calendarOrNull(prize.validUntil),
    active: prize.active,
    sortOrder: prize.sortOrder,
  };
}

function calendarOrNull(value: string | null): Date | null {
  return value ? new Date(`${value}T00:00:00.000Z`) : null;
}

async function managerFor(venueId: string): Promise<{ admin: AdminContext; principal: Principal }> {
  const admin = await requireAdminPrincipal();
  if (!admin.venues.some((venue) => venue.id === venueId)) throw new AuthorizationError("venue_forbidden");
  const principal = await loadStaffManager(admin);
  assertAuthorized(principal, { permission: PERMISSIONS.LUCKY_WHEEL_MANAGE, venueId });
  return { admin, principal };
}

function formValue(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function refresh() {
  revalidatePath("/admin/lucky-wheel");
  revalidatePath("/");
  revalidatePath("/roata");
}

function failure(error: unknown): PrizeSaveState {
  unstable_rethrow(error);
  if (error instanceof AuthorizationError) return { ok: false, error: denied };
  return { ok: false, error: failed };
}

function isGrandConflict(error: unknown): boolean {
  const constraint = duplicateConstraint(error).toLowerCase();
  return constraint.includes("grand");
}

function duplicateConstraint(error: unknown): string {
  if (typeof error !== "object" || error === null || !("code" in error) || error.code !== "P2002") return "";
  const parts: string[] = [];
  const meta = "meta" in error && typeof error.meta === "object" && error.meta !== null ? error.meta : null;
  const target = meta && "target" in meta ? meta.target : "";
  parts.push(Array.isArray(target) ? target.join(" ") : typeof target === "string" ? target : "");
  const adapter = meta && "driverAdapterError" in meta && typeof meta.driverAdapterError === "object" ? meta.driverAdapterError : null;
  const cause = adapter && "cause" in adapter && typeof adapter.cause === "object" && adapter.cause !== null ? adapter.cause : null;
  if (cause && "originalMessage" in cause && typeof cause.originalMessage === "string") parts.push(cause.originalMessage);
  const constraint = cause && "constraint" in cause && typeof cause.constraint === "object" && cause.constraint !== null ? cause.constraint : null;
  if (constraint && "index" in constraint && typeof constraint.index === "string") parts.push(constraint.index);
  return parts.join(" ");
}
