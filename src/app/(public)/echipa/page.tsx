import type { Metadata } from "next";
import { loadPublicVisit } from "@/app/(public)/public-visit";
import { ClinicFrame } from "@/components/krissdent/clinic-frame";
import { GalleryBlock } from "@/components/krissdent/media-sections";
import { TeamPage } from "@/components/krissdent/sections";
import { publishedGalleryPhotos } from "@/services/gallery/published-gallery";
import { publishedVenueVideos } from "@/services/videos/published-videos";

export const instant = false;
export const metadata: Metadata = { title: "Echipa / Our team" };

export default async function TeamRoute({ searchParams }: { searchParams: Promise<{ masa?: string; prezentare?: string }> }) {
  const [visit, videos, photos] = await Promise.all([loadPublicVisit(searchParams), publishedVenueVideos(), publishedGalleryPhotos()]);
  return (
    <ClinicFrame visit={visit}>
      <TeamPage videos={videos} />
      <GalleryBlock photos={photos} />
    </ClinicFrame>
  );
}
