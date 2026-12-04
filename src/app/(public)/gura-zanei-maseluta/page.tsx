import type { Metadata } from "next";
import { loadPublicVisit } from "@/app/(public)/public-visit";
import { ClinicFrame } from "@/components/krissdent/clinic-frame";
import { GamePage } from "@/components/krissdent/game-page";

export const instant = false;
export const metadata: Metadata = { title: "Gura Zânei Măseluță / Tooth Fairy's Mouth" };

export default async function ToothFairyPage({ searchParams }: { searchParams: Promise<{ masa?: string; prezentare?: string }> }) {
  const visit = await loadPublicVisit(searchParams);
  return (
    <ClinicFrame visit={visit}>
      <GamePage />
    </ClinicFrame>
  );
}
