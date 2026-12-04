import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { presentationVideos } from "../../content/videos";
import { authorize, type Principal } from "../auth/authorization";
import { PERMISSIONS } from "../auth/permissions";
import { validateProductImage } from "../catalog/product-record";
import { coverControlLabels, coverDeleteTarget } from "../events/event-record";
import {
  isPublicVenueVideo,
  isVenueCoverPath,
  isVenueVideoPath,
  maxVideoBytes,
  moveVideoOrder,
  planVideoDeletion,
  planVideoText,
  planVideoVisibility,
  publicVenueVideo,
  readYoutubeId,
  validateMp4,
  videoControlLabels,
  videoCoverPath,
  videoDeleteTarget,
  videoFilePath,
  videoMediaLocation,
  videoSelectionError,
  youtubeEmbedUrl,
} from "./video-record";

const venueAdmin: Principal = {
  userId: "user-venue",
  isSuperAdmin: false,
  memberships: [{ venueId: "venue-a", role: "VENUE_ADMIN", canManageStaff: false }],
};

const staff: Principal = {
  userId: "user-staff",
  isSuperAdmin: false,
  memberships: [{ venueId: "venue-a", role: "STAFF", canManageStaff: true }],
};

describe("video permissions", () => {
  it("lets a venue administrator manage media only for the assigned venue", () => {
    assert.equal(authorize(venueAdmin, { permission: PERMISSIONS.MEDIA_MANAGE, venueId: "venue-a" }).allowed, true);
    assert.equal(authorize(venueAdmin, { permission: PERMISSIONS.MEDIA_MANAGE, venueId: "venue-b" }).allowed, false);
    assert.equal(authorize(staff, { permission: PERMISSIONS.MEDIA_MANAGE, venueId: "venue-a" }).allowed, false);
  });
});

describe("venue videos", () => {
  it("does not ship the removed Csiki brewery fixture", () => {
    assert.equal(
      presentationVideos.some((video) => video.id.startsWith("csikisor.") || video.src.includes("csiki-")),
      false,
    );
  });

  it("accepts a YouTube link and rejects other addresses", () => {
    assert.equal(readYoutubeId("https://www.youtube.com/watch?v=dQw4w9WgXcQ"), "dQw4w9WgXcQ");
    assert.equal(readYoutubeId("https://youtu.be/dQw4w9WgXcQ"), "dQw4w9WgXcQ");
    assert.equal(readYoutubeId("https://www.youtube.com/shorts/dQw4w9WgXcQ"), "dQw4w9WgXcQ");
    assert.equal(readYoutubeId("https://www.youtube.com/embed/dQw4w9WgXcQ"), "dQw4w9WgXcQ");
    assert.equal(youtubeEmbedUrl("dQw4w9WgXcQ"), "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
    assert.equal(readYoutubeId("javascript:alert(1)"), null);
    assert.equal(readYoutubeId("https://evil.example/watch?v=dQw4w9WgXcQ"), null);
    assert.equal(readYoutubeId("https://user:pass@www.youtube.com/watch?v=dQw4w9WgXcQ"), null);
    assert.equal(youtubeEmbedUrl("not-an-id"), null);
  });

  it("publishes, hides, orders, and confirms deletion without removing history by accident", () => {
    assert.deepEqual(planVideoVisibility("draft", "publish"), { status: "published", changed: true });
    assert.deepEqual(planVideoVisibility("published", "hide"), { status: "draft", changed: true });
    assert.equal(isPublicVenueVideo("draft"), false);
    assert.deepEqual(moveVideoOrder(["a", "b", "c"], "b", "up"), ["b", "a", "c"]);
    assert.equal(moveVideoOrder(["a"], "a", "down"), null);
    assert.deepEqual(planVideoDeletion("yes"), { ok: true });
    assert.deepEqual(planVideoDeletion(""), { ok: false, reason: "confirm" });
  });

  it("preserves an approved description when the field is left empty", () => {
    const created = planVideoText(null, {
      title: { ro: "Berăria", en: "The brewery", hu: "", it: "" },
      description: { ro: "Sala", en: "", hu: "Terem", it: "" },
    });
    assert.equal(created.ok, true);
    if (!created.ok) return;
    const updated = planVideoText(created.text, {
      title: { ro: "", en: "", hu: "", it: "" },
      description: { ro: "Sala seara", en: "", hu: "", it: "Sala" },
    });
    assert.equal(updated.ok, true);
    if (!updated.ok) return;
    assert.equal(updated.text.title.en, "The brewery");
    assert.equal(updated.text.description.hu, "Terem");
    assert.equal(updated.text.description.it, "Sala");
  });

  it("uses one video delete for an unsaved selection and a saved video", () => {
    assert.equal(videoDeleteTarget({ hasUnsavedSelection: true, hasSavedVideo: true }), "selection");
    assert.equal(videoDeleteTarget({ hasUnsavedSelection: false, hasSavedVideo: true }), "saved");
    assert.deepEqual(videoControlLabels({ hasUnsavedSelection: false, hasSavedVideo: false }), {
      primary: "Adaugă videoclip",
      delete: null,
    });
    assert.equal(videoControlLabels({ hasUnsavedSelection: true, hasSavedVideo: false }).primary, "Adaugă videoclip");
    assert.equal(videoControlLabels({ hasUnsavedSelection: false, hasSavedVideo: true }).primary, "Schimbă videoclipul");
    assert.equal(videoControlLabels({ hasUnsavedSelection: true, hasSavedVideo: true }).delete, "Șterge videoclipul");
    assert.equal(coverDeleteTarget({ hasUnsavedPreview: true, hasSavedImage: true }), "preview");
    assert.equal(coverControlLabels({ hasUnsavedPreview: false, hasSavedImage: true }).delete, "Șterge imaginea");
  });
});

describe("video files", () => {
  it("accepts MP4 content and a cover image, and rejects the wrong file", () => {
    assert.equal(validateMp4(Uint8Array.from([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d])), true);
    assert.equal(validateMp4(Uint8Array.from([0xff, 0xd8, 0xff])), false);
    assert.equal(validateProductImage(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])).ok, true);
    assert.equal(videoSelectionError({ size: 1000, type: "video/mp4" }), null);
    assert.equal(videoSelectionError({ size: maxVideoBytes + 1, type: "video/mp4" }), "Videoclipul depășește 32 MB.");
    assert.match(videoSelectionError({ size: 1000, type: "video/webm" }) ?? "", /MP4/);
  });

  it("stores portable video and cover paths and rejects another video's file", () => {
    const src = videoFilePath("csikisor", "cmvideo1", "0123456789abcdef");
    const cover = videoCoverPath("csikisor", "cmvideo1", "0123456789abcdef");
    assert.equal(src, "/media/csikisor/videos/cmvideo1/0123456789abcdef.mp4");
    assert.equal(cover, "/media/csikisor/videos/cmvideo1/cover-0123456789abcdef.webp");
    assert.equal(src !== null && isVenueVideoPath(src, "csikisor", "cmvideo1"), true);
    assert.equal(isVenueVideoPath("/media/csikisor/videos/other/0123456789abcdef.mp4", "csikisor", "cmvideo1"), false);
    assert.equal(cover !== null && isVenueCoverPath(cover, "csikisor", "cmvideo1"), true);
    assert.deepEqual(src ? videoMediaLocation(src, "csikisor", "cmvideo1") : null, {
      directory: ["media", "csikisor", "videos", "cmvideo1"],
      filename: "0123456789abcdef.mp4",
    });
  });

  it("shows a published file or YouTube video in the selected language and hides a broken source", () => {
    const shared = {
      id: "video1",
      title: { original: "Berăria", lines: null, ro: "Berăria", en: "Brewery", hu: null, it: null },
      description: { original: null, lines: null, ro: "Sala", en: null, hu: null, it: null },
      videoWidth: 1280,
      videoHeight: 720,
      coverSrc: "/media/csikisor/videos/video1/cover-0123456789abcdef.webp",
      venueSlug: "csikisor",
    };
    const file = publicVenueVideo(
      { ...shared, sourceKind: "file", videoSrc: "/media/csikisor/videos/video1/0123456789abcdef.mp4" },
      "en",
    );
    assert.equal(file?.source, "file");
    assert.equal(file?.caption, "Brewery");
    assert.equal(file?.poster, shared.coverSrc);
    const youtube = publicVenueVideo({ ...shared, sourceKind: "youtube", videoSrc: "dQw4w9WgXcQ", coverSrc: null }, "ro");
    assert.equal(youtube?.source, "youtube");
    assert.equal(youtube?.caption, "Sala");
    assert.equal(
      publicVenueVideo({ ...shared, sourceKind: "file", videoSrc: "https://evil.example/a.mp4" }, "ro"),
      null,
    );
    assert.equal(publicVenueVideo({ ...shared, sourceKind: "youtube", videoSrc: "javascript:alert(1)" }, "ro"), null);
  });
});
