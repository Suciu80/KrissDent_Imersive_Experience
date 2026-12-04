import "server-only";

import { connection } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { getDatabase } from "@/database/client";
import { isGalleryImagePath, readGalleryStatus, type PublicGalleryPhoto } from "@/services/gallery/gallery-record";
import { readLocalized } from "@/services/catalog/product-record";

const venueSlug = "krissdent";

export async function publishedGalleryCover(): Promise<string | null> {
  const photos = await publishedGalleryPhotos();
  return photos.find((photo) => photo.cover)?.imageSrc ?? null;
}

export async function publishedGalleryPhotos(): Promise<PublicGalleryPhoto[]> {
  await connection();
  try {
    const rows = await getDatabase().galleryPhoto.findMany({
      where: { status: "published", venue: { slug: venueSlug } },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        title: true,
        caption: true,
        imageSrc: true,
        imageWidth: true,
        imageHeight: true,
        sortOrder: true,
        status: true,
        cover: true,
        venue: { select: { slug: true } },
      },
    });
    return rows.flatMap((row) => {
      if (readGalleryStatus(row.status) !== "published" || !isGalleryImagePath(row.imageSrc, row.venue.slug, row.id)) {
        return [];
      }
      return [
        {
          id: row.id,
          title: readLocalized(row.title),
          caption: readLocalized(row.caption),
          imageSrc: row.imageSrc,
          imageWidth: row.imageWidth,
          imageHeight: row.imageHeight,
          sortOrder: row.sortOrder,
          cover: row.cover && row.status === "published",
        },
      ];
    });
  } catch (error) {
    unstable_rethrow(error);
    return [];
  }
}
