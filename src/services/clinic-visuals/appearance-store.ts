import "server-only";

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  defaultClinicAppearance,
  mergeClinicAppearance,
  type ClinicAppearance,
} from "@/services/clinic-visuals/clinic-visuals";
import { brand } from "@/configuration/brand";

function appearanceFile(venueSlug: string): string {
  return path.join(process.cwd(), "public", "media", venueSlug, "clinic-visuals", "appearance.json");
}

export async function loadClinicAppearance(venueSlug: string = brand.id): Promise<ClinicAppearance> {
  try {
    const raw = await readFile(appearanceFile(venueSlug), "utf8");
    const parsed = JSON.parse(raw) as Partial<ClinicAppearance>;
    return mergeClinicAppearance(parsed);
  } catch {
    return defaultClinicAppearance();
  }
}

export async function saveClinicAppearance(venueSlug: string, appearance: ClinicAppearance): Promise<void> {
  const file = appearanceFile(venueSlug);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify(appearance, null, 2)}\n`, "utf8");
}
