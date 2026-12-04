import type { Metadata } from "next";
import { loadPublicVisit } from "@/app/(public)/public-visit";
import { ClinicFrame } from "@/components/krissdent/clinic-frame";
import { PromotionsPage } from "@/components/krissdent/media-sections";
import { publishedEvents } from "@/services/events/published-events";

export const instant = false;
export const metadata: Metadata = { title: "Promoții / Offers" };

export default async function PromotionsRoute({ searchParams }: { searchParams: Promise<{ masa?: string; prezentare?: string }> }) {
  const [visit, events] = await Promise.all([loadPublicVisit(searchParams), publishedEvents()]);
  return (
    <ClinicFrame visit={visit}>
      <PromotionsPage events={events} />
    </ClinicFrame>
  );
}
