import { loadPublicVisit } from "@/app/(public)/public-visit";
import { ClinicFrame } from "@/components/krissdent/clinic-frame";
import { ContactBlock, GameTeaser, GuideTeasers, Hero, ServicesMenuCard, TeamTeaser } from "@/components/krissdent/sections";
import { loadClinicAppearance } from "@/services/clinic-visuals/appearance-store";

export const instant = false;

export default async function HomePage({ searchParams }: { searchParams: Promise<{ masa?: string; prezentare?: string }> }) {
  const [visit, appearance] = await Promise.all([loadPublicVisit(searchParams), loadClinicAppearance()]);
  return (
    <ClinicFrame visit={visit}>
      <Hero appearance={appearance} />
      <GameTeaser />
      <ServicesMenuCard appearance={appearance} />
      <GuideTeasers appearance={appearance} />
      <TeamTeaser />
      <ContactBlock />
    </ClinicFrame>
  );
}
