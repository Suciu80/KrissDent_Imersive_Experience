import assert from "node:assert/strict";
import test from "node:test";
import {
  defaultClinicAppearance,
  inferVideoKind,
  mergeClinicAppearance,
  readVimeoId,
  readYoutubeId,
  treatmentEmbedUrl,
  treatmentHasMedia,
} from "./clinic-visuals";

test("default appearance covers every guide with demo photos", () => {
  const appearance = defaultClinicAppearance();
  assert.equal(appearance.heroImageSrc, "/images/cabinet.webp");
  assert.equal(appearance.treatments.implant?.videoKind, "youtube");
  assert.ok(appearance.treatments.implant);
  assert.ok(treatmentHasMedia(appearance.treatments.implant));
  assert.equal(appearance.treatments.implant?.photos.length, 2);
  assert.ok(treatmentHasMedia(appearance.menuCover));
  assert.ok(appearance.specialties.implant);
  assert.equal(Object.keys(appearance.specialties).length, 8);
});

test("merge keeps uploaded hero and fills missing treatments from defaults", () => {
  const merged = mergeClinicAppearance({
    heroImageSrc: "/media/krissdent/clinic-visuals/hero-abc.webp",
    heroImageWidth: 1600,
    heroImageHeight: 900,
    treatments: {
      implant: {
        posterSrc: "/media/krissdent/clinic-visuals/implant.webp",
        posterWidth: 800,
        posterHeight: 600,
        videoKind: "youtube",
        videoSrc: "dQw4w9WgXcQ",
        photos: [{ src: "/media/krissdent/clinic-visuals/implant.webp", width: 800, height: 600 }],
      },
    },
  });
  assert.equal(merged.heroImageSrc, "/media/krissdent/clinic-visuals/hero-abc.webp");
  assert.equal(merged.treatments.implant?.videoKind, "youtube");
  assert.ok(merged.treatments.whitening?.photos.length);
});

test("video helpers accept youtube, vimeo and reels links", () => {
  assert.equal(readYoutubeId("https://youtu.be/dQw4w9WgXcQ"), "dQw4w9WgXcQ");
  assert.equal(readVimeoId("https://vimeo.com/123456789"), "123456789");
  assert.equal(inferVideoKind("https://www.instagram.com/reel/AbCdEfGhIjK/"), "reels");
  assert.equal(treatmentEmbedUrl("youtube", "dQw4w9WgXcQ"), "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
  assert.equal(treatmentEmbedUrl("vimeo", "123456789"), "https://player.vimeo.com/video/123456789");
  assert.equal(treatmentEmbedUrl("reels", "https://www.instagram.com/reel/AbCdEfGhIjK/"), null);
});
