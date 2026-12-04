import type { Metadata } from "next";
import { loadPublicVisit } from "@/app/(public)/public-visit";
import { ClinicFrame } from "@/components/krissdent/clinic-frame";
import { SpecialtyMenu } from "@/components/krissdent/sections";
import { loadClinicAppearance } from "@/services/clinic-visuals/appearance-store";

export const instant = false;
export const metadata: Metadata = { title: "Tratamente & Specialități / Treatments & Specialties" };

export default async function TreatmentsMenuPage({ searchParams }: { searchParams: Promise<{ masa?: string; prezentare?: string }> }) {
  const [visit, appearance] = await Promise.all([loadPublicVisit(searchParams), loadClinicAppearance()]);
  return (
    <ClinicFrame visit={visit}>
      <SpecialtyMenu appearance={appearance} />
    </ClinicFrame>
  );
}
