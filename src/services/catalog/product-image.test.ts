import assert from "node:assert/strict";
import { describe, it } from "node:test";
import sharp from "sharp";
import { optimizeProductImage, productImageMaxEdge } from "./product-image";

describe("product images", () => {
  it("stores a web image without changing the proportions", async () => {
    const source = await sharp({
      create: { width: 20, height: 10, channels: 3, background: { r: 20, g: 40, b: 80 } },
    })
      .png()
      .toBuffer();
    const optimized = await optimizeProductImage(new Uint8Array(source));
    assert.equal(optimized.ok, true);
    if (!optimized.ok) {
      return;
    }
    const metadata = await sharp(optimized.bytes).metadata();
    assert.equal(metadata.format, "webp");
    assert.equal(metadata.width, 20);
    assert.equal(metadata.height, 10);
  });

  it("fits a large image inside the maximum edge", async () => {
    const source = await sharp({
      create: { width: 2000, height: 1000, channels: 3, background: { r: 10, g: 20, b: 30 } },
    })
      .png()
      .toBuffer();
    const optimized = await optimizeProductImage(new Uint8Array(source));
    assert.equal(optimized.ok, true);
    if (!optimized.ok) {
      return;
    }
    const metadata = await sharp(optimized.bytes).metadata();
    assert.equal(metadata.width, productImageMaxEdge);
    assert.equal(metadata.height, 800);
  });
});
