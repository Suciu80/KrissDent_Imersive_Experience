import "server-only";

import { connection } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { getDatabase } from "@/database/client";
import { readLocalized } from "@/services/catalog/product-record";
import { isVenueVideoPath, readVideoSource, readVideoStatus, youtubeEmbedUrl, type PublicVenueVideo } from "@/services/videos/video-record";

const venueSlug = "krissdent";

export async function publishedVenueVideos(): Promise<PublicVenueVideo[]> {
  await connection();
  try {
    const rows = await getDatabase().venueVideo.findMany({
      where: { status: "published", venue: { slug: venueSlug } },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        title: true,
        description: true,
        sourceKind: true,
        videoSrc: true,
        videoWidth: true,
        videoHeight: true,
        coverSrc: true,
        status: true,
        venue: { select: { slug: true } },
      },
    });
    return rows.flatMap((row) => {
      const sourceKind = readVideoSource(row.sourceKind);
      if (readVideoStatus(row.status) !== "published" || !sourceKind) return [];
      if (sourceKind === "file" && !isVenueVideoPath(row.videoSrc, row.venue.slug, row.id)) return [];
      if (sourceKind === "youtube" && !youtubeEmbedUrl(row.videoSrc)) return [];
      return [
        {
          id: row.id,
          title: readLocalized(row.title),
          description: readLocalized(row.description),
          sourceKind,
          videoSrc: row.videoSrc,
          videoWidth: row.videoWidth,
          videoHeight: row.videoHeight,
          coverSrc: row.coverSrc,
          venueSlug: row.venue.slug,
        },
      ];
    });
  } catch (error) {
    unstable_rethrow(error);
    return [];
  }
}
