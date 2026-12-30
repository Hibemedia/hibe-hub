import * as photos from "expo-image-picker";

export type PickedVideo = { uri: string; name: string; type: string; size: number };
export type VideoSource = { size: number; read: (start: number, end: number) => Promise<Uint8Array | Blob>; close: () => void };

/** Quick view: the browser's own file chooser. */
export async function pickVideo(): Promise<PickedVideo | null | "unavailable"> {
  const result = await photos.launchImageLibraryAsync({ mediaTypes: ["videos"], allowsMultipleSelection: false });
  const asset = result.canceled ? null : result.assets[0];
  if (!asset) return null;
  return { uri: asset.uri, name: asset.fileName ?? asset.file?.name ?? "video.mp4", type: asset.mimeType ?? asset.file?.type ?? "video/mp4", size: asset.fileSize ?? asset.file?.size ?? 0 };
}

export async function openVideo(video: PickedVideo): Promise<VideoSource> {
  const blob = await (await fetch(video.uri)).blob();
  return { size: blob.size, read: async (start, end) => blob.slice(start, end), close: () => undefined };
}
