import "server-only";
import { getDatabase } from "@/database/client";
import { AUDIT_ACTIONS, buildAuditEntry } from "@/services/auth/audit";

export async function readMonthlySourceCharacters(now = new Date()): Promise<number> {
  const month = monthKey(now);
  const rows = await getDatabase().auditLog.findMany({
    where: {
      action: AUDIT_ACTIONS.TRANSLATION_USAGE,
      createdAt: { gte: monthStart(now) },
    },
    select: { metadata: true },
  });
  let total = 0;
  for (const row of rows) {
    if (!row.metadata || typeof row.metadata !== "object" || Array.isArray(row.metadata)) {
      continue;
    }
    const record = row.metadata as Record<string, unknown>;
    if (record.month !== month || typeof record.sourceCharacters !== "number" || record.sourceCharacters <= 0) {
      continue;
    }
    total += Math.floor(record.sourceCharacters);
  }
  return total;
}

export async function recordSourceCharacters(input: {
  actorId: string;
  venueId: string;
  sourceCharacters: number;
  now?: Date;
}): Promise<void> {
  if (!Number.isFinite(input.sourceCharacters) || input.sourceCharacters <= 0) {
    return;
  }
  const now = input.now ?? new Date();
  await getDatabase().auditLog.create({
    data: buildAuditEntry({
      actorId: input.actorId,
      venueId: input.venueId,
      action: AUDIT_ACTIONS.TRANSLATION_USAGE,
      entityType: "TranslationUsage",
      entityId: input.venueId,
      metadata: {
        sourceCharacters: Math.floor(input.sourceCharacters),
        month: monthKey(now),
      },
    }),
  });
}

function monthKey(now: Date): string {
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
}

function monthStart(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}
