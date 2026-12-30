import { requireOptionalNativeModule } from "expo";
import { File, Paths } from "expo-file-system";
import { Platform } from "react-native";

/** `shared`: the phone's share sheet opened. `saved`: put in the phone's photos instead. `denied`: no access to photos. `unavailable`: this build can do neither. */
export type ShareResult = "shared" | "saved" | "denied" | "unavailable";

// Both are native code: an installed app from before they were added has none.
const sharing = requireOptionalNativeModule("ExpoSharing") ? (require("expo-sharing") as typeof import("expo-sharing")) : null;
const library = requireOptionalNativeModule("ExpoMediaLibrary")
  ? (require("expo-media-library/legacy") as typeof import("expo-media-library/legacy"))
  : null;

/** Hands a PNG to the phone's share sheet (Instagram Stories, LinkedIn, WhatsApp…); without it, saves it to photos. */
export async function shareImage(bytes: Uint8Array, fileName: string): Promise<ShareResult> {
  if (!sharing && !library) return "unavailable";
  const file = new File(Paths.cache, fileName);
  try {
    if (file.exists) file.delete();
    file.create();
    file.write(bytes);
    if (sharing && (await sharing.isAvailableAsync())) {
      await sharing.shareAsync(file.uri, { mimeType: "image/png", UTI: "public.png", dialogTitle: "Deel je kaart" });
      return "shared";
    }
    if (!library) return "unavailable";
    const asks = Platform.OS !== "android" || Number(Platform.Version) < 33;
    if (asks && !(await library.requestPermissionsAsync(true)).granted) return "denied";
    await library.saveToLibraryAsync(file.uri);
    return "saved";
  } finally {
    try {
      if (file.exists) file.delete();
    } catch {
      // The phone clears its cache itself.
    }
  }
}

/** The line shown afterwards; nothing after the share sheet, which speaks for itself. */
export function shareMessage(result: ShareResult): string | null {
  if (result === "shared") return null;
  if (result === "saved") return Platform.OS === "android" ? "Kaart opgeslagen in je galerij" : "Kaart opgeslagen in Foto's";
  if (result === "denied") return "Geef HIBE bij Instellingen toegang tot Foto's om de kaart te bewaren.";
  return "Delen werkt pas na een update van de app.";
}
