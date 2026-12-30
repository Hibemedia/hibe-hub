import { requireOptionalNativeModule } from "expo";
import { File, Paths } from "expo-file-system";

import { getAccessToken } from "@/lib/api-auth";
import { apiBaseUrl, apiFetch } from "@/lib/lovable-api";
import { cameraBuildSupported } from "@/lib/camera-build";

/** A photo or file chosen on this phone, before it is sent. */
export type PickedFile = { uri: string; name: string; type: string; size: number | null; image: boolean };
/** `null`: closed without choosing. `unavailable`: this installed version has no picker yet. `denied`: no camera access. */
export type Picked = PickedFile | null | "unavailable" | "denied";
export const CHAT_FILE_MAX = 25 * 1024 * 1024;

// Both pickers are native code: an installed app from before they were added has none.
const photos = requireOptionalNativeModule("ExponentImagePicker") ? (require("expo-image-picker") as typeof import("expo-image-picker")) : null;
const documents = requireOptionalNativeModule("ExpoDocumentPicker") ? (require("expo-document-picker") as typeof import("expo-document-picker")) : null;
const sharing = requireOptionalNativeModule("ExpoSharing") ? (require("expo-sharing") as typeof import("expo-sharing")) : null;
const application = requireOptionalNativeModule("ExpoApplication") ? (require("expo-application") as typeof import("expo-application")) : null;

export async function pickPhoto(): Promise<Picked> {
  if (!photos) return "unavailable";
  // The system's own picker: the app sees only the photo that is chosen, so it asks for no access to the library.
  const result = await photos.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.8, allowsMultipleSelection: false });
  const asset = result.canceled ? null : result.assets[0];
  if (!asset) return null;
  const type = asset.mimeType ?? "image/jpeg";
  return { uri: asset.uri, name: asset.fileName ?? `foto.${type.split("/")[1] ?? "jpg"}`, type, size: asset.fileSize ?? null, image: true };
}

/** Opens the phone's camera for one photo. Asks for camera access the first time. */
export async function takePhoto(): Promise<Picked> {
  // Read the installed binary, not expoConfig (which can change with a JS update).
  // Older binaries have the picker but lack camera permission declarations.
  if (!photos || !cameraBuildSupported(application?.nativeApplicationVersion)) return "unavailable";
  const access = await photos.requestCameraPermissionsAsync();
  if (!access.granted) return "denied";
  const result = await photos.launchCameraAsync({ mediaTypes: ["images"], quality: 0.8 });
  const asset = result.canceled ? null : result.assets[0];
  if (!asset) return null;
  const type = asset.mimeType ?? "image/jpeg";
  return { uri: asset.uri, name: asset.fileName ?? `foto.${type.split("/")[1] ?? "jpg"}`, type, size: asset.fileSize ?? null, image: true };
}

export async function pickDocument(): Promise<Picked> {
  if (!documents) return "unavailable";
  const result = await documents.getDocumentAsync({ copyToCacheDirectory: true, multiple: false });
  const asset = result.canceled ? null : result.assets[0];
  if (!asset) return null;
  const type = asset.mimeType ?? "application/octet-stream";
  return { uri: asset.uri, name: asset.name || "bestand", type, size: asset.size ?? null, image: /^image\/(jpeg|png|webp|gif|heic|heif)$/i.test(type) };
}

/** "1,2 MB" */
export function fileSize(bytes: number | null | undefined): string {
  if (bytes == null) return "";
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(bytes / 1024))} kB`;
}

/** Sends the file to the client's own chat folder; the answer goes along with the message. HIBE names the client it answers. */
export async function uploadChatFile(file: PickedFile, clientId?: string): Promise<{ path: string; name: string }> {
  const bytes = await new File(file.uri).bytes();
  if (bytes.byteLength > CHAT_FILE_MAX) throw new Error("too large");
  const res = await apiFetch(`/api/public/client-chat-file?name=${encodeURIComponent(file.name)}${clientId ? `&client=${encodeURIComponent(clientId)}` : ""}`, {
    method: "POST",
    headers: { "Content-Type": file.type },
    body: bytes as unknown as NonNullable<RequestInit["body"]>,
  });
  if (!res.ok) throw new Error(`upload ${res.status}`);
  return (await res.json()) as { path: string; name: string };
}

/** Sends the file to one team conversation's folder; the answer goes along with the message. */
export async function uploadRoomFile(file: PickedFile, roomId: string): Promise<{ path: string; name: string }> {
  const bytes = await new File(file.uri).bytes();
  if (bytes.byteLength > CHAT_FILE_MAX) throw new Error("too large");
  const res = await apiFetch(`/api/public/team-room-file?room=${encodeURIComponent(roomId)}&name=${encodeURIComponent(file.name)}`, {
    method: "POST",
    headers: { "Content-Type": file.type },
    body: bytes as unknown as NonNullable<RequestInit["body"]>,
  });
  if (!res.ok) throw new Error(`upload ${res.status}`);
  return (await res.json()) as { path: string; name: string };
}

/** `opened`: handed to the phone's share sheet, where it can be viewed or saved. */
export type OpenResult = "opened" | "unavailable";

/** Fetches a chat file with this phone's sign-in and hands it to the share sheet. */
export async function openChatFile(url: string, name: string): Promise<OpenResult> {
  if (!sharing || !(await sharing.isAvailableAsync())) return "unavailable";
  const token = await getAccessToken();
  if (!token) throw new Error("signed out");
  const target = new File(Paths.cache, name.replace(/[^\w.\- ]+/g, "").trim() || "bestand");
  if (target.exists) target.delete();
  const file = await File.downloadFileAsync(apiBaseUrl() + url, target, { headers: { Authorization: `Bearer ${token}` } });
  try {
    await sharing.shareAsync(file.uri, { dialogTitle: name });
  } finally {
    try {
      if (file.exists) file.delete();
    } catch {
      // The phone clears its cache itself.
    }
  }
  return "opened";
}
