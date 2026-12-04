export type GalleryImage = {
  id: string;
  kind: "image";
  src: string;
  thumbSrc?: string;
  width: number;
  height: number;
  caption: string | null;
};

export type GalleryVideo = {
  id: string;
  kind: "video";
  src: string;
  poster: string | null;
  width: number;
  height: number;
  caption: string | null;
};

export type GalleryItem = GalleryImage | GalleryVideo;

const image = (
  id: string,
  file: string,
  width: number,
  height: number,
): GalleryImage => ({
  id,
  kind: "image",
  src: `/images/gallery/${file}`,
  width,
  height,
  caption: null,
});

export const houseGallery: readonly GalleryItem[] = [
  image("csikisor.gallery.001", "csiki1.jpeg", 960, 641),
  image("csikisor.gallery.002", "csiki2.jpeg", 1009, 2048),
  image("csikisor.gallery.003", "csiki3.jpeg", 1080, 1920),
  image("csikisor.gallery.004", "csiki4.jpeg", 1080, 1920),
  image("csikisor.gallery.005", "csiki5.jpeg", 1920, 1080),
  image("csikisor.gallery.006", "csiki6.jpeg", 1080, 1920),
  image("csikisor.gallery.007", "csiki7.jpeg", 1920, 1080),
  image("csikisor.gallery.008", "csiki8.jpeg", 1920, 1080),
  image("csikisor.gallery.009", "csiki9.jpeg", 1920, 1080),
  image("csikisor.gallery.010", "csiki10.jpeg", 2048, 938),
  image("csikisor.gallery.011", "csiki11.jpeg", 1080, 1691),
  image("csikisor.gallery.012", "csiki12.jpeg", 960, 641),
  image("csikisor.gallery.013", "csiki13.jpeg", 938, 2048),
  image("csikisor.gallery.014", "csiki14.jpeg", 938, 2048),
];
