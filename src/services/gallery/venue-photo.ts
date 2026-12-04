import sharp from "sharp";
import { imageKind } from "@/services/catalog/product-record";
import { maxVenuePhotoBytes, venuePhotoMaxWidth, venuePhotoThumbWidth } from "@/services/gallery/gallery-record";

export type VenuePhotoResult =
  | { ok: true; image: Buffer; thumb: Buffer; width: number; height: number }
  | { ok: false; reason: "invalid" | "size" | "optimize" };

/**
 * Gallery and brewery-story preparation. Originals may be larger than a product
 * photograph. Sharp keeps the aspect ratio and limits the stored width.
 */
export async function optimizeVenuePhoto(bytes: Uint8Array): Promise<VenuePhotoResult> {
  if (bytes.length > maxVenuePhotoBytes) {
    return { ok: false, reason: "size" };
  }
  if (!imageKind(bytes)) {
    return { ok: false, reason: "invalid" };
  }
  try {
    const pipeline = sharp(Buffer.from(bytes), { failOn: "error", pages: 1 }).rotate();
    const image = await pipeline
      .clone()
      .resize({ width: venuePhotoMaxWidth, withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
    const thumb = await pipeline
      .clone()
      .resize({ width: venuePhotoThumbWidth, withoutEnlargement: true })
      .webp({ quality: 75 })
      .toBuffer();
    const metadata = await sharp(image).metadata();
    const thumbMeta = await sharp(thumb).metadata();
    if (
      !metadata.width ||
      !metadata.height ||
      metadata.format !== "webp" ||
      metadata.width > venuePhotoMaxWidth ||
      !thumbMeta.width ||
      !thumbMeta.height ||
      thumbMeta.format !== "webp" ||
      thumbMeta.width > venuePhotoThumbWidth
    ) {
      return { ok: false, reason: "optimize" };
    }
    return { ok: true, image, thumb, width: metadata.width, height: metadata.height };
  } catch {
    return { ok: false, reason: "optimize" };
  }
}
