import { requireOptionalNativeModule } from "expo";
import { File } from "expo-file-system";

/** A video chosen on this phone. `null`: closed without choosing. `unavailable`: this installed version has no picker. */
export type PickedVideo = { uri: string; name: string; type: string; size: number };
export type VideoSource = { size: number; read: (start: number, end: number) => Promise<Uint8Array | Blob>; close: () => void };

const photos = requireOptionalNativeModule("ExponentImagePicker") ? (require("expo-image-picker") as typeof import("expo-image-picker")) : null;

export async function pickVideo(): Promise<PickedVideo | null | "unavailable"> {
  if (!photos) return "unavailable";
  // The system's own picker: the app sees only the video that is chosen. The original file is sent, not a compressed copy.
  const result = await photos.launchImageLibraryAsync({ mediaTypes: ["videos"], allowsMultipleSelection: false, videoExportPreset: photos.VideoExportPreset.Passthrough });
  const asset = result.canceled ? null : result.assets[0];
  if (!asset) return null;
  const size = asset.fileSize ?? new File(asset.uri).size ?? 0;
  return { uri: asset.uri, name: asset.fileName ?? "video.mp4", type: asset.mimeType ?? "video/mp4", size };
}

/** Reads the file piece by piece, so a large video never sits in memory as a whole. */
export async function openVideo(video: PickedVideo): Promise<VideoSource> {
  const handle = new File(video.uri).open();
  return {
    size: video.size,
    read: async (start, end) => {
      handle.offset = start;
      return handle.readBytes(end - start);
    },
    close: () => handle.close(),
  };
}
