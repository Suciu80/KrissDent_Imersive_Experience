export type PresentationVideo = {
  id: string;
  kind: "video";
  src: string;
  width: number;
  height: number;
  poster: string | null;
  caption: string | null;
  source?: "file" | "youtube";
};

export const presentationVideos: readonly PresentationVideo[] = [];
