import sharp from "sharp";
import { maxProductImageBytes, validateProductImage } from "@/services/catalog/product-record";

/** Longest stored edge. The resize fits inside this box and does not crop. */
export const productImageMaxEdge = 1600;

/**
 * Server-side image preparation. Do not import this file from a client component.
 * The original bytes are checked before Sharp reads them.
 */
export async function optimizeProductImage(
  bytes: Uint8Array,
): Promise<{ ok: true; bytes: Buffer; extension: "webp" } | { ok: false; reason: "invalid" | "optimize" }> {
  if (!validateProductImage(bytes).ok) {
    return { ok: false, reason: "invalid" };
  }
  try {
    const output = await sharp(Buffer.from(bytes), { failOn: "error", pages: 1 })
      .rotate()
      .resize({
        width: productImageMaxEdge,
        height: productImageMaxEdge,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 82 })
      .toBuffer();
    if (output.length === 0 || output.length > maxProductImageBytes) {
      return { ok: false, reason: "optimize" };
    }
    const metadata = await sharp(output).metadata();
    if (!metadata.width || !metadata.height || metadata.format !== "webp") {
      return { ok: false, reason: "optimize" };
    }
    return { ok: true, bytes: output, extension: "webp" };
  } catch {
    return { ok: false, reason: "optimize" };
  }
}
