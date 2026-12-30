import { requireOptionalNativeModule } from "expo";
import { File, Paths } from "expo-file-system";
import { Linking, Platform } from "react-native";

/** `saved`: in the phone's photos. `started`: handed to the browser, which downloads it. `denied`: no access to photos. */
export type SaveResult = "saved" | "started" | "denied";

// Saving to photos is native code: an installed app from before it was added has none and hands the link to the browser.
const library = requireOptionalNativeModule("ExpoMediaLibrary")
  ? (require("expo-media-library/legacy") as typeof import("expo-media-library/legacy"))
  : null;

/**
 * Saves a video to this phone from a short-lived link. The file is fetched straight to disk, added to the phone's
 * photos and the temporary copy removed, so nothing of it stays inside the app.
 */
export async function saveVideo(
  url: string,
  fileName: string,
  options: { onProgress?: (fraction: number) => void; signal?: AbortSignal } = {},
): Promise<SaveResult> {
  if (!library) {
    await Linking.openURL(url);
    return "started";
  }
  // Android 13 and newer add to the gallery without asking; older Android and iPhone ask for add-only access.
  const asks = Platform.OS !== "android" || Number(Platform.Version) < 33;
  if (asks && !(await library.requestPermissionsAsync(true)).granted) return "denied";

  const target = new File(Paths.cache, fileName);
  try {
    const file = await File.downloadFileAsync(url, target, {
      idempotent: true,
      ...(options.signal ? { signal: options.signal } : {}),
      onProgress: ({ bytesWritten, totalBytes }) => {
        if (totalBytes > 0) options.onProgress?.(Math.min(1, bytesWritten / totalBytes));
      },
    });
    await library.saveToLibraryAsync(file.uri);
    return "saved";
  } finally {
    try {
      if (target.exists) target.delete();
    } catch {
      // The phone clears its cache itself when the copy cannot be removed now.
    }
  }
}

/** The line shown after a download. */
export function saveMessage(result: SaveResult): string {
  if (result === "saved") return Platform.OS === "android" ? "Video opgeslagen in je galerij" : "Video opgeslagen in Foto's";
  if (result === "denied") return "Geef HIBE Hub bij Instellingen toegang tot Foto's om video's te bewaren.";
  return "Download gestart in je browser";
}
